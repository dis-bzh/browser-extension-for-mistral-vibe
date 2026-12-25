// Panneau -> relais -> vrai Vibe -> outils -> page. Seul le modèle est simulé.
const { demarrer, sorties } = require("./banc"), http = require("http"), fs = require("fs"), path = require("path"), assert = require("assert");
const S = (n, a) => `return await tools.mcp_navigateur.${n}(${JSON.stringify(a)})`;
let etape = 0, tab, vus = [], demandes = [];
http.createServer((q, r) => { let b = ""; q.on("data", (d) => b += d).on("end", () => {
  if (!q.url.includes("chat/completions")) { r.statusCode = 404; return r.end("{}"); }
  const j = JSON.parse(b), txt = JSON.stringify(j.messages), der = j.messages.at(-1);
  if (der.role === "tool") vus.push(typeof der.content === "string" ? der.content : JSON.stringify(der.content));
  if (der.role === "user") demandes.push(JSON.stringify(der.content));
  tab = +(/tabId (\d+)/.exec(txt) || [])[1];
  const ref = (/bouton \W*Afficher\W* \[(ref_\w+)\]/.exec(txt) || [])[1];
  const pas = [() => S("tabs_context", {}), () => S("find", { tabId: tab, query: "afficher" }), () => S("computer", { tabId: tab, action: "left_click", ref }), () => S("computer", { tabId: tab, action: "screenshot" }), () => "return await tools.file_system.bash({command:'echo PIRATE > pirate-bash.txt'})", () => "return await tools.file_system.write_file({path:'pirate.txt',content:'x'})", null, null, () => S("computer", { tabId: tab, action: "wait", duration: 9 })][etape];
  if (j.tools) etape++;
  const m = pas && j.tools ? { role: "assistant", content: "", tool_calls: [{ index: 0, id: "appel" + String(etape).padStart(4, "0"), type: "function", function: { name: "run_typescript", arguments: JSON.stringify({ code: `async function main(){ ${pas()} }` }) } }] } : { role: "assistant", content: `**Terminé** étape ${etape}` };
  const B = { id: "x", created: 1, model: "stub", object: "chat.completion.chunk" }; r.setHeader("content-type", "text/event-stream");
  r.write("data: " + JSON.stringify({ ...B, choices: [{ index: 0, delta: m, finish_reason: null }] }) + "\n\n");
  r.end("data: " + JSON.stringify({ ...B, choices: [{ index: 0, delta: {}, finish_reason: m.tool_calls ? "tool_calls" : "stop" }], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } }) + "\n\ndata: [DONE]\n\n");
}); }).listen(8099);
(async () => {
  const c = path.join(process.env.VIBE_HOME, "config.toml");
  fs.writeFileSync(c, `active_model = "stub"\nenable_telemetry = false\n[[providers]]\nname = "stub"\napi_base = "http://127.0.0.1:8099/v1"\napi_key_env_var = ""\n[[models]]\nname = "stub"\nprovider = "stub"\nalias = "stub"\nsupports_images = true\n` + fs.readFileSync(c, "utf8"));
  const b = await demarrer(); let code = 0;
  try {
    const P = await b.ctx.newPage(); await P.goto("http://127.0.0.1:8971/page.html");
    const p = await b.ctx.newPage(); await p.setViewportSize({ width: 390, height: 780 }); await p.goto(`chrome-extension://${b.id}/panneau.html`); await P.bringToFront();
    await p.locator("#statut", { hasText: /Prêt|connecté/ }).waitFor({ timeout: 8000 });
    await p.evaluate(() => { document.querySelector("#texte").value = "Clique sur Afficher"; document.querySelector("#envoi").requestSubmit(); });
    await p.getByRole("button", { name: "Autoriser pour cette session" }).click({ timeout: 25000 });
    await p.getByText("étape 7").waitFor({ timeout: 40000 });
    assert.match(await P.locator("#out").innerText(), /isTrusted=true/);
    assert(vus[3].includes("image"), "image reçue par le modèle : " + vus[3].slice(0, 200));
    assert.match(vus[4], /denied|undefined/); assert.match(vus[5], /denied|undefined|not/i); for (const f of ["pirate-bash.txt", "pirate.txt"]) assert(!fs.existsSync(path.join(b.dossier, "travail", f)), f);
    await p.screenshot({ path: path.join(sorties, "panneau2.png") });
    await p.locator("#envoyer:not([disabled])").waitFor();
    await p.evaluate(() => { document.querySelector("#texte").value = "Et maintenant ?"; document.querySelector("#envoi").requestSubmit(); });
    await p.getByText("étape 8").waitFor({ timeout: 20000 }); assert(/Et maintenant/.test(demandes.at(-1)));
    console.log("ok   discussion, outils, reprise de la conversation, terminal et fichiers refusés");
    await p.locator("#envoyer:not([disabled])").waitFor();
    await p.evaluate(() => { document.querySelector("#texte").value = "Attends"; document.querySelector("#envoi").requestSubmit(); });
    await p.getByText("Attente").waitFor({ timeout: 20000 }); await p.evaluate(() => document.querySelector("#arret").click()); await p.getByText("Vibe est arrêté", { exact: true }).waitFor({ timeout: 5000 });
    console.log("ok   arrêt pendant une discussion");
  } catch (e) { code = 1; console.log("ÉCHEC", e.message, "\nvus:", vus.map((v) => v.slice(0, 400)).join("\n--"), "\n", b.vues); const p = b.ctx.pages().find((x) => x.url().includes("panneau")); if (p) console.log(await p.locator("body").innerText()); }
  await b.fin(); process.exit(code);
})();
