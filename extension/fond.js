// Chef d'orchestre : relie le programme local, les outils et le panneau.
import * as A from "./autorisations.js";
import * as O from "./onglets.js";
import * as P from "./protocole.js";
import { direct, preparerBouton, panneauAffiche, finDiscussion } from "./plateforme.js";
import { L } from "./langue.js";
import { outils, resumer, page, calme } from "./outils.js";

const RELAIS = "pilote_vibe";
let port = null, relais = { ok: false, message: L("Connecting to the bridge…", "Connexion au relais…"), vibe: false }, clients = 0;
let journal = [], chat = { session: null, occupe: false };
const panneaux = new Set();

// ---------- Panneau ----------
const instantane = async () => ({ t: "etat", relais, direct: direct?.etat(), clients, arrete: O.gel.arrete, chat, journal, demandes: A.enAttente(), sites: A.listeSites(), onglets: (await Promise.all([...O.etats.keys()].map((id) => chrome.tabs.get(id).catch(() => null)))).filter(Boolean).map((t) => ({ id: t.id, titre: t.title, url: t.url })) });
let prevu = false;
function actualiser() {
  if (prevu) return; prevu = true;
  setTimeout(async () => {
    prevu = false;
    const e = await instantane();
    for (const p of panneaux) p.postMessage(e);
    chrome.action.setBadgeText({ text: e.demandes.length ? "!" : "" }); chrome.action.setBadgeBackgroundColor({ color: "#b3541e" });
  }, 40);
}
async function panneauVisible() {
  const l = [...panneaux].filter((p) => p.name === "panneau");
  if (!l.length) return false;
  return panneauAffiche(l);
}
A.brancher(actualiser, panneauVisible);
O.brancher(actualiser);
P.brancher(arreter);
function noter(genre, texte, etat) { const l = { id: crypto.randomUUID(), genre, texte, etat }; journal.push(l); if (journal.length > 200) journal.shift(); chrome.storage.session.set({ journal, chat }); actualiser(); return l; }
const pret = Promise.all([A.pret, O.pret, chrome.storage.session.get(["journal", "chat", "arrete"]).then((s) => { journal = s.journal || []; if (direct && s.chat?.occupe) journal.push({ id: crypto.randomUUID(), genre: "erreur", texte: L("The browser paused the extension before the end. Write “continue” to resume.", "Le navigateur a mis l'extension en pause avant la fin. Écris « continue » pour reprendre.") }); chat = { session: s.chat?.session ?? null, occupe: false }; O.gel.arrete = !!s.arrete; }), direct?.pret]);

// ---------- Arrêt ----------
let couper; let coupure = new Promise((_, ko) => { couper = ko; }); coupure.catch(() => {});
function arreter() {
  if (O.gel.arrete) return;
  O.gel.arrete = true; chrome.storage.session.set({ arrete: true });
  couper(new Error(L("The user stopped Vibe. Do not call any more tools; wait for their instructions.", "L'utilisateur a arrêté Vibe. N'appelle plus d'outil et attends ses consignes.")));
  A.toutRefuser();
  if (chat.occupe) { direct?.arreter(); envoyer({ t: "chatStop" }); }
  for (const id of O.etats.keys()) { page(id, 0, { action: "temoin", on: false }).catch(() => {}); P.detacher(id); }
  noter("info", L("Vibe is stopped.", "Vibe est arrêté."));
}
function reprendre() {
  if (!O.gel.arrete) return;
  O.gel.arrete = false; chrome.storage.session.set({ arrete: false });
  coupure = new Promise((_, ko) => { couper = ko; }); coupure.catch(() => {});
  actualiser();
}

