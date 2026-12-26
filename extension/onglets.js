// Les onglets confiés à Vibe vivent dans un groupe à part. Vibe ne voit que ceux-là.
import { detacher } from "./protocole.js";
import { L } from "./langue.js";

export const gel = { arrete: false };
export const etats = new Map();   // id -> { attache, console, journal, reseau, hote, echelle, dialogues }
let groupe = null;
const regroupes = new Set(); // onglets que l'extension range elle-même
let prevenir = () => {};
export function brancher(p) { prevenir = p; }

const garder = () => chrome.storage.session.set({ onglets: [...etats.keys()], groupe });
export const pret = (async () => {
  const s = await chrome.storage.session.get(["onglets", "groupe"]);
  groupe = s.groupe ?? null;
  for (const id of s.onglets || []) if (await chrome.tabs.get(id).catch(() => null)) suivre(id);
})();

export const hoteDe = (url) => { try { const u = new URL(url); return /^https?:$/.test(u.protocol) ? u.host : null; } catch { return null; } };
export function suivre(id) { if (!etats.has(id)) etats.set(id, { attache: null, console: false, journal: [], reseau: [], hote: null, echelle: 1, dialogues: [] }); }
export function etat(id) {
  const e = etats.get(id);
  if (!e) throw new Error(L(`Tab ${id} is not shared with Vibe: it was closed, or the user took it back. Call tabs_context to see the available tabs.`, `L'onglet ${id} n'est pas confié à Vibe : il a été fermé, ou l'utilisateur l'a repris. Appelle tabs_context pour voir les onglets disponibles.`));
  return e;
}
export async function ajouter(id) {
  suivre(id); if (!chrome.tabs.group) { await garder(); prevenir(); return; }
  regroupes.add(id);
  try {
    const t = await chrome.tabs.get(id), opts = { tabIds: [id] };
    const g = groupe !== null && await chrome.tabGroups.get(groupe).catch(() => null);
    if (g && g.windowId === t.windowId) opts.groupId = groupe; else opts.createProperties = { windowId: t.windowId };
    const nouveau = await chrome.tabs.group(opts);
    if (nouveau !== groupe) { groupe = nouveau; await chrome.tabGroups.update(groupe, { title: "Vibe", color: "green" }); }
  } catch (e) { console.warn("groupe d'onglets indisponible", e); }
  finally { regroupes.delete(id); }
  await garder(); prevenir();
}
export async function retirer(id) {
  await detacher(id);
  etats.delete(id);
  await chrome.tabs.ungroup?.(id)?.catch(() => {}); // pas de groupes d'onglets sur Android
  await garder(); prevenir();
}
export async function creer(url) {
  // L'onglet est suivi avant tout chargement pour ne rater aucune requête.
  const f = await chrome.windows?.getLastFocused({ windowTypes: ["normal"] }).catch(() => null);
  const t = !chrome.windows ? await chrome.tabs.create({ url: "about:blank", active: true }) : f ? await chrome.tabs.create({ url: "about:blank", active: true, windowId: f.id }) : (await chrome.windows.create({ url: "about:blank" })).tabs[0];
  await ajouter(t.id);
  if (url) await charger(t.id, () => chrome.tabs.update(t.id, { url }), url);
  return chrome.tabs.get(t.id);
}

// Lance une navigation et attend la fin du chargement. Une page lente rend la main au bout du délai.
export function charger(id, action, cible = null, delai = 20000) {
  return new Promise((ok, ko) => {
    // L'ancienne page peut encore émettre des événements : seule une page validée après la demande compte.
    // Sans nouvelle page (retour ou ancre dans une application web), le changement d'adresse suffit.
    const W = chrome.webNavigation, internes = [W.onHistoryStateUpdated, W.onReferenceFragmentUpdated];
    let commis = false, depart = false;
    const fini = (e) => { clearTimeout(m); W.onBeforeNavigate.removeListener(a); W.onCommitted.removeListener(c); W.onCompleted.removeListener(f); internes.forEach((x) => x.removeListener(i)); W.onErrorOccurred.removeListener(g); e ? ko(e) : ok(); };
    const mien = (d) => d.tabId === id && d.frameId === 0;
    const a = (d) => { if (mien(d)) depart = true; };
    const c = (d) => { if (mien(d)) commis = true; };
    const f = (d) => { if (mien(d) && commis) fini(); };
    const i = (d) => { if (mien(d) && !depart && (cible ? d.url === cible : d.transitionQualifiers.includes("forward_back"))) fini(); };
    const g = (d) => { if (d.tabId === id && d.frameId === 0 && !/^(net::ERR_ABORTED|Error code 2152398850)$/.test(d.error)) fini(new Error(L(`The page could not load (${d.error}).`, `La page n'a pas pu se charger (${d.error}).`))); };
    const m = setTimeout(() => fini(), delai);
    W.onBeforeNavigate.addListener(a); W.onCommitted.addListener(c); W.onCompleted.addListener(f); internes.forEach((x) => x.addListener(i)); W.onErrorOccurred.addListener(g);
    Promise.resolve().then(action).catch(fini);
  });
}
export async function stabiliser(id) {
  await new Promise((r) => setTimeout(r, 250));
  for (let i = 0; i < 50; i++) {
    const t = await chrome.tabs.get(id).catch(() => null);
    if (!t || t.status !== "loading") return;
    await new Promise((r) => setTimeout(r, 200));
  }
}

chrome.tabs.onRemoved.addListener((id) => { if (etats.delete(id)) { garder(); prevenir(); } });
chrome.tabs.onUpdated.addListener((id, info) => {
  // Glisser un onglet dans le groupe le confie à Vibe ; l'en sortir le reprend.
  // Un nouveau groupe s'annonce avant que son numéro soit connu ici : on ignore nos propres rangements.
  if (info.groupId !== undefined && groupe !== null && !regroupes.has(id)) {
    if (info.groupId === groupe) { suivre(id); garder(); }
    else if (etats.has(id)) { detacher(id); etats.delete(id); garder(); }
  }
  if (info.groupId !== undefined || info.title || info.status === "complete") prevenir();
});
chrome.webNavigation.onCreatedNavigationTarget.addListener((d) => { if (etats.has(d.sourceTabId)) ajouter(d.tabId); });
chrome.webNavigation.onCommitted.addListener((d) => {
  const e = etats.get(d.tabId);
  if (!e || d.frameId !== 0) return;
  const h = hoteDe(d.url);
  if (h !== e.hote) { e.reseau = e.reseau.filter((r) => r.url === d.url); e.journal = []; }
  e.hote = h;
});
const noter = (d, etatR) => { const e = etats.get(d.tabId); if (!e) return; e.reseau.push({ url: d.url, methode: d.method, type: d.type, etat: etatR }); if (e.reseau.length > 500) e.reseau.shift(); };
chrome.webRequest.onCompleted.addListener((d) => noter(d, d.statusCode), { urls: ["<all_urls>"] });
chrome.webRequest.onErrorOccurred.addListener((d) => noter(d, d.error), { urls: ["<all_urls>"] });
