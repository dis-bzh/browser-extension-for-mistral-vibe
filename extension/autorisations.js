// Qui a le droit de faire quoi. Toutes les demandes à l'utilisateur passent par ici.
// Niveaux d'un site : "autorise" (lire et agir), "libre" (sans confirmation des boutons sensibles), "bloque".

import { L } from "./langue.js";

let sites = {};               // choix durables
let session = new Set();      // sites acceptés jusqu'à la fermeture du navigateur
const demandes = new Map();
let suivant = 1;
let prevenir = () => {}, panneauVisible = async () => false;

export function brancher(p, v) { prevenir = p; panneauVisible = v; }
export const pret = (async () => {
  sites = (await chrome.storage.local.get("sites")).sites || {};
  session = new Set((await chrome.storage.session.get("session")).session || []);
})();
const garder = () => Promise.all([chrome.storage.local.set({ sites }), chrome.storage.session.set({ session: [...session] })]);

export const listeSites = () => ({ ...Object.fromEntries([...session].map((h) => [h, "session"])), ...sites });
export const niveau = (hote) => sites[hote] || (session.has(hote) ? "autorise" : null);
export const permis = (hote) => ["autorise", "libre"].includes(niveau(hote));

export async function regler(hote, n) {
  if (n) sites[hote] = n; else delete sites[hote];
  if (!n || n === "bloque") session.delete(hote);
  await garder();
  prevenir();
}

// Attend la réponse de l'utilisateur et lève une erreur en cas de refus.
export async function exigerSite(hote) {
  await pret;
  if (permis(hote)) return;
  if (niveau(hote) === "bloque") throw new Error(L(`The user blocked the site ${hote}.`, `L'utilisateur a bloqué le site ${hote}.`));
  const r = await demander({ genre: "site", hote, texte: L(`Vibe wants to read ${hote} and act on it.`, `Vibe veut lire ${hote} et y agir.`) });
  if (r === "toujours") await regler(hote, "autorise");
  else if (r === "session") { session.add(hote); await garder(); prevenir(); }
  else throw new Error(L(`The user did not allow access to ${hote}. Do not insist; ask them how to continue.`, `L'utilisateur n'a pas autorisé l'accès à ${hote}. N'insiste pas et demande-lui comment continuer.`));
}
export async function confirmer(hote, texte, detail = "") {
  if (await demander({ genre: "action", hote, texte, detail }) !== "oui") throw new Error(L("The user did not accept this action. Do not insist; ask them how to continue.", "L'utilisateur n'a pas accepté cette action. N'insiste pas et demande-lui comment continuer."));
}

export function demander(d) {
  if (d.genre === "site") for (const x of demandes.values()) if (x.genre === "site" && x.hote === d.hote) return x.promesse;
  const id = suivant++, x = { ...d, id };
  x.promesse = new Promise((ok) => { x.ok = ok; });
  x.minuteur = setTimeout(() => repondre(id, "non"), 4.5 * 60 * 1000);
  demandes.set(id, x);
  prevenir();
  montrer(x);
  return x.promesse;
}
// Sans panneau visible, la demande s'ouvre dans une petite fenêtre.
async function montrer(x) {
  if (x.montree || await panneauVisible() || x.montree || !demandes.has(x.id)) return;
  x.montree = true;
  if (!chrome.windows) return montrerOnglet(x);
  const w = await chrome.windows.create({ type: "popup", url: `demande.html?id=${x.id}`, width: 480, height: 380, focused: true }).catch(() => null);
  if (!w) return;
  if (demandes.has(x.id)) x.fenetre = w.id; else chrome.windows.remove(w.id).catch(() => {});
}
// Le panneau vient de se fermer : ses demandes en attente doivent rester visibles.
export function remontrer() { for (const x of demandes.values()) montrer(x); }
// Sur un téléphone il n'y a pas de fenêtres : la demande s'ouvre dans un onglet, puis on revient au précédent.
let retour = null;
async function montrerOnglet(x) {
  const [a] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (a && ![...demandes.values()].some((d) => d.onglet === a.id)) retour = a.id;
  const t = await chrome.tabs.create({ url: `demande.html?id=${x.id}`, active: true });
  if (demandes.has(x.id)) x.onglet = t.id; else fermerOnglet(t.id);
}
async function fermerOnglet(id) {
  if (retour !== null && ![...demandes.values()].some((d) => d.onglet)) await chrome.tabs.update(retour, { active: true }).catch(() => {});
  await chrome.tabs.remove(id).catch(() => {});
}
export function repondre(id, reponse) {
  const x = demandes.get(id);
  if (!x) return;
  demandes.delete(id);
  clearTimeout(x.minuteur);
  if (x.fenetre) chrome.windows.remove(x.fenetre).catch(() => {});
  if (x.onglet) fermerOnglet(x.onglet).then(() => x.ok(reponse)); else x.ok(reponse);
  prevenir();
}
export function toutRefuser() { for (const id of [...demandes.keys()]) repondre(id, "non"); }
export const enAttente = () => [...demandes.values()].map(({ id, genre, hote, texte, detail }) => ({ id, genre, hote, texte, detail }));
chrome.tabs.onRemoved.addListener((t) => { for (const x of [...demandes.values()]) if (x.onglet === t) repondre(x.id, "non"); });
chrome.windows?.onRemoved.addListener((w) => { for (const x of [...demandes.values()]) if (x.fenetre === w) repondre(x.id, "non"); });