// ---------- Exécution des outils ----------
const minuteurs = new Map();
function repos(id) {
  const m = minuteurs.get(id) || {}; clearTimeout(m.temoin); clearTimeout(m.debogueur);
  m.temoin = setTimeout(() => page(id, 0, { action: "temoin", on: false }).catch(() => {}), 12000);
  m.debogueur = setTimeout(() => P.detacher(id), 120000);
  minuteurs.set(id, m);
}
async function executer(nom, args) {
  await pret;
  if (O.gel.arrete) throw new Error(L("The user stopped Vibe. They must press Resume in the panel.", "L'utilisateur a arrêté Vibe. Il doit appuyer sur Reprendre dans le panneau."));
  if (!Object.hasOwn(outils, nom)) throw new Error(L(`Unknown tool: ${nom}`, `Outil inconnu : ${nom}`));
  const texte = resumer(nom, args), ligne = texte && noter("outil", texte, "cours"), id = args.tabId;
  try {
    const travail = (async () => {
      const r = await outils[nom](args);
      if (id && O.etats.has(id) && /^(computer|form_input|navigate|javascript_tool)$/.test(nom) && !/screenshot|zoom|wait/.test(args.action || "")) {
        await O.stabiliser(id);
        const h = O.etats.has(id) && O.hoteDe((await chrome.tabs.get(id)).url);
        if (h && A.permis(h) && /click|key/.test(args.action || "")) await calme(id, 1500);
      }
      return r;
    })();
    let r = await Promise.race([travail, coupure]);
    if (id && O.etats.has(id)) {
      const e = O.etat(id), h = O.hoteDe((await chrome.tabs.get(id)).url);
      if (h && A.permis(h) && !O.gel.arrete) page(id, 0, { action: "temoin", on: true }).catch(() => {});
      repos(id);
      if (e.dialogues.length) { const d = `\nPage dialog: ${e.dialogues.splice(0).join(" ; ")}`; if (typeof r === "string") r += d; else if (r) r.texte += d; }
    }
    if (ligne) ligne.etat = "ok";
    return r;
  } catch (e) { if (ligne) { ligne.etat = "erreur"; ligne.detail = e.message; } throw e; }
  finally { actualiser(); }
}

