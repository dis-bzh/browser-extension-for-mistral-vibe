// Agir dans un onglet avec le débogueur de Chromium. La version Firefox est dans firefox/protocole.js.
import { demander } from "./autorisations.js";
import { etat, etats, gel, hoteDe } from "./onglets.js";
import { L } from "./langue.js";

let surArret = () => {};
export function brancher(a) { surArret = a; }

// ---------- Protocole de débogage : vrais clics, vraies frappes, captures ----------
export function attacher(id) {
  const e = etat(id);
  return e.attache ||= (async () => {
    try {
      await chrome.debugger.attach({ tabId: id }, "1.3").catch((x) => { if (!/already attached/i.test(x.message) || !/this extension|same/i.test(x.message)) throw x; });
      await brut(id, "Page.enable");
      await brut(id, "Emulation.setFocusEmulationEnabled", { enabled: true }).catch(() => {});
    } catch (x) { e.attache = null; throw new Error(L(`This tab cannot be controlled: ${x.message}. Its developer tools may be open, or the page is protected.`, `Impossible de piloter cet onglet : ${x.message}. Les outils de développement y sont peut-être ouverts, ou la page est protégée.`)); }
  })();
}
const brut = (id, m, p) => chrome.debugger.sendCommand({ tabId: id }, m, p);
export async function cdp(id, methode, params = {}, delai = 15000) {
  if (gel.arrete) throw new Error(L("The user stopped Vibe.", "L'utilisateur a arrêté Vibe."));
  await attacher(id);
  const e = etat(id);
  let m;
  try {
    // Le délai est suspendu tant qu'une boîte de dialogue attend l'utilisateur.
    return await Promise.race([brut(id, methode, params), new Promise((_, ko) => { let reste = delai; m = setInterval(() => { if (!e.dialogueOuvert && (reste -= 500) <= 0) ko(new Error(L("The page is not responding.", "La page ne répond pas."))); }, 500); })]);
  } finally { clearInterval(m); }
}
export async function detacher(id) {
  const e = etats.get(id);
  if (e && e.attache) { e.attache = null; e.console = false; await chrome.debugger.detach({ tabId: id }).catch(() => {}); }
}
export async function lireConsole(id) {
  const e = etat(id);
  // Activé à la demande : le navigateur renvoie alors aussi les messages déjà émis.
  if (!e.console) { e.console = true; await cdp(id, "Runtime.enable"); await cdp(id, "Log.enable"); await new Promise((r) => setTimeout(r, 200)); }
  return e.journal;
}

chrome.debugger.onEvent.addListener((src, methode, p) => {
  const e = etats.get(src.tabId);
  if (!e) return;
  const noter = (niveau, texte) => { e.journal.push({ niveau, texte: String(texte).slice(0, 2000) }); if (e.journal.length > 500) e.journal.shift(); };
  if (methode === "Runtime.consoleAPICalled") noter(p.type, p.args.map((a) => a.value !== undefined ? (typeof a.value === "string" ? a.value : JSON.stringify(a.value)) : a.description || a.type).join(" "));
  else if (methode === "Runtime.exceptionThrown") noter("exception", p.exceptionDetails.exception?.description || p.exceptionDetails.text);
  else if (methode === "Log.entryAdded") noter(p.entry.level, `${p.entry.text} ${p.entry.url || ""}`);
  else if (methode === "Page.javascriptDialogOpening") dialogue(src.tabId, e, p);
});
// Une boîte de dialogue bloque la page : alert est fermée, le reste revient à l'utilisateur.
async function dialogue(id, e, p) {
  let accept = true;
  e.dialogueOuvert = true;
  if (p.type !== "alert") accept = await demander({ genre: "action", hote: hoteDe(p.url) || p.url, texte: p.type === "beforeunload" ? L("agree to leave the page", "accepter de quitter la page") : L(`answer OK to: "${p.message.slice(0, 300)}"`, `répondre OK à : « ${p.message.slice(0, 300)} »`) }) === "oui";
  e.dialogues.push(`${p.type} "${p.message.slice(0, 300)}": ${accept ? "OK" : "cancelled"}`);
  await brut(id, "Page.handleJavaScriptDialog", { accept, promptText: p.defaultPrompt }).catch(() => {});
  e.dialogueOuvert = false;
}
chrome.debugger.onDetach.addListener((src, raison) => {
  const e = etats.get(src.tabId);
  if (!e) return;
  e.attache = null; e.console = false;
  if (raison === "canceled_by_user") surArret();
});
