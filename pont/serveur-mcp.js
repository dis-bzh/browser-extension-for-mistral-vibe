"use strict";
// Lancé par Vibe. Présente les outils du navigateur au format MCP.
const net = require("net"), fs = require("fs"), path = require("path");
const { tube, lignes } = require("./commun");
const { OUTILS, CONSIGNES } = require("./outils-liste");

const envoyer = (o) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...o }) + "\n");
let canal = null, connexion = null, suivant = 0; const attente = new Map();
function connecter() {
  if (canal) return Promise.resolve(canal);
  return connexion ||= new Promise((ok, ko) => {
    const c = net.connect(tube, () => { canal = c; ok(c); });
    lignes(c, (m) => { const p = attente.get(m.id); if (p) { attente.delete(m.id); m.erreur ? p.ko(new Error(m.erreur)) : p.ok(m.resultat); } });
    c.on("error", () => ko(new Error("The browser cannot be reached. Ask the user to open Brave, Chrome or Firefox with the browser extension for Mistral Vibe enabled.")));
    c.on("close", () => { canal = null; for (const p of attente.values()) p.ko(new Error("The browser disconnected.")); attente.clear(); });
  }).finally(() => { connexion = null; });
}
// Le navigateur peut être en train de démarrer : on insiste quelques secondes.
async function joindre() { for (let i = 0; ; i++) try { return await connecter(); } catch (e) { if (i >= 8) throw e; await new Promise((r) => setTimeout(r, 500)); } }
async function appeler(outil, args) {
  const c = await joindre(), id = ++suivant;
  return new Promise((ok, ko) => { attente.set(id, { ok, ko }); c.write(JSON.stringify({ id, outil, args }) + "\n"); });
}
const TYPES = { ".pdf": "application/pdf", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp", ".txt": "text/plain", ".csv": "text/csv", ".json": "application/json", ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ".zip": "application/zip" };
async function deposer({ tabId, ref, path: p }) {
  if (!path.isAbsolute(p)) throw new Error("Give an absolute path.");
  const chemin = fs.realpathSync(p), s = fs.statSync(chemin);
  if (!s.isFile() || s.size > 20 * 1024 * 1024) throw new Error("The file must be 20 MB at most.");
  const jeton = await appeler("_depot_debut", { tabId, ref, chemin, nom: path.basename(chemin), taille: s.size, type: TYPES[path.extname(chemin).toLowerCase()] || "application/octet-stream" });
  const octets = fs.readFileSync(chemin), pas = 480 * 1024;
  for (let i = 0; i === 0 || i < octets.length; i += pas) await appeler("_depot_suite", { jeton, morceau: octets.subarray(i, i + pas).toString("base64"), fin: i + pas >= octets.length });
  return `File "${path.basename(chemin)}" uploaded.`;
}
lignes(process.stdin, async ({ id, method, params }) => {
  if (method === "initialize") return envoyer({ id, result: { protocolVersion: params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: "browser-extension-for-mistral-vibe", version: "0.4.0" }, instructions: CONSIGNES } });
  if (method === "tools/list") return envoyer({ id, result: { tools: OUTILS } });
  if (method === "ping") return envoyer({ id, result: {} });
  if (method === "tools/call") {
    try {
      const { name, arguments: a = {} } = params;
      if (!OUTILS.some((o) => o.name === name)) throw new Error(`Unknown tool: ${name}`);
      const r = await (name === "upload_file" ? deposer(a) : appeler(name, a));
      const content = r && r.image ? [{ type: "image", mimeType: "image/jpeg", data: r.image }, { type: "text", text: r.texte }] : [{ type: "text", text: String(r ?? "Done.") }];
      return envoyer({ id, result: { content } });
    } catch (e) { return envoyer({ id, result: { isError: true, content: [{ type: "text", text: e.message }] } }); }
  }
  if (id !== undefined) envoyer({ id, error: { code: -32601, message: "Unknown method" } });
});
process.stdin.on("end", () => process.exit(0));
