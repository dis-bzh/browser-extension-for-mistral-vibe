// Joue Vibe Desktop : vrai vibe-app-server, sans ligne de commande installée. Seuls le modèle et l'interface sont simulés.
const os = require("os"), fs = require("fs"), path = require("path"), http = require("http"), assert = require("assert"), { spawn } = require("child_process");
const serveurVibe = process.env.VIBE_APP_SERVER; delete process.env.VIBE_EXE; process.env.PATH = [path.dirname(process.execPath), ...(process.platform === "win32" ? [path.join(process.env.SystemRoot, "System32")] : ["/usr/bin", "/bin"])].join(path.delimiter);
const { demarrer, sorties } = require("./banc");
let vus = [], outil = 0;
http.createServer((q, r) => { let b = ""; q.on("data", (d) => b += d).on("end", () => {
  if (!q.url.includes("chat/completions")) { r.statusCode = 404; return r.end("{}"); }
  const j = JSON.parse(b), der = j.messages.at(-1); let code = null;
  if (der.role === "tool") vus.push(JSON.stringify(der.content));
  if (der.role === "user" && j.tools) code = `return await tools.mcp_navigateur.tabs_create({url:"http://127.0.0.1:8971/page.html"})`;
  else if (der.role === "tool" && ++outil % 2 === 1) code = `return await tools.mcp_navigateur.get_page_text({tabId:${(/tabId\D*(\d+)/.exec(vus.at(-1)) || [])[1]}})`;
  const m = code ? { role: "assistant", content: "", tool_calls: [{ index: 0, id: "appel" + String(vus.length).padStart(4, "0"), type: "function", function: { name: "run_typescript", arguments: JSON.stringify({ code: `async function main(){ ${code} }` }) } }] } : { role: "assistant", content: "Fini" };
  const B = { id: "x", created: 1, model: "stub", object: "chat.completion.chunk" }; r.setHeader("content-type", "text/event-stream");
  r.write("data: " + JSON.stringify({ ...B, choices: [{ index: 0, delta: m, finish_reason: null }] }) + "\n\n");
  r.end("data: " + JSON.stringify({ ...B, choices: [{ index: 0, delta: {}, finish_reason: m.tool_calls ? "tool_calls" : "stop" }], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } }) + "\n\ndata: [DONE]\n\n");
}); }).listen(8099);
(async () => {
  const c = path.join(process.env.VIBE_HOME, "config.toml");
  fs.writeFileSync(c, `active_model = "stub"\nenable_telemetry = false\n[[providers]]\nname = "stub"\napi_base = "http://127.0.0.1:8099/v1"\napi_key_env_var = ""\n[[models]]\nname = "stub"\nprovider = "stub"\nalias = "stub"\n` + fs.readFileSync(c, "utf8"));
  const b = await demarrer(); let code = 0;
  const projet = fs.mkdtempSync(path.join(os.tmpdir(), "projet-"));
  const v = spawn(serveurVibe, ["--multiplex", "--disable-external-monitoring"], { cwd: projet, stdio: ["pipe", "pipe", "pipe"] }); let err = "", n = 0, accords = []; const att = new Map(), finis = new Set();
  v.stderr.on("data", (d) => err = (err + d).slice(-3000));
  const env = (canal, m) => v.stdin.write(JSON.stringify({ channelId: canal, message: { jsonrpc: "2.0", ...m } }) + "\n");
  const req = (canal, method, params) => new Promise((ok, ko) => { const id = ++n; att.set(id, { ok, ko }); env(canal, { id, method, params }); });
  require("../pont/commun").lignes(v.stdout, ({ channelId: k, message: m }) => {
    if (!m) return;
    if (m.id !== undefined && !m.method) { const p = att.get(m.id); return m.error ? p.ko(new Error(JSON.stringify(m.error))) : p.ok(m.result); }
    if (m.method === "callback/call") {
      const cb = m.params.callback; env(k, { id: m.id, result: { callbackId: cb.callbackId, accepted: true } });
      if (cb.detail?.kind === "approval") { accords.push(k); req(k, "callback/result", { sessionId: cb.sessionId, result: { callbackId: cb.callbackId, output: { type: "approval", decision: { type: "approve_for_session" } } } }); }
    }
    if (/turn\/(completed|ended|finished)/.test(m.method || "")) finis.add(k);
  });
  const attendre = async (f, quoi) => { for (let i = 0; i < 400; i++) { if (f()) return; await new Promise((r) => setTimeout(r, 100)); } throw new Error("délai dépassé : " + quoi); };
  try {
    const p = await b.ctx.newPage(); await p.setViewportSize({ width: 390, height: 780 }); await p.goto(`chrome-extension://${b.id}/panneau.html`);
    await p.getByText("Prêt. Écris ta demande dans Vibe Desktop.").waitFor({ timeout: 8000 }); assert(await p.locator("#envoi").isHidden()); await p.screenshot({ path: path.join(sorties, "panneau-bureau.png") });
    const session = async (canal) => {
      await req(canal, "initialize", { clientInfo: { name: "vibe_desktop", title: "Vibe Desktop", version: "0" }, account: { organizationId: "o", workspaceId: "w", userId: "u" }, capabilities: { callbackKinds: ["approval", "user_input"], clientTools: [], sessionSpawn: true, childSessionEvents: true } });
      env(canal, { method: "initialized", params: {} });
      const r = await req(canal, "session/start", { agentConfig: { cwd: projet, workspaceRoots: [projet], trustWorkspace: true }, historyLimit: 50 });
      const id = r.state?.session?.id; assert(id, "session : " + JSON.stringify(r).slice(0, 400)); return id;
    };
    const tour = async (canal, sessionId, avant) => { await req(canal, "turn/start", { sessionId, message: [{ type: "text", text: "Lis la page avec le navigateur" }] }); await attendre(() => vus.length >= avant + 2, "outils"); };
    const s1 = await session("2");
    const t1 = tour("2", s1, 0); await p.getByRole("button", { name: "Autoriser pour cette session" }).click({ timeout: 30000 }); await t1;
    assert.match(vus[1], /contenu_de_page/); console.log("ok   Desktop simulé : session locale, onglet ouvert, page lue, accord demandé dans le navigateur");
    const s2 = await session("3"); await tour("3", s2, 2); assert.match(vus[3], /contenu_de_page/); console.log("ok   deuxième session en parallèle");
  } catch (e) { code = 1; console.log("ÉCHEC", e.message, "\nvus", vus.map((x) => x.slice(0, 500)), "\naccords", accords, "\nvues", b.vues, err); }
  v.kill(); await b.fin(); fs.rmSync(projet, { recursive: true, force: true }); process.exit(code);
})();