// ---------- Relais local ----------
function envoyer(m) { try { port?.postMessage(m); } catch (e) { console.warn(e); } }
function connecter() {
  if (port) return;
  // Sous Firefox, la liaison avec Vibe Desktop est facultative ; sur Android, elle n'existe pas.
  if (!chrome.runtime.connectNative) { relais = { ok: false, vibe: false, absent: true, message: "" }; return; }
  const p = port = chrome.runtime.connectNative(RELAIS);
  p.onMessage.addListener(recevoir);
  p.onDisconnect.addListener(() => {
    const m = chrome.runtime.lastError?.message || "";
    if (port === p) port = null;
    clients = 0; chat.occupe = false;
    if (!relais.fixe) relais = { ok: false, vibe: false, message: /not found|forbidden/i.test(m) ? L("The bridge is not installed. Run installer.bat, then restart the browser.", "Le relais n'est pas installé. Lance installer.bat, puis redémarre le navigateur.") : L(`Bridge disconnected. ${m}`, `Relais déconnecté. ${m}`) };
    actualiser(); setTimeout(connecter, 5000);
  });
}
async function recevoir(m) {
  if (m.t === "bonjour") relais = { ok: true, vibe: m.vibe, message: L("Bridge connected", "Relais connecté") };
  else if (m.t === "indisponible") relais = { ok: false, vibe: false, fixe: true, message: L("Another browser or profile is already using Vibe. Close it, then reload the extension.", "Un autre navigateur ou profil utilise déjà Vibe. Ferme-le, puis recharge l'extension.") };
  else if (m.t === "clients") clients = m.n;
  else if (m.t === "appel") {
    try { envoyer({ t: "reponse", client: m.client, id: m.id, resultat: await executer(m.outil, m.args || {}) }); }
    catch (e) { envoyer({ t: "reponse", client: m.client, id: m.id, erreur: e.message }); }
    return;
  }
  else if (m.t === "chatTexte") noter("vibe", m.texte);
  else if (m.t === "chatFin") { chat.occupe = false; if (m.erreur && !O.gel.arrete) noter("erreur", { demarrage: L(`Vibe did not start: ${m.detail}`, `Vibe n'a pas démarré : ${m.detail}`), arret: L(`Vibe stopped with an error. ${m.detail}`, `Vibe s'est arrêté avec une erreur. ${m.detail}`), vide: L("Vibe gave no answer.", "Vibe n'a rien répondu.") }[m.erreur] || m.erreur); }
  actualiser();
}
chrome.alarms.create("relais", { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener(() => connecter());
chrome.runtime.onStartup.addListener(() => connecter());
chrome.runtime.onInstalled.addListener(() => connecter());
connecter();

// ---------- Messages du panneau ----------
const commandes = {
  repondre: ({ id, reponse }) => A.repondre(id, reponse),
  arreter, reprendre,
  regler: ({ hote, niveau }) => A.regler(hote, niveau || null),
  async partager() {
    const [t] = await chrome.tabs.query(chrome.windows ? { active: true, lastFocusedWindow: true, windowType: "normal" } : { active: true, currentWindow: true });
    if (t && O.hoteDe(t.url)) { if (!O.etats.has(t.id)) { await O.ajouter(t.id); O.etat(t.id).partage = true; } return t; }
    return null;
  },
  retirer: ({ id }) => O.retirer(id),
  nouveau() { journal = []; chat = { session: null, occupe: false }; direct?.oublier(); envoyer({ t: "chatStop" }); chrome.storage.session.set({ journal, chat }); actualiser(); },
  async cle({ cle }) { try { await direct?.enregistrerCle(cle); noter("info", cle ? L("Mistral key saved.", "Clé Mistral enregistrée.") : L("Mistral key removed.", "Clé Mistral effacée.")); } catch (e) { noter("erreur", e.message); } },
  async modele({ modele }) { await direct?.choisirModele(modele); actualiser(); },
  relier() { connecter(); actualiser(); },
  async discuter({ texte }) {
    const seul = !!direct?.etat().cle;
    if (chat.occupe || !(relais.vibe || seul)) return;
    reprendre();
    chat.occupe = true;
    const t = await commandes.partager(), suite = !!chat.session;
    chat.session ||= crypto.randomUUID();
    noter("moi", texte);
    // Le titre de l'onglet vient du site : on ne le glisse pas dans la consigne.
    const contexte = `[The user is writing from the browser panel. Use the ${seul ? "" : "navigateur_* "}tools to act in their tabs.${t ? ` The tab they are looking at has tabId ${t.id}.` : " No website is open in front of them."} Answer briefly, in their language.]\n\n`;
    if (!seul) return envoyer({ t: "chat", texte: contexte + texte, session: chat.session, suite });
    chrome.storage.session.set({ chat });
    const ici = chat;
    const erreur = await direct.discuter(contexte + texte, { executer, dire: (t) => noter("vibe", t) }).then(() => null, (e) => e.message);
    if (chat !== ici) return; // « Nouveau » a été pressé entre-temps
    chat.occupe = false;
    if (erreur && !O.gel.arrete) noter("erreur", erreur);
    chrome.storage.session.set({ journal, chat }); actualiser();
    if (!O.gel.arrete && !await panneauVisible()) finDiscussion(erreur || journal.findLast((l) => l.genre === "vibe")?.texte || "");
  },
};
chrome.runtime.onConnect.addListener((p) => {
  // Seules les pages de l'extension peuvent commander, jamais un site.
  if (!p.sender?.url?.startsWith(chrome.runtime.getURL(""))) return p.disconnect();
  panneaux.add(p); connecter();
  p.onDisconnect.addListener(() => { panneaux.delete(p); if (direct) A.remontrer(); });
  p.onMessage.addListener(async (m) => { await pret; if (m.c === "visible") { p.cache = !m.oui; if (direct && p.cache) A.remontrer(); } else if (Object.hasOwn(commandes, m.c)) commandes[m.c](m); });
  pret.then(instantane).then((e) => p.postMessage(e));
});
chrome.runtime.onMessage.addListener((m, s) => { if (m?.arret && s.tab && O.etats.has(s.tab.id)) arreter(); });

preparerBouton();
