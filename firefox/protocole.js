// Firefox n'offre pas de débogueur aux extensions. Ce fichier rend les mêmes services que extension/protocole.js,
// avec les mêmes noms de commandes, en simulant souris et clavier dans la page (firefox/gestes.js).
// Conséquence : les sites peuvent voir que ces gestes sont simulés (isTrusted vaut false).
import { etat, gel } from "./onglets.js";
import { page, cadreSous, cadreActif } from "./outils.js";
import { L } from "./langue.js";

export function brancher() {}
export async function detacher() {}
export async function lireConsole() { throw new Error(L("Firefox does not give access to the console of the page.", "Firefox ne donne pas accès à la console de la page.")); }

const appuis = new Map(); // onglet -> cadre où le bouton de la souris est enfoncé
async function souris(id, p) {
  const v = await cadreSous(id, p.x, p.y);
  if (p.type === "mousePressed") appuis.set(id, v.cadre);
  const tenu = appuis.get(id);
  if (p.type === "mouseReleased") appuis.delete(id);
  if (tenu !== undefined && tenu !== v.cadre) return {}; // un glissement ne passe pas d'un cadre à l'autre
  const r = await page(id, v.cadre, { action: "geste", ...p, x: v.x, y: v.y });
  // Firefox bloque les nouveaux onglets ouverts par un clic simulé : on ouvre le lien nous-mêmes.
  if (r?.ouvrir) await chrome.tabs.create({ url: r.ouvrir, openerTabId: chrome.windows ? id : undefined, active: true }).then((t) => suivreLien(id, t.id));
  return {};
}
async function suivreLien(id, nouveau) { const { ajouter } = await import("./onglets.js"); if (etat(id)) await ajouter(nouveau); }
async function capturer(id, { quality, clip: c }) {
  if (!chrome.windows) { const t = await chrome.tabs.get(id); if (!t.active) { await chrome.tabs.update(id, { active: true }); await new Promise((r) => setTimeout(r, 400)); } }
  const { dpr } = await page(id, 0, { action: "vue" });
  const url = await chrome.tabs.captureTab(id, { format: "jpeg", quality, scale: c.scale * dpr, rect: { x: c.x, y: c.y, width: c.width, height: c.height } });
  return { data: url.slice(url.indexOf(",") + 1) };
}
async function evaluer(id, code) {
  const [r] = await chrome.scripting.executeScript({ target: { tabId: id }, world: "MAIN", args: [code], func: async (code) => {
    const essayer = (c) => { try { return { v: (0, eval)(c) }; } catch (e) { if (e instanceof SyntaxError) return null; throw e; } };
    try {
      const r = essayer(code) || essayer(`(async()=>(${code}\n))()`) || { v: (0, eval)(`(async()=>{${code}\n})()`) };
      const v = await r.v;
      return { valeur: v === undefined ? "undefined" : typeof v === "string" ? v : JSON.stringify(v, null, 1) ?? String(v) };
    } catch (e) { return { erreur: `${e.name}: ${e.message}` }; }
  } });
  const x = r?.result ?? { erreur: r?.error?.message || "no result" };
  if (x.erreur && /EvalError|Content Security Policy|call to eval/i.test(x.erreur)) x.erreur = L("This site forbids running added code. Use the other tools.", "Ce site interdit d'exécuter du code ajouté. Utilise les autres outils.");
  return x.erreur ? { exceptionDetails: { text: x.erreur } } : { result: { value: x.valeur } };
}
const COMMANDES = {
  "Input.dispatchMouseEvent": souris,
  "Input.dispatchKeyEvent": async (id, p) => {
    const r = await page(id, await cadreActif(id), { action: "frappe", ...p });
    if (r?.raccourci) throw new Error(L("The page received these keys and did nothing with them, and Firefox does not let an extension use its own shortcuts.", "La page a reçu ces touches sans rien en faire, et Firefox ne laisse pas une extension utiliser ses propres raccourcis."));
    return {};
  },
  "Input.insertText": async (id, p) => { await page(id, await cadreActif(id), { action: "inserer", texte: p.text }); return {}; },
  "Page.captureScreenshot": capturer,
  "Runtime.evaluate": (id, p) => evaluer(id, p.expression),
};
export async function cdp(id, methode, params = {}, delai = 60000) {
  if (gel.arrete) throw new Error(L("The user stopped Vibe.", "L'utilisateur a arrêté Vibe."));
  etat(id);
  let m;
  try { return await Promise.race([COMMANDES[methode](id, params), new Promise((_, ko) => { m = setTimeout(() => ko(new Error(L("The page is not responding. It may be showing a message that the user must close.", "La page ne répond pas. Elle affiche peut-être un message que l'utilisateur doit fermer."))), delai); })]); }
  finally { clearTimeout(m); }
}
