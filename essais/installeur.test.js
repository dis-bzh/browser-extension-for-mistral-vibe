// L'installateur : réglages de Vibe préservés, recherche de Vibe, registre Windows.
const { test } = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), os = require("os"), { spawnSync, execFileSync } = require("child_process"), { parse } = require("smol-toml");
const WIN = process.platform === "win32", INST = path.join(__dirname, "..", "installer.js");
const CLE = "HKCU\\Software\\BraveSoftware\\Brave-Browser\\NativeMessagingHosts\\pilote_vibe";
function maison(t) { const h = fs.mkdtempSync(path.join(os.tmpdir(), "maison é ")); t.after(() => fs.rmSync(h, { recursive: true, force: true })); return h; }
function lancer(h, args = [], plus = {}, avant = []) {
  const env = { ...process.env, HOME: h, USERPROFILE: h, APPDATA: path.join(h, "AppData", "Roaming"), LOCALAPPDATA: path.join(h, "AppData", "Local"), ...plus };
  for (const k of ["VIBE_EXE", "VIBE_HOME", "XDG_CONFIG_HOME", "XDG_DATA_HOME", "XDG_BIN_HOME", "UV_TOOL_DIR", "UV_TOOL_BIN_DIR"]) delete env[k];
  return spawnSync(process.execPath, [...avant, INST, ...args], { env, encoding: "utf8" });
}
const CAS = {
  "aucun fichier": null,
  "liste vide": 'active_model = "x"\nmcp_servers = []\n\n[tools.bash]\npermission = "ask"\n',
  "autre serveur, fins de ligne Windows": 'a = 1\r\n\r\n[[mcp_servers]]\r\nname = "linear"\r\nurl = "u"\r\n[mcp_servers.auth]\r\ntype = "oauth"\r\n\r\n[x]\r\ny = 2\r\n',
  "ancienne entrée": '[[mcp_servers]]\nname = "navigateur"\ncommand = "vieux"\nargs = [\n    "é",\n]\n[mcp_servers.env]\nA = "1"\n\n[[mcp_servers]]\nname = "b"\nurl = "z"\n[x]\ny = 2\n',
};
for (const [nom, texte] of Object.entries(CAS)) test("réglages de Vibe : " + nom, (t) => {
  const h = maison(t), c = path.join(h, ".vibe", "config.toml");
  if (texte !== null) { fs.mkdirSync(path.dirname(c)); fs.writeFileSync(c, texte); }
  const { mcp_servers: serveurs = [], ...reste } = parse(texte || ""), autres = serveurs.filter((s) => s.name !== "navigateur");
  for (let i = 0; i < 2; i++) { const r = lancer(h); assert.equal(r.status, 0, r.stdout + r.stderr); }
  const { mcp_servers: apres, ...resteApres } = parse(fs.readFileSync(c, "utf8")), n = apres.filter((s) => s.name === "navigateur");
  assert.deepEqual(resteApres, reste); assert.deepEqual(apres.filter((s) => s.name !== "navigateur"), autres);
  assert.equal(n.length, 1); assert.equal(n[0].command, process.execPath); assert(fs.existsSync(n[0].args[0]));
  if (texte) assert.equal(fs.readFileSync(c + ".avant-pilote-vibe", "utf8"), texte);
  assert.equal(lancer(h, ["--desinstaller"]).status, 0);
  assert.deepEqual(parse(fs.readFileSync(c, "utf8")).mcp_servers || [], autres);
});
test("liste écrite sur une ligne : refus sans rien abîmer", (t) => {
  const h = maison(t), c = path.join(h, ".vibe", "config.toml"), x = 'mcp_servers = [{ name = "z" }]\n';
  fs.mkdirSync(path.dirname(c)); fs.writeFileSync(c, x);
  assert.equal(lancer(h).status, 1); assert.equal(fs.readFileSync(c, "utf8"), x);
});
test("registre et relais sous Windows", { skip: !WIN }, (t) => {
  const h = maison(t), r = lancer(h); assert.equal(r.status, 0, r.stdout + r.stderr);
  const d = path.join(h, "AppData", "Local", "PiloteVibe");
  execFileSync("reg.exe", ["query", CLE, "/ve"]);
  // Lance le relais comme le fait le navigateur et lit son premier message.
  const p = spawnSync("cmd.exe", ["/d", "/c", "relais.bat"], { cwd: d, input: "", timeout: 15000 });
  assert.equal(p.status, 0, String(p.stderr));
  assert.equal(lancer(h, ["--desinstaller"]).status, 0);
  assert.notEqual(spawnSync("reg.exe", ["query", CLE, "/ve"]).status, 0); assert(!fs.existsSync(d));
});
// Ailleurs que sous Windows, on imite reg.exe et where.exe pour couvrir la recherche de vibe.exe.
const LIEUX = { "~/.local/bin": ".local/bin", "outils uv": "AppData/Roaming/uv/tools/mistral-vibe/Scripts", "pip utilisateur": "AppData/Roaming/Python/Python314/Scripts", "Python du Store": "AppData/Local/Packages/PythonSoftwareFoundation.Python.3.13_x/LocalCache/local-packages/Python313/Scripts", "PATH du registre": "ailleurs/é bin" };
for (const [nom, lieu] of Object.entries(LIEUX)) test("vibe.exe trouvé : " + nom, { skip: WIN }, (t) => {
  const h = maison(t), b = path.join(h, "faux"); fs.mkdirSync(b); const ex = (f, s) => fs.writeFileSync(f, "#!/bin/sh\n" + s, { mode: 0o755 });
  ex(b + "/where.exe", "exit 1\n"); ex(b + "/reg.exe", `[ "$1" = query ] || exit 0\n[ "$2" = 'HKCU\\Environment' ] && printf '    Path    REG_EXPAND_SZ    C:\\\\x;%%USERPROFILE%%/ailleurs/é bin\\r\\n'\n`);
  fs.mkdirSync(path.join(h, lieu), { recursive: true }); ex(path.join(h, lieu, "vibe.exe"), "exit 0\n");
  fs.writeFileSync(h + "/win.js", 'Object.defineProperty(process, "platform", { value: "win32" });');
  const r = lancer(h, [], { PATH: b + ":/usr/bin:/bin" }, ["-r", h + "/win.js"]);
  assert.equal(r.status, 0, r.stdout + r.stderr); assert.equal(JSON.parse(fs.readFileSync(path.join(h, "AppData/Local/PiloteVibe/config.json"), "utf8")).vibe, path.join(h, lieu, "vibe.exe"));
});
