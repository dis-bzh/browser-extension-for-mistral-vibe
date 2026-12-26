// Lance un vrai Chromium avec l'extension et joue le rôle de l'utilisateur.
const { chromium } = require(process.env.OUTILS_NODE ? process.env.OUTILS_NODE + "/node_modules/playwright" : "playwright");
const http = require("http"), fs = require("fs"), path = require("path"), os = require("os"), { spawn } = require("child_process");
// Tout vit dans le profil d'essai : rien ne touche au dossier personnel.
const WIN = process.platform === "win32";
const sorties = exports.sorties = path.join(__dirname, "..", "sorties"); fs.mkdirSync(sorties, { recursive: true });
const profil = fs.mkdtempSync(path.join(os.tmpdir(), "profil-")), maison = path.join(profil, "maison");
fs.mkdirSync(maison); process.env.HOME = maison; process.env.VIBE_HOME = path.join(maison, ".vibe"); delete process.env.XDG_CONFIG_HOME;
if (WIN) { process.env.USERPROFILE = maison; process.env.LOCALAPPDATA = path.join(maison, "AppData", "Local"); process.env.APPDATA = path.join(maison, "AppData", "Roaming"); }
require("child_process").execFileSync(process.execPath, [path.join(__dirname, "../installer.js")], { stdio: "inherit" });
const { dossier } = require("../pont/commun");
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
exports.pause = pause;
exports.demarrer = async (langue = "fr") => {
  const serveurs = [8971, 8972].map((p) => http.createServer((q, r) => { const f = path.join(__dirname, path.basename(q.url)); if (q.url === "/api/donnees") { r.setHeader("content-type", "application/json"); return r.end("{}"); } if (!/\.html$/.test(q.url) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader("content-type", "text/html;charset=utf-8"); setTimeout(() => r.end(fs.readFileSync(f)), /lente/.test(f) ? 500 : 0); }).listen(p));
  // Sous Windows, le Chromium d'essai lit sa propre clé de registre ; ailleurs, le dossier du profil.
  if (WIN) require("child_process").execFileSync("reg.exe", ["add", "HKCU\\Software\\Google\\Chrome for Testing\\NativeMessagingHosts\\pilote_vibe", "/ve", "/t", "REG_SZ", "/d", path.join(dossier, "pilote_vibe.json"), "/f"], { stdio: "ignore" });
  else fs.cpSync(path.join(os.homedir(), ".config/chromium/NativeMessagingHosts"), path.join(profil, "NativeMessagingHosts"), { recursive: true });
  const ext = path.join(dossier, "extension");
  const ctx = await chromium.launchPersistentContext(profil, { channel: "chromium", headless: true, viewport: null, env: { ...process.env, LANGUAGE: langue, LANG: langue === "fr" ? "fr_FR.UTF-8" : "en_US.UTF-8" }, args: [`--lang=${langue}`, `--disable-extensions-except=${ext}`, `--load-extension=${ext}`, "--window-size=1100,900", ...(process.env.ECHELLE ? [`--force-device-scale-factor=${process.env.ECHELLE}`] : [])] });
  const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent("serviceworker", { timeout: 15000 });
  const id = new URL(sw.url()).host;
  const reponses = []; const vues = [];
  ctx.on("dialog", () => {}); // les boîtes de dialogue reviennent à l'extension
  // Répond aux fenêtres de demande selon la file « reponses » ; sans consigne, refuse.
  ctx.on("page", async (p) => {
    await p.waitForLoadState().catch(() => {});
    if (!p.url().includes("demande.html")) return;
    const t = await p.locator(".demande").innerText().catch(() => ""); vues.push(t.replace(/\s+/g, " "));
    const choix = reponses.shift() || (langue === "fr" ? "Refuser" : "Deny");
    await p.getByRole("button", { name: choix }).click({ timeout: 4000 }).catch((e) => vues.push("ERREUR " + e.message));
  });
  return { ctx, sw, id, dossier, reponses, vues, async fin() { await ctx.close(); serveurs.forEach((s) => s.close()); try { fs.rmSync(profil, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch {} } };
};
exports.mcp = () => {
  const p = spawn(process.execPath, [path.join(dossier, "pont/serveur-mcp.js")], { stdio: ["pipe", "pipe", "inherit"] }), att = new Map(); let n = 0;
  require("../pont/commun").lignes(p.stdout, (m) => att.get(m.id)?.(m));
  const req = (method, params) => new Promise((ok) => { const id = ++n; att.set(id, ok); p.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n"); });
  return { req, async o(name, args = {}) { const { result } = await req("tools/call", { name, arguments: args }); return { ko: !!result.isError, t: result.content.map((c) => c.text || "").join("\n"), img: result.content.find((c) => c.data)?.data }; }, fin: () => p.kill() };
};
