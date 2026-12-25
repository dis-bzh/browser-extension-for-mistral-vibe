"use strict";
// Lancé par le navigateur. Relie l'extension aux sessions de Vibe et lance Vibe pour le panneau.
const net = require("net"), fs = require("fs"), path = require("path"), { spawn, execFile } = require("child_process");
const { tube, dossier, lignes, config } = require("./commun");
fs.mkdirSync(path.join(dossier, "travail"), { recursive: true, mode: 0o700 });

const versNavigateur = (o) => { const b = Buffer.from(JSON.stringify(o)), h = Buffer.alloc(4); h.writeUInt32LE(b.length); process.stdout.write(Buffer.concat([h, b])); };
let tampon = Buffer.alloc(0);
process.stdin.on("data", (d) => {
  tampon = Buffer.concat([tampon, d]);
  while (tampon.length >= 4) {
    const n = tampon.readUInt32LE(0);
    if (tampon.length < 4 + n) break;
    const m = JSON.parse(tampon.subarray(4, 4 + n).toString("utf8")); tampon = tampon.subarray(4 + n);
    if (m.t === "reponse") { const c = clients.get(m.client); if (c) c.write(JSON.stringify(m) + "\n"); }
    else if (m.t === "chat") discuter(m);
    else if (m.t === "chatStop") tuer();
  }
});
process.stdout.on("error", () => { tuer(); process.exit(0); });
process.stdin.on("end", () => { tuer(); process.exit(0); });

// ---------- Sessions de Vibe ----------
const clients = new Map(); let suivant = 1;
const serveur = net.createServer((s) => {
  const c = suivant++; clients.set(c, s); versNavigateur({ t: "clients", n: clients.size });
  lignes(s, (m) => versNavigateur({ t: "appel", client: c, id: m.id, outil: m.outil, args: m.args }));
  s.on("error", () => {}); s.on("close", () => { clients.delete(c); versNavigateur({ t: "clients", n: clients.size }); });
});
function ecouter() {
  if (process.platform !== "win32") { process.umask(0o077); fs.rmSync(tube, { force: true }); }
  serveur.listen(tube, () => versNavigateur({ t: "bonjour", vibe: !!config().vibe && fs.existsSync(config().vibe) }));
}
serveur.on("error", () => occupe());
const occupe = () => { versNavigateur({ t: "indisponible", message: "Un autre navigateur ou profil utilise déjà Vibe. Ferme-le, puis recharge l'extension." }); };
const essai = net.connect(tube, () => { essai.destroy(); occupe(); });
essai.on("error", ecouter);

// ---------- Discussion depuis le panneau ----------
let vibe = null;
function tuer() { const v = vibe; if (!v) return; vibe = null; if (process.platform === "win32") execFile("taskkill", ["/pid", String(v.pid), "/T", "/F"], () => {}); else v.kill("SIGTERM"); }
function discuter({ texte, session, suite }) {
  tuer();
  // Une page piégée pourrait influencer le modèle : ici, Vibe n'a que les outils du navigateur, ni terminal ni fichiers.
  const args = ["-p", "--output", "streaming", "--approval-policy", "auto-approve", "--enabled-tools", "navigateur_*", suite ? "--resume" : "--session-id", session];
  const v = vibe = spawn(config().vibe, args, { cwd: path.join(dossier, "travail"), stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
  let err = "", dit = false;
  lignes(v.stdout, (e) => {
    if (vibe !== v || e.type !== "message" || e.role !== "assistant") return;
    const t = (e.content || []).filter((c) => c.type === "text").map((c) => c.text).join("").trim();
    if (t) { dit = true; versNavigateur({ t: "chatTexte", texte: t }); }
  });
  v.stderr.on("data", (d) => { err = (err + d).slice(-2000); });
  v.stdin.on("error", () => {}); v.stdin.end(texte);
  const fin = (erreur) => { if (vibe === v) { vibe = null; versNavigateur({ t: "chatFin", erreur }); } };
  v.on("error", (e) => fin(`Vibe n'a pas démarré : ${e.message}`));
  v.on("close", (c) => fin(c ? `Vibe s'est arrêté avec une erreur. ${err.trim().split("\n").slice(-4).join("\n")}` : dit ? null : "Vibe n'a rien répondu."));
}
