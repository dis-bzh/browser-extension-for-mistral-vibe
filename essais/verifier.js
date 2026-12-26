// Contrôles rapides : syntaxe, versions identiques, fichiers cités présents, identifiant conforme à la clé.
const fs = require("fs"), path = require("path"), assert = require("assert"), { createHash } = require("crypto"), { execFileSync } = require("child_process");
const R = path.join(__dirname, ".."), lire = (f) => fs.readFileSync(path.join(R, f), "utf8");
const m = JSON.parse(lire("extension/manifest.json"));
for (const d of ["extension", "firefox", "pont", "essais", "."]) for (const f of fs.readdirSync(path.join(R, d)).filter((x) => x.endsWith(".js"))) {
  const module = /^(extension|firefox)$/.test(d) && !/^(page|gestes)\.js$/.test(f);
  execFileSync(process.execPath, ["--check", ...(module ? ["--input-type=module"] : []), ...(module ? [] : [path.join(R, d, f)])], { input: module ? lire(`${d}/${f}`) : undefined, stdio: ["pipe", "inherit", "inherit"] });
}
assert.equal(m.version, JSON.parse(lire("package.json")).version, "version du manifeste et de package.json");
const mf = JSON.parse(lire("firefox/manifest.json")), construit = require("../construire")(); assert.equal(mf.version, m.version, "version du manifeste Firefox");
assert(lire("installer.js").includes(`"${mf.browser_specific_settings.gecko.id}"`), "identifiant Firefox dans l'installateur");
for (const f of fs.readdirSync(construit).filter((x) => x.endsWith(".js"))) for (const [, i] of fs.readFileSync(path.join(construit, f), "utf8").matchAll(/from "\.\/([\w-]+\.js)"/g)) assert(fs.existsSync(path.join(construit, i)), `${f} : ${i}`);
assert(lire("pont/serveur-mcp.js").includes(`version: "${m.version}"`), "version du serveur MCP");
for (const f of [m.background.service_worker, m.side_panel?.default_path, ...Object.values(m.icons || {})].filter(Boolean)) assert(fs.existsSync(path.join(R, "extension", f)), f);
const id = [...createHash("sha256").update(Buffer.from(m.key, "base64")).digest("hex").slice(0, 32)].map((c) => String.fromCharCode(97 + parseInt(c, 16))).join("");
assert.equal(id, lire("pont/identifiant.txt").trim(), "identifiant de l'extension");
// Tout texte français affiché doit avoir sa version anglaise : L("anglais", "français").
for (const d of ["extension", "pont"]) for (const f of fs.readdirSync(path.join(R, d)).filter((x) => x.endsWith(".js"))) lire(`${d}/${f}`).split("\n").forEach((l, i) => {
  if (/[éèàêùçÉ«]/.test(l.replace(/(^|\s)\/\/.*$/, "")) && !l.includes("L(")) throw new Error(`${d}/${f}:${i + 1} : texte français sans traduction`);
});
const [en, fr] = ["en", "fr"].map((l) => Object.keys(JSON.parse(lire(`extension/_locales/${l}/messages.json`))).sort()); assert.deepEqual(en, fr);
console.log("ok   contrôles rapides, version " + m.version);
