// Discussion directe avec l'API de Mistral, sans Vibe ni programme sur l'ordinateur. C'est ce qui permet de marcher sur Android.
import { OUTILS, CONSIGNES } from "./outils-liste.js";
import { L } from "./langue.js";

const API = "https://api.mistral.ai/v1";
const DEFAUT = "mistral-large-4-0"; // le modèle par défaut de Vibe 3.2.9
const TOURS = 60;
const MOBILE = !chrome.windows;
const ABSENTS = ["upload_file", "read_console_messages", ...(MOBILE ? ["resize_window"] : [])];
const tools = OUTILS.filter((o) => !ABSENTS.includes(o.name)).map((o) => ({ type: "function", function: { name: o.name, description: o.description, parameters: o.inputSchema } }));
const SYSTEME = `${CONSIGNES}\nYou run inside the user's Firefox browser${MOBILE ? " on an Android phone: only the tab on screen is visible to them, and pages use their mobile layout" : ""}. Clicks and keys are simulated: if a page ignores one, try another way once, then tell the user. When the task is done, say so briefly.`;

let cle = "", modele = DEFAUT, modeles = [DEFAUT], messages = [], coupure = null;
export const pret = Promise.all([
  chrome.storage.local.get(["cle", "modele", "modeles"]).then((s) => { cle = s.cle || ""; modele = s.modele || DEFAUT; modeles = s.modeles || [DEFAUT]; }),
  chrome.storage.session.get("messages").then((s) => { messages = s.messages || []; }),
]);
export const etat = () => ({ cle: !!cle, modele, modeles, mobile: MOBILE }); // la clé elle-même ne sort pas d'ici

const pause = (ms, signal) => new Promise((ok, ko) => { const m = setTimeout(ok, ms); signal?.addEventListener("abort", () => { clearTimeout(m); ko(signal.reason); }, { once: true }); });
async function appeler(chemin, corps, signal, k = cle) {
  for (let essai = 0; ; essai++) {
    let r;
    try { r = await fetch(API + chemin, { method: corps ? "POST" : "GET", headers: { authorization: `Bearer ${k}`, ...(corps && { "content-type": "application/json" }) }, body: corps && JSON.stringify(corps), signal: AbortSignal.any([AbortSignal.timeout(180000), ...(signal ? [signal] : [])]), credentials: "omit" }); }
    catch (e) { if (signal?.aborted) throw e; if (essai < 2 && e.name !== "TimeoutError") { await pause(2000, signal); continue; } throw new Error(L("Mistral cannot be reached. Check the connection, and the access to websites in Settings.", "Mistral est injoignable. Vérifie la connexion, et l'accès aux sites dans les réglages.")); }
    if (r.ok) return r.json();
    // L'offre gratuite limite le nombre de requêtes par seconde : on patiente.
    if ((r.status === 429 || r.status >= 500) && essai < 4) { await pause(Math.min(30, +r.headers.get("retry-after") || 2 ** (essai + 1)) * 1000, signal); continue; }
    const t = await r.text().catch(() => ""); let d = t; try { const j = JSON.parse(t); d = j.message?.detail?.[0]?.msg || (typeof j.message === "string" && j.message) || j.detail?.[0]?.msg || j.detail || t; } catch {}
    if (r.status === 401) throw new Error(L("Mistral refused the key. Check it in Settings.", "Mistral a refusé la clé. Vérifie-la dans les réglages."));
    if (r.status === 429) throw new Error(L("Your Mistral plan's limit is reached. Try again later.", "La limite de ton offre Mistral est atteinte. Réessaie plus tard."));
    throw new Error(`Mistral (${r.status}): ${String(typeof d === "string" ? d : JSON.stringify(d)).slice(0, 300)}`);
  }
}
export async function enregistrerCle(k) {
  if (!k) { cle = ""; return chrome.storage.local.remove(["cle", "modeles"]); }
  const l = (await appeler("/models", null, null, k)).data || [];
  const bons = [...new Set(l.filter((m) => m.capabilities?.function_calling && m.capabilities?.vision).map((m) => m.id))].sort();
  cle = k; modeles = bons.length ? bons : [DEFAUT];
  if (!modeles.includes(modele)) modele = modeles.find((m) => /^mistral-large/.test(m)) || modeles.find((m) => /^mistral-medium/.test(m)) || modeles[0];
  await chrome.storage.local.set({ cle, modele, modeles });
}
export async function choisirModele(m) { if (modeles.includes(m)) { modele = m; await chrome.storage.local.set({ modele }); } }
export function oublier() { arreter(); messages = []; chrome.storage.session.remove("messages"); }
export function arreter() { coupure?.abort(new Error("stop")); }

