"use strict";
// Installe le relais pour l'utilisateur courant, sans droits d'administrateur. « --desinstaller » retire tout.
const fs = require("fs"), path = require("path"), os = require("os"), { execFileSync } = require("child_process");
const { dossier } = require("./pont/commun");
const L = (en, fr) => /^fr/i.test(Intl.DateTimeFormat().resolvedOptions().locale) ? fr : en;
const WIN = process.platform === "win32", NOM = "pilote_vibe";
const ID = fs.readFileSync(path.join(__dirname, "pont", "identifiant.txt"), "utf8").trim();
const CLES = ["BraveSoftware\\Brave-Browser", "Google\\Chrome", "Chromium"].map((k) => `HKCU\\Software\\${k}\\NativeMessagingHosts\\${NOM}`);
const conf = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config");
const DOSSIERS = process.platform === "darwin"
  ? ["BraveSoftware/Brave-Browser", "Google/Chrome", "Chromium"].map((d) => path.join(os.homedir(), "Library/Application Support", d, "NativeMessagingHosts"))
  : ["BraveSoftware/Brave-Browser", "google-chrome", "chromium"].map((d) => path.join(conf, d, "NativeMessagingHosts"));

// Firefox range ses programmes reliés ailleurs et reconnaît l'extension à son identifiant, pas à une adresse.
const FIREFOX = WIN ? `HKCU\\Software\\Mozilla\\NativeMessagingHosts\\${NOM}` : path.join(os.homedir(), process.platform === "darwin" ? "Library/Application Support/Mozilla/NativeMessagingHosts" : ".mozilla/native-messaging-hosts");
const ID_FIREFOX = "browser-extension-for-mistral-vibe@dis-bzh.github.io";

const VIBE = WIN ? "vibe.exe" : "vibe";
const lignes = (cmd, args) => { try { return execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 15000, windowsHide: true }).split(/\r?\n/).map((l) => l.trim()).filter(Boolean); } catch { return []; } };
const sousDossiers = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => path.join(d, e.name)); } catch { return []; } };
const existe = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };

