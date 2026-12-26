// Version Android, imitée : même Firefox d'ordinateur, mais privé des fonctions absentes de Firefox pour Android
// (données de compatibilité de MDN) et avec un petit écran. La discussion parle à une fausse API Mistral.
// Ne remplace pas un essai sur un vrai téléphone.
const { demarrer, pause, sorties } = require("./firefox"), http = require("http"), fs = require("fs"), path = require("path"), assert = require("assert");
let recus = [], etape = 0, ref, tab, codes = [429]; // la première réponse est un refus passager
const S = (n, a) => ({ id: "appel" + String(etape).padStart(4, "0"), type: "function", function: { name: n, arguments: JSON.stringify(a) } });
const api = http.createServer((q, r) => { let b = ""; q.on("data", (d) => b += d).on("end", async () => {
  r.setHeader("content-type", "application/json");
  if (q.headers.authorization !== "Bearer bonne-cle") { r.statusCode = 401; return r.end('{"message":"Unauthorized"}'); }
  if (q.url === "/v1/models") return r.end(JSON.stringify({ data: [{ id: "mistral-large-4-0", capabilities: { function_calling: true, vision: true } }, { id: "mistral-medium-x", capabilities: { function_calling: true, vision: true } }, { id: "mistral-embed", capabilities: { function_calling: false } }] }));
  const c = codes.shift(); if (c) { r.statusCode = c; r.setHeader("retry-after", "1"); return r.end('{"message":"Rate limit"}'); }
  const j = JSON.parse(b), t = JSON.stringify(j.messages); recus.push(j);
  tab = +(/tabId (\d+)/.exec(t) || [])[1]; ref = (/button \W*Afficher\W* \[(ref_\w+)\]/.exec(t) || [])[1] || ref;
  const pas = [() => [S("tabs_context", {}), S("find", { tabId: tab, query: "afficher" })], () => [S("computer", { tabId: tab, action: "left_click", ref })], () => [S("computer", { tabId: tab, action: "screenshot" })], () => [S("tabs_create", { url: "http://localhost:8971/page2.html" })], () => [S("find", { tabId: tab, query: "nom" })], async () => { await pause(+process.env.LENT || 40000); return null; }, null, () => [S("computer", { tabId: tab, action: "wait", duration: 9 })]][etape++];
  const appels = pas && await pas();
  r.end(JSON.stringify({ choices: [{ message: { role: "assistant", content: appels ? "" : `**Fini** étape ${etape}`, tool_calls: appels }, finish_reason: appels ? "tool_calls" : "stop" }] }));
}); }).listen(8099);
(async () => {
  const b = await demarrer({ port: 4465, largeur: 450, hauteur: 850, modifier(ext) {
    fs.writeFileSync(path.join(ext, "faux-android.js"), `for (const c of [globalThis.chrome, globalThis.browser]) { for (const k of ["windows","tabGroups","sidebarAction","commands"]) { try { delete c[k]; } catch {} if (c[k]) Object.defineProperty(c, k, { value: undefined }); }
for (const k of ["group","ungroup","getZoom","setZoom","setZoomSettings"]) { try { delete c.tabs[k]; } catch {} if (c.tabs[k]) Object.defineProperty(c.tabs, k, { value: undefined }); } }
globalThis.__faux = [typeof chrome.windows, typeof chrome.tabs.group, typeof chrome.runtime.connectNative].join();`);
    for (const f of ["fond.js", "panneau.js"]) { const p = path.join(ext, f); fs.writeFileSync(p, 'import "./faux-android.js";\n' + fs.readFileSync(p, "utf8")); }
    const p = path.join(ext, "mistral.js"); fs.writeFileSync(p, fs.readFileSync(p, "utf8").replace("https://api.mistral.ai/v1", "http://127.0.0.1:8099/v1"));
  } });
  let code = 0; const PAN = /panneau\.html/, texte = () => b.dans(PAN, () => b.js("return document.body.innerText"));
  const attendre = async (re, delai = 15000) => { let t; for (const fin = Date.now() + delai; Date.now() < fin; await pause(250)) if (re.test(t = await texte())) return t; throw new Error(`attendu ${re}, vu : ${t}`); };
  const dire = (t) => b.dans(PAN, () => b.js("document.querySelector('#texte').value=arguments[0];document.querySelector('#envoi').requestSubmit()", t));
  try {
    await b.ouvrir("http://127.0.0.1:8971/page.html"); await b.ouvrirExtension("panneau.html"); await pause(800);
    assert.equal(await b.dans(PAN, () => b.js("return window.wrappedJSObject ? window.wrappedJSObject.__faux : window.__faux")), "undefined,undefined,undefined");
    await b.dans(PAN, async () => { assert(await b.js("return document.querySelector('#envoi').hidden && document.querySelector('#reglages').open && document.querySelector('#rrelier').hidden")); await b.capture("android-reglages.png"); await b.ecrire("#cle", "mauvaise"); await b.clic("#fcle button"); });
    await attendre(/Mistral a refusé la clé/); await b.dans(PAN, async () => { await b.ecrire("#cle", "bonne-cle"); await b.clic("#fcle button"); }); await attendre(/Clé Mistral enregistrée/);
    assert.deepEqual(await b.dans(PAN, () => b.js("return [...document.querySelectorAll('#modele option')].map(o=>o.value)")), ["mistral-large-4-0", "mistral-medium-x"]);
    assert(!/bonne-cle/.test(await b.dans(PAN, () => b.js("return document.documentElement.outerHTML")))); console.log("ok   clé refusée, puis acceptée, modèles proposés");
    // Le panneau est au premier plan : la discussion part de l'onglet du site, comme avec la fenêtre surgissante d'Android.
    const versPage = () => b.seul(() => b.chrome("const g=Services.wm.getMostRecentWindow('navigator:browser').gBrowser; g.selectedTab=g.tabs.find(t=>/8971\\/page\\.html/.test(t.linkedBrowser.currentURI.spec));"));
    await b.dans(PAN, () => b.js("setTimeout(()=>{document.querySelector('#texte').value='Clique sur Afficher';document.querySelector('#envoi').requestSubmit()},1200)")); await versPage(); await pause(3500); // chercher un onglet le met devant : on attend que la demande soit partie
    await b.repondre("Autoriser pour cette session", 20000);
    await b.repondre("Autoriser pour cette session", 20000);
    // Panneau fermé pendant que Mistral réfléchit : l'extension doit rester éveillée et garder la réponse.
    await b.dans(PAN, () => b.w("DELETE", "/window")); const debut = Date.now(); while (!recus[5]) await pause(200); await pause((+process.env.LENT || 40000) + 1500);
    await b.ouvrirExtension("panneau.html"); await attendre(/Fini étape 6/, 5000); assert(!/en pause/.test(await texte())); assert(Date.now() - debut > (+process.env.LENT || 40000) - 3000);
    const t = JSON.stringify(recus.at(-1).messages); assert.match(t, /Clicked button/); assert.match(t, /Tab opened/); assert.match(await b.dans(/8971\/page\.html/, () => b.js("return document.getElementById('out').textContent")), /affiché/);
    const im = recus[3].messages.at(-1); assert.equal(im.content[1].type, "image_url"); assert.match(im.content[1].image_url, /^data:image\/jpeg;base64,/); fs.writeFileSync(path.join(sorties, "android-capture.jpg"), Buffer.from(im.content[1].image_url.split(",")[1], "base64"));
    for (const j of recus) for (const [i, m] of j.messages.entries()) if (m.tool_calls) assert.deepEqual(j.messages.slice(i + 1, i + 1 + m.tool_calls.length).map((x) => x.tool_call_id), m.tool_calls.map((x) => x.id));
    assert(!recus[0].tools.some((x) => /upload_file|console|resize/.test(x.function.name))); await b.dans(PAN, () => b.capture("android-panneau.png"));
    console.log("ok   refus passager, accords en onglet, clic, capture, nouvel onglet, réponse lente de Mistral sans mise en veille");
    await dire("Et après ?"); await attendre(/Fini étape 7/); assert(recus.at(-1).messages.some((m) => /Clique sur Afficher/.test(m.content))); console.log("ok   suite de la conversation");
    await dire("Attends"); await attendre(/Attente/); await b.dans(PAN, () => b.js("document.querySelector('#arret').click()")); await attendre(/Vibe est arrêté/);
    etape = 6; await dire("Reprends"); await attendre(/Reprends[^]*Fini étape 7/); const f = recus.at(-1).messages.slice(-3).map((m) => m.role); assert.deepEqual(f, ["tool", "assistant", "user"]); console.log("ok   arrêt puis reprise, conversation valide");
  } catch (e) { code = 1; console.log("ÉCHEC", e.message, "\nreçus", recus.map((x) => JSON.stringify(x.messages.at(-1)).slice(0, 300)).join("\n"), b.vues); }
  await b.fin(); process.exit(code);
})().catch((e) => { console.log("ÉCHEC", e); process.exit(1); });
