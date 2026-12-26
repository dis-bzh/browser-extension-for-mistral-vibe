import { carte, el } from "./carte.js";
import { L, traduirePage } from "./langue.js";
traduirePage();
const $ = (s) => document.querySelector(s);
let port, etat;
const dire = (c, o = {}) => port.postMessage({ c, ...o });
function connecter() { port = chrome.runtime.connect({ name: "panneau" }); port.onMessage.addListener((e) => { etat = e; dessiner(); }); port.onDisconnect.addListener(() => setTimeout(connecter, 500)); visible(); }
const visible = () => dire("visible", { oui: document.visibilityState === "visible" });
document.addEventListener("visibilitychange", visible);

// Mise en forme minimale, sans jamais interpréter de HTML.
function formater(t) {
  return t.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`|https?:\/\/[^\s)<>"]+)/).map((m) => m.startsWith("**") && m.length > 4 ? el("strong", {}, m.slice(2, -2)) : m.startsWith("`") && m.length > 2 ? el("code", {}, m.slice(1, -1)) : /^https?:\/\//.test(m) ? el("a", { href: m, target: "_blank", rel: "noreferrer" }, m) : m);
}
function dessiner() {
  const e = etat, seul = !!e.direct?.cle, peut = seul || e.relais.vibe; // seul : clé Mistral, sans Vibe
  $("#statut").textContent = e.arrete ? L("Vibe is stopped", "Vibe est arrêté") : e.direct && !seul && !e.relais.ok ? e.relais.message || L("Add your Mistral key in Settings", "Ajoute ta clé Mistral dans les réglages") : !seul && !e.relais.ok ? e.relais.message : e.chat.occupe ? L("Vibe is working…", "Vibe travaille…") : e.clients ? L("Vibe is connected", "Vibe est connecté") : peut ? L("Ready", "Prêt") : L("Ready. Write your request in Vibe Desktop.", "Prêt. Écris ta demande dans Vibe Desktop.");
  $("#statut").className = (e.relais.ok || seul) && !e.arrete ? "ok" : "";
  $("#arret").hidden = e.arrete || !(e.chat.occupe || e.clients); $("#reprise").hidden = !e.arrete;
  $("#envoi").hidden = $("#nouveau").hidden = !peut;
  $("#envoyer").disabled = e.chat.occupe || !peut;
  if (e.direct) reglages(e);

  const vus = new Set(e.demandes.map((d) => String(d.id)));
  for (const c of [...$("#demandes").children]) if (!vus.has(c.dataset.id)) c.remove();
  for (const d of e.demandes) if (!$(`#demandes [data-id="${d.id}"]`)) $("#demandes").append(carte(d, (id, reponse) => dire("repondre", { id, reponse })));

  const fil = $("#fil"), bas = fil.scrollHeight - fil.scrollTop - fil.clientHeight < 60;
  fil.replaceChildren(...(e.journal.length ? e.journal.map((l) => {
    const n = el("div", { className: `ligne ${l.genre} ${l.etat || ""}` }, ...(l.genre === "vibe" ? formater(l.texte) : [l.texte]));
    if (l.detail) n.append(el("small", {}, l.detail));
    return n;
  }) : [el("p", { className: "vide" }, seul ? L("Open a website, then write here what Vibe should do in it. Vibe asks for your permission on each new site.", "Ouvre un site, puis écris ici ce que Vibe doit y faire. Vibe demandera ton accord pour chaque nouveau site.") : e.direct && !e.relais.ok ? L("To start, open Settings below and add a Mistral API key.", "Pour commencer, ouvre les réglages ci-dessous et ajoute une clé API Mistral.") : e.relais.vibe ? L("Write here what Vibe should do in the current tab, or ask in Vibe Desktop. Vibe asks for your permission on each new site.", "Écris ici ce que Vibe doit faire dans l'onglet affiché, ou demande-le dans Vibe Desktop. Vibe demandera ton accord pour chaque nouveau site.") : L("In Vibe Desktop, open a local Code session and ask, for example: “With the browser, open wikipedia.org and summarize the home page.” What Vibe does appears here, and it asks for your permission on each new site.", "Dans Vibe Desktop, ouvre une session Code locale et demande par exemple : « Avec le navigateur, ouvre wikipedia.org et résume la page d'accueil. » Ce que fait Vibe s'affiche ici, et il demande ton accord pour chaque nouveau site."))]));
  if (bas) fil.scrollTop = fil.scrollHeight;

  $("#tonglets").textContent = L(`Shared tabs (${e.onglets.length})`, `Onglets confiés (${e.onglets.length})`);
  $("#onglets").replaceChildren(...e.onglets.map((t) => el("div", { className: "rang" }, el("span", { title: t.url }, t.titre || t.url), el("button", { textContent: L("Take back the tab", "Reprendre l'onglet"), onclick: () => dire("retirer", { id: t.id }) }))));
  if (document.activeElement?.localName !== "select") {
    const s = Object.entries(e.sites);
    $("#tsites").textContent = `Sites (${s.length})`;
    $("#sites").replaceChildren(...(s.length ? s.map(([h, n]) => {
      const c = el("select", { ariaLabel: L(`Permissions for ${h}`, `Droits de ${h}`), onchange: () => { dire("regler", { hote: h, niveau: c.value }); c.blur(); } });
      for (const [v, t] of [...(n === "session" ? [["session", L("This session", "Cette session")]] : []), ["autorise", L("Allowed", "Autorisé")], ["libre", L("Allowed, no confirmation", "Autorisé, sans confirmation")], ["bloque", L("Blocked", "Bloqué")], ["", L("Forget", "Oublier")]]) c.append(el("option", { value: v, selected: v === n }, t));
      return el("div", { className: "rang" }, el("span", {}, h), c);
    }) : [el("p", { className: "vide" }, L("No site yet.", "Aucun site pour l'instant."))]));
  }
}
// ---------- Réglages de la version Firefox ----------
const TOUS = { origins: ["<all_urls>"] };
let premier = true;
function reglages({ direct: d, relais }) {
  $("#reglages").hidden = false; $("#fcle").hidden = d.cle; $("#rcle").hidden = $("#rmodele").hidden = !d.cle;
  $("#rrelier").hidden = d.mobile || !relais.absent;
  if (premier) { premier = false; $("#reglages").open = !d.cle && !relais.ok; }
  if (document.activeElement !== $("#modele")) $("#modele").replaceChildren(...d.modeles.map((m) => el("option", { value: m, selected: m === d.modele }, m)));
  chrome.permissions.contains(TOUS).then((oui) => { $("#acces").hidden = oui; if (!oui) $("#reglages").open = true; });
}
$("#donner").onclick = () => chrome.permissions.request(TOUS).then(() => reglages(etat));
$("#relier").onclick = () => chrome.permissions.request({ permissions: ["nativeMessaging"] }).then((oui) => { if (oui) dire("relier"); });
$("#fcle").onsubmit = (ev) => { ev.preventDefault(); const c = $("#cle").value.trim(); if (c) dire("cle", { cle: c }); $("#cle").value = ""; };
$("#effacer").onclick = () => dire("cle", { cle: "" }); $("#modele").onchange = () => { dire("modele", { modele: $("#modele").value }); $("#modele").blur(); };
$("#arret").onclick = () => dire("arreter"); $("#reprise").onclick = () => dire("reprendre"); $("#nouveau").onclick = () => dire("nouveau"); $("#partager").onclick = () => dire("partager");
$("#envoi").onsubmit = (ev) => { ev.preventDefault(); const t = $("#texte").value.trim(); if (!t || $("#envoyer").disabled) return; $("#texte").value = ""; dire("discuter", { texte: t }); };
$("#texte").onkeydown = (ev) => { if (ev.key === "Enter" && !ev.shiftKey && !etat?.direct?.mobile && !ev.isComposing) { ev.preventDefault(); $("#envoi").requestSubmit(); } };
connecter();