// Le PATH enregistré dans Windows peut être plus récent que celui de cette fenêtre.
function pathWindows() {
  return ["HKCU\\Environment", "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment"]
    .flatMap((c) => lignes("reg.exe", ["query", c, "/v", "Path"])).map((l) => /REG_(?:EXPAND_)?SZ\s+(.*)$/.exec(l)?.[1]).filter(Boolean)
    .flatMap((v) => v.split(";")).map((d) => d.trim().replace(/^"|"$/g, "").replace(/%([^%]+)%/g, (t, n) => process.env[n] ?? t)).filter(Boolean);
}
// Dossiers où uv, pipx et pip rangent les commandes, même quand ils ne sont pas dans le PATH.
function dossiersConnus() {
  const e = process.env, m = os.homedir(), bin = WIN ? "Scripts" : "bin";
  const roaming = e.APPDATA || path.join(m, "AppData", "Roaming"), local = e.LOCALAPPDATA || path.join(m, "AppData", "Local");
  const l = [e.UV_TOOL_BIN_DIR, e.XDG_BIN_HOME, e.XDG_DATA_HOME && path.join(e.XDG_DATA_HOME, "..", "bin"), e.PIPX_BIN_DIR, path.join(m, ".local", "bin")];
  for (const u of ["uv", path.join(m, ".local", "bin", WIN ? "uv.exe" : "uv")]) { l.push(lignes(u, ["tool", "dir", "--bin"])[0]); const t = lignes(u, ["tool", "dir"])[0]; if (t) l.push(path.join(t, "mistral-vibe", bin)); }
  for (const r of [e.UV_TOOL_DIR, WIN && path.join(roaming, "uv", "tools"), WIN && path.join(roaming, "uv", "data", "tools"), path.join(m, ".local", "share", "uv", "tools"), e.PIPX_HOME && path.join(e.PIPX_HOME, "venvs"), path.join(m, "pipx", "venvs"), WIN && path.join(local, "pipx", "pipx", "venvs"), path.join(m, ".local", "share", "pipx", "venvs")]) if (r) l.push(path.join(r, "mistral-vibe", bin));
  if (WIN) for (const d of [...sousDossiers(path.join(roaming, "Python")), ...sousDossiers(path.join(local, "Programs", "Python")), ...sousDossiers(path.join(local, "Python")), ...sousDossiers(path.join(local, "Packages")).filter((p) => /PythonSoftwareFoundation/.test(p)).flatMap((p) => sousDossiers(path.join(p, "LocalCache", "local-packages")))]) l.push(path.join(d, "Scripts"), d);
  return l.filter(Boolean);
}
const nettoyer = (p) => p.trim().replace(/^&\s*/, "").replace(/^["']+|["']+$/g, "");
function depuisSaisie(t) { const p = nettoyer(t); return p && ([p, path.join(p, VIBE)].find((x) => existe(x) && (!WIN || /\.exe$/i.test(x)))) || null; }
function trouverVibe() {
  const donne = process.argv.slice(2).find((x) => !x.startsWith("--")) || process.env.VIBE_EXE;
  if (donne) return depuisSaisie(donne);
  const dansPath = lignes(WIN ? "where.exe" : "which", ["vibe"]).find((x) => !WIN || /\.exe$/i.test(x));
  if (dansPath) return dansPath;
  return [...(WIN ? pathWindows() : []), ...dossiersConnus()].map((d) => path.join(d, VIBE)).find(existe) || null;
}

// ---------- Configuration de Vibe ----------
// Vibe Desktop et la ligne de commande lisent le même fichier. Sans ligne de commande, on l'écrit ici.
const CONFIG = path.join(process.env.VIBE_HOME || path.join(os.homedir(), ".vibe"), "config.toml");
function sansNavigateur(texte) {
  const blocs = [[]];
  for (const l of texte.split("\n")) { if (/^\s*\[\[?[\w."' -]+\]\]?\s*(#.*)?$/.test(l) && !/^\s*\[\[?\s*mcp_servers\s*\./.test(l)) blocs.push([]); blocs.at(-1).push(l); }
  return blocs.filter((b) => !(/^\s*\[\[\s*mcp_servers\s*\]\]/.test(b[0]) && b.some((l) => /^\s*name\s*=\s*["']navigateur["']/.test(l)))).map((b) => b.join("\n")).join("\n");
}
function configurer(ajouter) {
  const avant = existe(CONFIG) ? fs.readFileSync(CONFIG, "utf8") : "";
  let t = sansNavigateur(avant);
  if (ajouter) {
    const entete = t.search(/^\s*\[\[?[\w."' -]+\]\]?\s*(#.*)?$/m), haut = entete < 0 ? t : t.slice(0, entete);
    const vide = haut.replace(/^[ \t]*mcp_servers[ \t]*=[ \t]*\[\s*\][ \t]*(#.*)?$/m, "");
    if (/^\s*mcp_servers\s*=/m.test(vide)) throw new Error(L(`the mcp_servers list in ${CONFIG} is written on one line. Turn it into [[mcp_servers]] sections, then run this installer again.`, `la liste mcp_servers de ${CONFIG} est écrite sur une ligne. Transforme-la en sections [[mcp_servers]], puis relance cet installateur.`));
    t = (vide + t.slice(haut.length)).trimEnd();
    const q = JSON.stringify;
    t += (t ? "\n\n" : "") + ["[[mcp_servers]]", 'name = "navigateur"', 'transport = "stdio"', "command = " + q(process.execPath), "args = [" + q(path.join(dossier, "pont", "serveur-mcp.js")) + "]", "tool_timeout_sec = 600.0", ""].join("\n");
  }
  if (t === avant) return;
  fs.mkdirSync(path.dirname(CONFIG), { recursive: true, mode: 0o700 });
  const copie = CONFIG + ".avant-pilote-vibe"; if (avant && !existe(copie)) fs.writeFileSync(copie, avant, { mode: 0o600 });
  fs.writeFileSync(CONFIG + ".tmp", t, { mode: 0o600 }); fs.renameSync(CONFIG + ".tmp", CONFIG);
}
const vibe = trouverVibe();

if (process.argv.includes("--desinstaller")) {
  if (WIN) for (const c of [...CLES, FIREFOX]) try { execFileSync("reg.exe", ["delete", c, "/f"], { stdio: "ignore" }); } catch {}
  else for (const d of [...DOSSIERS, FIREFOX]) fs.rmSync(path.join(d, NOM + ".json"), { force: true });
  try { configurer(false); } catch (e) { console.log("[!] " + e.message); }
  fs.rmSync(dossier, { recursive: true, force: true });
  console.log(L("Uninstalled. Also remove the extension in brave://extensions or about:addons.", "Désinstallé. Retire aussi l'extension dans brave://extensions ou about:addons."));
  process.exit(0);
}

fs.mkdirSync(dossier, { recursive: true, mode: 0o700 });
for (const d of ["extension", "pont"]) { fs.rmSync(path.join(dossier, d), { recursive: true, force: true }); fs.cpSync(path.join(__dirname, d), path.join(dossier, d), { recursive: true }); }
if (existe(path.join(__dirname, "construire.js"))) require("./construire")(path.join(dossier, "firefox"));
fs.writeFileSync(path.join(dossier, "config.json"), JSON.stringify({ vibe }, null, 2));

// Un .bat ne lit pas bien les accents d'un chemin : on reste en chemins relatifs, et sur PATH si besoin.
const lanceur = path.join(dossier, WIN ? "relais.bat" : "relais.sh");
const node = /^[\x20-\x7e]+$/.test(process.execPath) ? process.execPath : "node";
fs.writeFileSync(lanceur, WIN ? `@echo off\r\n"${node}" "%~dp0pont\\relais.js"\r\n` : `#!/bin/sh\nexec "${process.execPath}" "$(dirname "$0")/pont/relais.js"\n`, { mode: 0o700 });
const decrire = (droits) => JSON.stringify({ name: NOM, description: "Bridge between the browser and Mistral Vibe", path: lanceur, type: "stdio", ...droits }, null, 2);
const manifeste = decrire({ allowed_origins: [`chrome-extension://${ID}/`] }), manifesteFirefox = decrire({ allowed_extensions: [ID_FIREFOX] });
if (WIN) {
  const f = path.join(dossier, NOM + ".json"); fs.writeFileSync(f, manifeste);
  for (const c of CLES) execFileSync("reg.exe", ["add", c, "/ve", "/t", "REG_SZ", "/d", f, "/f"], { stdio: "ignore" });
  const g = path.join(dossier, NOM + ".firefox.json"); fs.writeFileSync(g, manifesteFirefox);
  execFileSync("reg.exe", ["add", FIREFOX, "/ve", "/t", "REG_SZ", "/d", g, "/f"], { stdio: "ignore" });
} else for (const d of DOSSIERS) { fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, NOM + ".json"), manifeste); }
if (!WIN) { fs.mkdirSync(FIREFOX, { recursive: true }); fs.writeFileSync(path.join(FIREFOX, NOM + ".json"), manifesteFirefox); }
console.log(L("[ok] Bridge installed in ", "[ok] Relais installé dans ") + dossier);

try {
  configurer(true);
  console.log(L("[ok] Vibe Desktop configured: ", "[ok] Vibe Desktop configuré : ") + CONFIG);
  console.log(vibe ? L("[ok] Command line found, the panel can also chat: ", "[ok] Ligne de commande trouvée, le panneau peut aussi discuter : ") + vibe : L("[i] Write your requests in Vibe Desktop, in Code mode.", "[i] Tu écriras tes demandes dans Vibe Desktop, en mode Code."));
} catch (e) { console.log(L("[!] Vibe could not be configured: ", "[!] Vibe n'a pas pu être configuré : ") + e.message); process.exitCode = 1; }
const ext = path.join(dossier, "extension");
console.log(L(`
In Brave:
  1. Open brave://extensions and turn on "Developer mode".
  2. Click "Load unpacked".
  3. Choose this folder: ${ext}

In Firefox (until it is closed): open about:debugging#/runtime/this-firefox, click "Load Temporary Add-on" and choose ${path.join(dossier, "firefox", "manifest.json")}

Then quit Vibe Desktop completely and open it again.`, `
Dans Brave :
  1. Ouvre brave://extensions et active le « Mode développeur ».
  2. Clique sur « Charger l'extension non empaquetée ».
  3. Choisis ce dossier : ${ext}

Dans Firefox (jusqu'à sa fermeture) : ouvre about:debugging#/runtime/this-firefox, clique sur « Charger un module complémentaire temporaire » et choisis ${path.join(dossier, "firefox", "manifest.json")}

Ensuite, ferme complètement Vibe Desktop et rouvre-le.`));