// Les anciennes captures et les longues lectures ne sont pas renvoyées à chaque tour.
function alleger(l) {
  let images = 0, lectures = 0;
  return l.toReversed().map((m) => {
    if (m.role !== "tool") return m;
    if (Array.isArray(m.content)) return ++images <= 2 ? m : { ...m, content: "[old screenshot removed]" };
    return ++lectures <= 6 || m.content.length < 1500 ? m : { ...m, content: m.content.slice(0, 1200) + "\n… [old result shortened; read the page again if needed]" };
  }).reverse();
}
const sansImages = () => messages.map((m) => Array.isArray(m.content) && m.role === "tool" ? { ...m, content: "[old screenshot removed]" } : m);
const texteDe = (c) => typeof c === "string" ? c : (c || []).filter((x) => x.type === "text").map((x) => x.text).join("");

export async function discuter(texte, { executer, dire }) {
  await pret;
  // Une discussion coupée au milieu laisse des appels sans réponse, que l'API refuse.
  const der = messages.at(-1);
  if (der?.role === "assistant" && der.tool_calls) for (const t of der.tool_calls) messages.push(reponse(t, "Interrupted."));
  if (messages.length && messages.at(-1).role !== "assistant") messages.push({ role: "assistant", content: "(interrupted)" });
  messages.push({ role: "user", content: texte });
  const moi = coupure = new AbortController(), { signal } = moi;
  // Firefox endort l'extension après 30 secondes sans événement : une alarme la tient éveillée.
  chrome.alarms.create("veille", { periodInMinutes: 0.25 });
  try {
    for (let i = 0; i < TOURS; i++) {
      const r = await appeler("/chat/completions", { model: modele, messages: [{ role: "system", content: SYSTEME }, ...alleger(messages)], tools, tool_choice: "auto" }, signal);
      const m = r.choices?.[0]?.message; if (!m) throw new Error(L("Mistral gave no answer.", "Mistral n'a rien répondu."));
      const appels = m.tool_calls?.length ? m.tool_calls : null;
      messages.push({ role: "assistant", content: m.content ?? "", ...(appels && { tool_calls: appels }) });
      const t = texteDe(m.content).trim(); if (t) dire(t);
      if (!appels) { if (!t) throw new Error(L("Mistral gave no answer.", "Mistral n'a rien répondu.")); return; }
      const debut = messages.length;
      for (const a of appels) messages.push(reponse(a, "Interrupted."));
      for (const [j, a] of appels.entries()) {
        let c;
        try {
          if (!tools.some((o) => o.function.name === a.function.name)) throw new Error(`Unknown tool: ${a.function.name}`);
          const args = typeof a.function.arguments === "string" ? JSON.parse(a.function.arguments || "{}") : a.function.arguments || {};
          const x = await executer(a.function.name, args);
          c = x?.image ? [{ type: "text", text: x.texte }, { type: "image_url", image_url: `data:image/jpeg;base64,${x.image}` }] : String(x ?? "Done.");
        } catch (e) { c = `Error: ${e.message}`; }
        if (signal.aborted) throw signal.reason;
        messages[debut + j] = reponse(a, c);
      }
      chrome.storage.session.set({ messages: sansImages() });
    }
    throw new Error(L(`Stopped after ${TOURS} steps. Write “continue” to go on.`, `Arrêt après ${TOURS} étapes. Écris « continue » pour poursuivre.`));
  } finally {
    if (coupure === moi) { coupure = null; chrome.alarms.clear("veille"); chrome.storage.session.set({ messages: sansImages() }); }
  }
}
const reponse = (appel, content) => ({ role: "tool", tool_call_id: appel.id, name: appel.function.name, content });
