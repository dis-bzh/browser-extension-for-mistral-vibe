const { demarrer, mcp, pause, sorties } = require("./banc"), path = require("path"), fs = require("fs"), assert = require("assert");
let ok = 0, ko = 0;
const test = async (nom, f) => { try { await Promise.race([f(), pause(30000).then(() => { throw new Error("délai dépassé"); })]); ok++; console.log("ok   " + nom); } catch (e) { ko++; console.log("ÉCHEC " + nom + "\n     " + String(e.message).slice(0, 700)); } };
(async () => {
  const b = await demarrer(), m = mcp(); console.log("identifiant", b.id);
  await m.req("initialize", { protocolVersion: "2025-06-18" }); await pause(800);
  const U = "http://127.0.0.1:8971/page.html"; let id, P;
  const lis = () => P.locator("#out").innerText();
  const refDe = async (q, re) => { const r = await m.o("find", { tabId: id, query: q }); const l = r.t.split("\n").find((x) => re.test(x)); if (!l) throw new Error("introuvable : " + r.t); return /\[(ref_[\w.]+)\]/.exec(l)[1]; };
  const clic = async (q, re) => m.o("computer", { tabId: id, action: "left_click", ref: await refDe(q, re) });

  await test("refus d'un site", async () => { b.reponses.push("Refuser"); const r = await m.o("tabs_create", { url: U }); assert(r.ko && /pas autorisé/.test(r.t), r.t); });
  await test("autorisation et ouverture", async () => { b.reponses.push("Autoriser pour cette session"); const r = await m.o("tabs_create", { url: U }); assert(!r.ko, r.t); id = +/"tabId":(\d+)/.exec(r.t)[1]; P = b.ctx.pages().find((p) => p.url() === U); assert(P); });
  if (!P) { console.log(b.vues); await b.fin(); process.exit(1); }
  await test("onglet étranger invisible", async () => { const p = await b.ctx.newPage(); await p.goto("http://127.0.0.1:8971/page2.html"); const r = await m.o("tabs_context"); assert(!/page2/.test(r.t), r.t); await p.close(); await P.bringToFront(); });
  await test("lecture, secret masqué, balise neutralisée, cadre non lu", async () => { const r = await m.o("read_page", { tabId: id }); assert(!/secret123/.test(r.t)); assert(/Bouton caché/.test(r.t), "ombre"); assert(/localhost:8972 : non lu/.test(r.t), r.t); assert.equal(r.t.match(/<\/contenu_de_page>/g).length, 1); });
  await test("texte", async () => { const r = await m.o("get_page_text", { tabId: id }); assert(/Boutique/.test(r.t)); });
  await test("clic réel par référence", async () => { const r = await clic("afficher", /Afficher/); assert(!r.ko, r.t); assert.equal(await lis(), "affiché isTrusted=true"); });
  await test("bouton sensible refusé", async () => { const r = await clic("acheter", /Acheter/); assert(r.ko, r.t); assert.notEqual(await lis(), "ACHETÉ"); });
  await test("bouton sensible accepté", async () => { b.reponses.push("Autoriser cette fois"); const r = await clic("acheter", /Acheter/); assert(!r.ko, r.t); assert.equal(await lis(), "ACHETÉ"); });
  await test("saisie", async () => { await clic("nom", /champ text "Nom"/); const r = await m.o("computer", { tabId: id, action: "type", text: "Élodie D." }); assert(!r.ko, r.t); assert.equal(await P.inputValue("#nom"), "Élodie D."); });
  await test("ctrl+a puis remplacement", async () => { await m.o("computer", { tabId: id, action: "key", text: "ctrl+a" }); await m.o("computer", { tabId: id, action: "type", text: "Bob" }); assert.equal(await P.inputValue("#nom"), "Bob"); });
  await test("Entrée envoie le formulaire", async () => { const r = await m.o("computer", { tabId: id, action: "key", text: "Enter" }); assert(!r.ko, r.t); });
  await test("mot de passe refusé", async () => { const ref = await refDe("mot de passe", /password/); for (const [n, a] of [["computer", { action: "type", ref, text: "x" }], ["form_input", { ref, value: "x" }]]) { const r = await m.o(n, { tabId: id, ...a }); assert(r.ko && /mot de passe/.test(r.t), r.t); } await m.o("computer", { tabId: id, action: "left_click", ref }); const r = await m.o("computer", { tabId: id, action: "key", text: "x" }); assert(r.ko, r.t); assert.equal(await P.inputValue("#mdp"), "secret123"); });
  await test("champ bancaire refusé", async () => { const r = await m.o("form_input", { tabId: id, ref: await refDe("carte", /Carte/), value: "4242" }); assert(r.ko); assert.equal(await P.inputValue("#carte"), ""); });
  await test("liste, case, date", async () => { await m.o("form_input", { tabId: id, ref: await refDe("pays", /Pays/), value: "Belgique" }); await m.o("form_input", { tabId: id, ref: await refDe("lettre", /checkbox/), value: true }); await m.o("form_input", { tabId: id, ref: await refDe("date", /champ date/), value: "2026-12-31" }); assert.equal(await P.inputValue("#pays"), "be"); assert(await P.isChecked("#news")); assert.equal(await P.inputValue("#date"), "2026-12-31"); });
  await test("message multiligne sans envoi", async () => { const ref = await refDe("message", /zone de texte/); await m.o("computer", { tabId: id, action: "type", ref, text: "un\ndeux" }); assert.equal(await P.inputValue("#zone"), "un\ndeux"); assert.notEqual(await lis(), "message envoyé"); });
  await test("Entrée dans un message : confirmation", async () => { const r = await m.o("computer", { tabId: id, action: "key", text: "Enter" }); assert(r.ko, r.t); assert.notEqual(await lis(), "message envoyé"); });
  await test("capture et clic par coordonnées", async () => { await P.evaluate(() => { scrollTo(0, 0); dire("-"); }); const r = await m.o("computer", { tabId: id, action: "screenshot" }); assert(r.img, r.t); fs.writeFileSync(path.join(sorties, "capture.jpg"), Buffer.from(r.img, "base64")); const [, w] = /Capture (\d+)x/.exec(r.t); const q = await P.evaluate(() => { const r = document.getElementById("neutre").getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, document.documentElement.clientWidth]; }); const k = w / q[2]; const c = await m.o("computer", { tabId: id, action: "left_click", coordinate: [q[0] * k, q[1] * k] }); assert(/Afficher/.test(c.t), c.t); assert(/true/.test(await lis())); });
  await test("agrandissement", async () => { const r = await m.o("computer", { tabId: id, action: "zoom", region: [0, 0, 200, 100] }); assert(r.img, r.t); fs.writeFileSync(path.join(sorties, "zoom.jpg"), Buffer.from(r.img, "base64")); });
  await test("défilement", async () => { await m.o("computer", { tabId: id, action: "scroll", scroll_direction: "down", scroll_amount: 5 }); assert(await P.evaluate(() => scrollY) > 200); });
  await test("glisser-déposer", async () => { await P.evaluate(() => scrollTo(0, 0)); await m.o("computer", { tabId: id, action: "screenshot" }); const q = await P.evaluate(() => ["a", "b"].map((i) => { const r = document.getElementById(i).getBoundingClientRect(); return [r.x + 40, r.y + 25]; })); const r = await m.o("computer", { tabId: id, action: "left_click_drag", start_coordinate: q[0], coordinate: q[1] }); assert(!r.ko, r.t); assert.equal(await lis(), "déposé x"); });
  await test("fichier refusé puis accepté", async () => { fs.writeFileSync(path.join(sorties, "piece.txt"), "z".repeat(1200000)); const ref = await refDe("pièce jointe", /champ file/); const r = await m.o("upload_file", { tabId: id, ref, path: path.join(sorties, "piece.txt") }); assert(r.ko); b.reponses.push("Autoriser cette fois"); const s = await m.o("upload_file", { tabId: id, ref, path: path.join(sorties, "piece.txt") }); assert(!s.ko, s.t); await pause(300); assert.equal(await lis(), "piece.txt 1200000 1200000"); });
  await test("cadre d'un autre site : refus puis accord", async () => { const q = await P.evaluate(() => { const r = document.querySelector("iframe").getBoundingClientRect(); scrollTo(0, 0); return [r.x + 5 + 7 + 60, r.y + 5 + 7 + 18]; }); const r = await m.o("computer", { tabId: id, action: "left_click", coordinate: q }); assert(r.ko, r.t); b.reponses.push("Autoriser pour cette session"); const s = await m.o("computer", { tabId: id, action: "left_click", coordinate: q }); assert(/Dans le cadre/.test(s.t), s.t); assert.equal(await P.frameLocator("iframe").locator("span").innerText(), "cadre cliqué true"); });
  await test("référence et saisie dans le cadre", async () => { const ref = await refDe("champ du cadre", /Champ du cadre/); assert(/\.f\d+/.test(ref)); await m.o("computer", { tabId: id, action: "left_click", ref }); const r = await m.o("computer", { tabId: id, action: "type", text: "bonjour" }); assert(!r.ko, r.t); assert.equal(await P.frameLocator("iframe").locator("input").inputValue(), "bonjour"); });
  await test("alerte fermée et signalée", async () => { const r = await clic("alerte", /Alerte/); assert(/coucou/.test(r.t), r.t); assert.equal(await lis(), "alerte passée"); });
  await test("question posée à l'utilisateur", async () => { const r = await clic("question", /Question/); assert.equal(await lis(), "réponse false", r.t); });
  await test("JavaScript avec confirmation", async () => { const r = await m.o("javascript_tool", { tabId: id, text: "1+1" }); assert(r.ko); b.reponses.push("Autoriser cette fois"); const s = await m.o("javascript_tool", { tabId: id, text: "await Promise.resolve(document.title + ' ' + (1+1))" }); assert(/Boutique d'essai 2/.test(s.t), s.t); });
  await test("console et réseau", async () => { const r = await m.o("read_console_messages", { tabId: id, onlyErrors: true }); assert(/erreur précoce/.test(r.t), r.t); const s = await m.o("read_network_requests", { tabId: id, urlPattern: "/api/" }); assert(/GET 200/.test(s.t), s.t); });
  await test("lien vers un nouvel onglet suivi", async () => { await clic("nouvel onglet", /Nouvel onglet/); await pause(500); const r = await m.o("tabs_context"); assert(/page2/.test(r.t), r.t); });
  await test("navigation, retour, référence périmée", async () => { const vieille = await refDe("afficher", /Afficher/); await m.o("navigate", { tabId: id, url: "http://127.0.0.1:8971/page2.html" }); const p = await m.o("computer", { tabId: id, action: "left_click", ref: vieille }); assert(p.ko && /n'existe plus/.test(p.t), p.t); const r = await m.o("navigate", { tabId: id, url: "back" }); assert(/Boutique/.test(r.t), r.t); });
  await test("application lente : adresse à jour et contenu attendu", async () => {
    const L = "http://127.0.0.1:8971/lente.html"; const r = await m.o("tabs_create", { url: L }); const t = +/"tabId":(\d+)/.exec(r.t)[1];
    const n = await m.o("navigate", { tabId: t, url: "http://127.0.0.1:8971/page2.html" }); assert(/page2/.test(n.t), n.t);
    const v = await m.o("navigate", { tabId: t, url: L }); assert(/lente/.test(v.t), v.t); assert(/Contenu arrivé/.test((await m.o("get_page_text", { tabId: t })).t));
    const f = await m.o("find", { tabId: t, query: "filtre" }); assert(/bouton "" \[ref_\w+\] \(icône : filter\)/.test(f.t), f.t);
    await b.ctx.pages().find((p) => p.url() === L).evaluate(() => { document.querySelector("[role=dialog]").hidden = false; });
    const c = await m.o("computer", { tabId: t, action: "left_click", ref: /\[(ref_\w+)\]/.exec(f.t)[1] }); assert(c.ko && /Nouveautés/.test(c.t), c.t); await m.o("tabs_close", { tabId: t });
  });
  await test("fenêtre sans rôle lue en premier, corbeille et Programmer protégés", async () => {
    const L = "http://127.0.0.1:8971/lente.html", t = +/"tabId":(\d+)/.exec((await m.o("tabs_create", { url: L })).t)[1], pg = b.ctx.pages().find((p) => p.url() === L);
    await pg.evaluate(() => { document.querySelector("#voile").hidden = false; });
    const r = (await m.o("get_page_text", { tabId: t })).t; assert(/Fenêtre ouverte[^]*Le 1er janvier à 19:00[^]*--- Page ---[^]*Contenu arrivé/.test(r), r);
    for (const [q, re] of [["trash", /icône : trash/], ["programmer", /bouton "Programmer"/]]) {
      const l = (await m.o("find", { tabId: t, query: q })).t.split("\n").find((x) => re.test(x)); assert(l, q);
      const c = await m.o("computer", { tabId: t, action: "left_click", ref: /\[(ref_\w+)\]/.exec(l)[1] }); assert(c.ko, c.t);
    }
    assert.equal(await pg.locator("[data-clic]").count(), 0); await m.o("tabs_close", { tabId: t });
  });
  await test("onglet encore confié après fermeture du groupe", async () => {
    for (const x of JSON.parse((await m.o("tabs_context")).t)) await m.o("tabs_close", { tabId: x.tabId }); await pause(400);
    const r = await m.o("tabs_create", { url: U }); id = +/"tabId":(\d+)/.exec(r.t)[1]; P = b.ctx.pages().find((p) => p.url() === U); await pause(600);
    const s = await m.o("get_page_text", { tabId: id }); assert(!s.ko, s.t);
  });
  await test("adresses interdites", async () => { for (const u of ["file:///etc/passwd", "chrome://settings", "javascript:alert(1)"]) assert((await m.o("navigate", { tabId: id, url: u })).ko, u); });
  await test("une page ne peut pas commander l'extension", async () => { assert.equal(await P.evaluate(() => typeof chrome === "undefined" || !chrome.runtime?.connect), true); });
  await test("bouton d'arrêt dans la page", async () => { await m.o("find", { tabId: id, query: "nom" }); await pause(300); const v = await P.evaluate(() => [innerWidth / 2, innerHeight - 34]); const attente = m.o("computer", { tabId: id, action: "wait", duration: 8 }); await pause(500); await P.mouse.click(...v); const r = await attente; assert(r.ko && /arrêté/.test(r.t), r.t); assert((await m.o("tabs_context")).ko); });
  await test("reprise depuis le panneau", async () => { const p = await b.ctx.newPage(); await p.goto(`chrome-extension://${b.id}/panneau.html`); await p.getByRole("button", { name: "Reprendre", exact: true }).click(); await pause(300); assert(!(await m.o("tabs_context")).ko); await p.setViewportSize({ width: 380, height: 760 }); await p.screenshot({ path: path.join(sorties, "panneau.png") }); await p.close(); });
  console.log(`\n${ok} réussis, ${ko} échoués`); if (ko) console.log(b.vues.join("\n"));
  m.fin(); await b.fin(); process.exit(ko ? 1 : 0);
})();
