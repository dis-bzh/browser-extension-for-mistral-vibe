// L'interface en anglais, langue par défaut. Les autres essais jouent l'interface en français.
const { demarrer, mcp, pause, sorties } = require("./banc"), path = require("path"), assert = require("assert");
(async () => {
  const b = await demarrer("en"), m = mcp(); let code = 0;
  try {
    await m.req("initialize", { protocolVersion: "2025-06-18" }); await pause(800);
    assert.equal(await b.sw.evaluate(() => chrome.runtime.getManifest().name), "Unofficial browser extension for Mistral Vibe");
    const U = "http://127.0.0.1:8971/page.html", refus = await m.o("tabs_create", { url: U });
    assert(refus.ko && /did not allow access/.test(refus.t), refus.t); assert.match(b.vues[0], /Vibe wants to read/);
    b.reponses.push("Allow for this session"); const r = await m.o("tabs_create", { url: U }); assert(!r.ko, r.t);
    const tabId = +/"tabId":(\d+)/.exec(r.t)[1], ref = /\[(ref_\w+)\]/.exec((await m.o("find", { tabId, query: "acheter" })).t)[1];
    const c = await m.o("computer", { tabId, action: "left_click", ref }); assert(c.ko && /did not accept/.test(c.t), c.t); assert.match(b.vues.at(-1), /Vibe wants to click "Acheter maintenant"/);
    const p = await b.ctx.newPage(); await p.setViewportSize({ width: 380, height: 760 }); await p.goto(`chrome-extension://${b.id}/panneau.html`); await p.getByText("Shared tabs (1)").waitFor({ timeout: 5000 });
    const texte = await p.locator("body").innerText(); assert(!/[éèàêùç«]|Onglet|Vibe est/.test(texte), texte); await p.screenshot({ path: path.join(sorties, "panneau-anglais.png") });
    console.log("ok   interface en anglais");
  } catch (e) { code = 1; console.log("ÉCHEC", e.message, b.vues); }
  m.fin(); await b.fin(); process.exit(code);
})();
