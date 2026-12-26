// Lance un vrai Firefox avec l'extension, piloté par geckodriver. FIREFOX et GECKODRIVER donnent les programmes.
const http = require("http"), fs = require("fs"), path = require("path"), os = require("os"), { spawn, execFileSync } = require("child_process");
const pause = (ms) => new Promise((r) => setTimeout(r, ms)), UUID = "11111111-2222-4333-8444-555555555555", ID = "browser-extension-for-mistral-vibe@dis-bzh.github.io";
exports.pause = pause; exports.base = `moz-extension://${UUID}/`;
const sorties = exports.sorties = path.join(__dirname, "..", "sorties"); fs.mkdirSync(sorties, { recursive: true });
exports.demarrer = async ({ port = 4455, modifier, pages = true, langue = "fr", largeur = 1100, hauteur = 900 } = {}) => {
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), "firefox-")), maison = path.join(profil, "maison"); fs.mkdirSync(maison);
  process.env.HOME = maison; process.env.VIBE_HOME = path.join(maison, ".vibe"); delete process.env.XDG_CONFIG_HOME;
  execFileSync(process.execPath, [path.join(__dirname, "../installer.js")], { stdio: "ignore" });
  const ext = require("../construire")(path.join(profil, "extension")); modifier?.(ext);
  // Ce Firefox d'essai n'a pas forcément la traduction française : on impose la langue de l'extension.
  for (const f of ["langue.js", "page.js"]) { const p = path.join(ext, f); fs.writeFileSync(p, fs.readFileSync(p, "utf8").replace("chrome.i18n.getUILanguage()", JSON.stringify(langue))); }
  const serveurs = pages ? [8971, 8972].map((p) => http.createServer((q, r) => { const f = path.join(__dirname, path.basename(q.url)); if (q.url === "/api/donnees") { r.setHeader("content-type", "application/json"); return r.end("{}"); } if (!/\.html$/.test(q.url) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader("content-type", "text/html;charset=utf-8"); setTimeout(() => r.end(fs.readFileSync(f)), /lente/.test(f) ? 500 : 0); }).listen(p)) : [];
  const journal = fs.openSync(path.join(sorties, `gecko-${port}.log`), "w"), libs = path.dirname(fs.realpathSync(process.env.FIREFOX));
  const gd = spawn(process.env.GECKODRIVER, ["--port", String(port), "--websocket-port", String(port + 100), "--allow-system-access"], { stdio: ["ignore", journal, journal], env: { ...process.env, LD_LIBRARY_PATH: libs } });
  const w = async (m, p, corps) => { const r = await fetch(`http://127.0.0.1:${port}${p}`, { method: m, headers: { "content-type": "application/json" }, body: corps && JSON.stringify(corps) }), j = await r.json(); if (!r.ok) throw new Error(`${j.value.error}: ${j.value.message}`.slice(0, 400)); return j.value; };
  for (let i = 0; i < 50; i++) try { await w("GET", "/status"); break; } catch { await pause(100); }
  const s = await w("POST", "/session", { capabilities: { alwaysMatch: { unhandledPromptBehavior: "ignore", "moz:firefoxOptions": { binary: process.env.FIREFOX, args: ["-headless", "-width", String(largeur), "-height", String(hauteur)], prefs: { "intl.locale.requested": langue, "intl.accept_languages": langue, "extensions.webextensions.uuids": JSON.stringify({ [ID]: UUID }), "extensions.webextOptionalPermissionPrompts": false, "extensions.logging.enabled": true, "browser.shell.checkDefaultBrowser": false } } } } });
  const S = `/session/${s.sessionId}`;
  await w("POST", S + "/moz/addon/install", { path: ext, temporary: true }); await pause(1000);
  const cadenas = { p: Promise.resolve() }; // une seule fenêtre est active à la fois côté pilote
  const seul = (f) => { const r = cadenas.p.then(f, f); cadenas.p = r.catch(() => {}); return r; };
  const js = (code, ...args) => w("POST", S + "/execute/sync", { script: code, args });
  const el = async (css) => Object.values(await w("POST", S + "/element", { using: css.startsWith("//") ? "xpath" : "css selector", value: css }))[0];
  // Se place dans l'onglet dont l'adresse correspond, puis joue f.
  const dans = (re, f, delai = 8000) => seul(async () => { for (const fin = Date.now() + delai; ;) { for (const h of (await w("GET", S + "/window/handles")).reverse()) { try { await w("POST", S + "/window", { handle: h }); if (re.test(await w("GET", S + "/url"))) return await f(h); } catch (e) { if (!/no such window|browsing context/i.test(e.message)) throw e; } } if (Date.now() > fin) throw new Error("onglet introuvable : " + re); await pause(100); } });
  const api = { w: (m, p, c) => w(m, S + p, c), js, el, dans, seul, profil, ext, dossier: path.join(maison, ".pilote-vibe"), version: s.capabilities.browserVersion,
    clic: async (css) => w("POST", `${S}/element/${await el(css)}/click`, {}), ecrire: async (css, t) => w("POST", `${S}/element/${await el(css)}/value`, { text: t }),
    // Le pilote n'a pas le droit d'ouvrir une page d'extension : on passe par Firefox lui-même.
    chrome: async (code, ...args) => { await w("POST", S + "/moz/context", { context: "chrome" }); try { return await js(code, ...args); } finally { await w("POST", S + "/moz/context", { context: "content" }); } },
    ouvrirExtension: (page) => seul(() => api.chrome("const w=Services.wm.getMostRecentWindow('navigator:browser'); w.gBrowser.selectedTab = w.gBrowser.addTab(arguments[0], { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() });", exports.base + page)),
    ouvrir: (url, type = "tab") => seul(async () => { const h = (await w("POST", S + "/window/new", { type })).handle; await w("POST", S + "/window", { handle: h }); await w("POST", S + "/url", { url }); return h; }),
    capture: async (nom) => fs.writeFileSync(path.join(sorties, nom), Buffer.from(await w("GET", S + "/screenshot"), "base64")),
    fermer: (h) => seul(async () => { if (h) await w("POST", S + "/window", { handle: h }); await w("DELETE", S + "/window"); }),
    async fin() { await w("DELETE", S).catch(() => {}); gd.kill(); serveurs.forEach((x) => x.close()); fs.rmSync(profil, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } };
  // Répond à la prochaine demande, comme le ferait l'utilisateur.
  api.vues = [];
  api.repondre = (choix, delai) => dans(/demande\.html/, async () => { for (let i = 0; i < 40 && !await js("return !!document.querySelector('.demande button:not([disabled])')"); i++) await pause(100); api.vues.push(await js("return document.querySelector('.demande').innerText")); await api.clic(`//button[text()="${choix}"]`); await pause(200); }, delai);
  return api;
};
