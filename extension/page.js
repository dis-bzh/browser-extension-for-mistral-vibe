"use strict";
// Injecté dans les cadres des onglets de Vibe, seulement quand un outil en a besoin.
(() => {
  if (globalThis.__piloteVibe) return;
  globalThis.__piloteVibe = true;
  const FR = chrome.i18n.getUILanguage().startsWith("fr"), L = (en, fr) => FR ? fr : en; // comme langue.js, qu'un script injecté ne peut pas importer

  // ---------- Références ----------
  // Le préfixe change à chaque document : une référence d'une ancienne page ne peut pas viser un autre élément.
  const prefixe = Math.random().toString(36).slice(2, 5).padEnd(3, "x");
  const parRef = new Map(), refDe = new WeakMap();
  let n = 0;
  const ref = (el) => { let r = refDe.get(el); if (!r) { r = `ref_${prefixe}${++n}`; refDe.set(el, r); parRef.set(r, new WeakRef(el)); } return r; };
  const deRef = (r) => { const w = parRef.get(r), el = w && w.deref(); if (!el || !el.isConnected) throw new Error(L(`Reference ${r} no longer exists. Read the page again.`, `La référence ${r} n'existe plus. Relis la page.`)); return el; };

  // ---------- Description des éléments ----------
  const ombre = (el) => { try { return chrome.dom.openOrClosedShadowRoot(el); } catch { return el.openOrClosedShadowRoot ?? el.shadowRoot; } };
  const enfants = (el) => { const s = ombre(el); if (s) return [...s.children]; if (el.localName === "slot") { const a = el.assignedElements(); if (a.length) return a; } return [...el.children]; };
  const propre = (s) => (s || "").replace(/\s+/g, " ").trim();
  const visible = (el) => { const r = el.getBoundingClientRect(); if (!r.width && !r.height && el.localName !== "slot") return getComputedStyle(el).display === "contents"; const c = getComputedStyle(el); return c.visibility !== "hidden" && c.display !== "none"; };
  const ROLES = { a: "link", button: "button", select: "select", textarea: "text area", nav: "navigation", main: "main", header: "header", footer: "footer", form: "form", img: "image", ul: "bullet list", ol: "numbered list", li: "item", table: "table", tr: "row", td: "cell", th: "header cell", dialog: "dialog", iframe: "frame", summary: "button", article: "article", section: "section", label: "label", p: "paragraph", video: "video" };
  const role = (el) => {
    const r = el.getAttribute("role"); if (r) return r;
    const t = el.localName;
    if (t === "input") return `${el.type} field`;
    if (/^h[1-6]$/.test(t)) return `heading ${t[1]}`;
    if (t === "a" && !el.hasAttribute("href")) return "";
    if (el.isContentEditable && !(el.parentElement && el.parentElement.isContentEditable)) return "editable area";
    return ROLES[t] || "";
  };
  const INTERACTIF = "a[href],button,input:not([type=hidden]),select,textarea,summary,label[for],[role=button],[role=link],[role=checkbox],[role=radio],[role=switch],[role=tab],[role=menuitem],[role=menuitemcheckbox],[role=menuitemradio],[role=option],[role=combobox],[role=textbox],[role=searchbox],[role=slider],[role=treeitem],[onclick],[tabindex]:not([tabindex='-1'])";
  const interactif = (el) => el.matches(INTERACTIF) || (el.isContentEditable && !(el.parentElement && el.parentElement.isContentEditable));
  const secret = (el) => el.localName === "input" && (el.type === "password" || /password|one-time-code/.test(el.autocomplete));
  const bancaire = (el) => /^cc-/.test(el.autocomplete || "") || /card.?number|cardnum|cvc|cvv|iban|numero.?carte/i.test(`${el.name || ""} ${el.id || ""}`);
  function nom(el) {
    const par = propre((el.getAttribute("aria-labelledby") || "").split(/\s+/).map((i) => { const x = i && el.getRootNode().getElementById && el.getRootNode().getElementById(i); return x ? x.textContent : ""; }).join(" "));
    if (par) return par.slice(0, 120);
    const direct = propre(el.getAttribute("aria-label")); if (direct) return direct.slice(0, 120);
    if (el.labels && el.labels.length) { const l = propre([...el.labels].map((x) => x.textContent).join(" ")); if (l) return l.slice(0, 120); }
    if (el.localName === "input" && /^(submit|button|reset)$/.test(el.type)) return propre(el.value) || el.type;
    if (el.localName === "img") return propre(el.alt).slice(0, 120);
    if (/^(input|select|textarea)$/.test(el.localName)) return propre(el.placeholder || el.title || el.name).slice(0, 120);
    const t = propre(el.innerText ?? el.textContent); if (t) return t.slice(0, 120);
    const im = el.querySelector && el.querySelector("img[alt],svg title,[aria-label]");
    return propre(el.title || (im && (im.alt || im.getAttribute("aria-label") || im.textContent))).slice(0, 120);
  }
  // Un bouton sans texte se reconnaît souvent au nom technique de son icône.
  function icone(el) {
    const l = [el, ...el.querySelectorAll("i,span,svg,use,img,mat-icon")].slice(0, 8), s = l.map((x) => [x.getAttribute("class"), x.getAttribute("data-icon"), x.getAttribute("data-testid"), (x.getAttribute("href") || x.getAttribute("xlink:href") || "").split("#")[1], x.localName === "img" ? (x.getAttribute("src") || "").split(/[?#]/)[0].split("/").pop().slice(0, 40) : ""].join(" ")).join(" ");
    const m = [...s.matchAll(/(?:^|[\s_-])(?:fa|icon|icons?|ic|bi|mdi|ti|lucide|tabler)-([a-z][a-z0-9-]{2,30})|([a-z][a-z0-9-]{2,30})[-_]?icon\b|([\w-]{3,36})\.(?:svg|png)/gi)].map((x) => x[1] || x[2] || x[3]).filter((x) => !/^(solid|regular|light|brands|button|btn|only|size|sm|lg|md|fw)$/i.test(x));
    return [...new Set(m)].slice(0, 3).join(", ");
  }
  function details(el) {
    const d = [];
    if (interactif(el) && !nom(el)) { const i = icone(el); if (i) d.push(`(icon: ${i})`); }
    if (secret(el)) d.push(el.value ? "(filled, hidden)" : "(empty)");
    else if (bancaire(el)) d.push(el.value ? "(payment data, hidden)" : "(empty)");
    else if (el.localName === "select") d.push(`= "${propre(el.selectedOptions[0] && el.selectedOptions[0].text)}" options: ${[...el.options].slice(0, 30).map((o) => propre(o.text)).join(" | ")}`);
    else if (el.type === "checkbox" || el.type === "radio") d.push(el.checked ? "(checked)" : "(unchecked)");
    else if (/^(input|textarea)$/.test(el.localName) && el.value && !/^(submit|button)$/.test(el.type)) d.push(`= "${el.value.slice(0, 200)}"`);
    if (el.localName === "a" && el.href) d.push(`-> ${el.href.slice(0, 200)}`);
    if (el.disabled || el.getAttribute("aria-disabled") === "true") d.push("(disabled)");
    for (const a of ["aria-expanded", "aria-checked", "aria-selected"]) if (el.hasAttribute(a)) d.push(`${a.slice(5)}=${el.getAttribute(a)}`);
    return d.join(" ");
  }

  function arbre({ filtre, profondeur = 25, racine, max = 50000 }) {
    const lignes = []; let taille = 0, coupe = false;
    const ajoute = (niv, s) => { const l = "  ".repeat(niv) + s; if (taille + l.length > max) { coupe = true; return; } taille += l.length + 1; lignes.push(l); };
    const visite = (el, niv, prof) => {
      if (coupe || prof > 200 || niv > profondeur) return;
      if (/^(script|style|noscript|template|head|link|meta)$/.test(el.localName) || el === hote || !visible(el)) return;
      if (el.localName === "svg") return;
      const inter = interactif(el), r = role(el);
      const texte = propre([...el.childNodes].filter((x) => x.nodeType === 3).map((x) => x.data).join(" "));
      let suite = niv;
      if (el.localName === "iframe") { ajoute(niv, `frame "${nom(el)}" [${ref(el)}] ${el.src || ""}`); return; }
      if (inter) { ajoute(niv, `${r || "clickable element"} "${nom(el)}" [${ref(el)}] ${details(el)}`.trimEnd()); suite++; }
      else if (filtre !== "interactive") {
        if (r || texte) { ajoute(niv, `${r || "text"}${texte ? ` "${texte.slice(0, 1000)}"` : /heading|image|dialog/.test(r) ? ` "${nom(el)}"` : ""}${r ? ` [${ref(el)}]` : ""}`); suite++; }
      }
      if (/^(select|textarea)$/.test(el.localName)) return;
      for (const e of enfants(el)) visite(e, suite, prof + 1);
    };
    visite(racine ? deRef(racine) : document.body || document.documentElement, 0, 0);
    if (coupe) lignes.push(`… cut at ${max} characters. Use ref_id, depth or filter to target part of the page.`);
    return lignes.join("\n");
  }

  function tous(sortie = [], el = document.body) { if (!el || el === hote) return sortie; sortie.push(el); for (const e of enfants(el)) tous(sortie, e); return sortie; }
  const plat = (s) => propre(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const SYNONYMES = [["chercher", "recherche", "rechercher", "search", "query"], ["connexion", "connecter", "login", "signin", "sign", "identifier"], ["bouton", "button", "submit"], ["panier", "cart", "basket"], ["envoyer", "send", "submit", "valider"], ["fermer", "close", "dismiss"], ["menu", "navigation", "nav"], ["champ", "input", "saisie", "texte"], ["lien", "link"], ["suivant", "next"], ["precedent", "previous", "back"], ["supprimer", "delete", "remove"], ["ajouter", "add"], ["courriel", "email", "mail"], ["parametres", "reglages", "settings"], ["filtre", "filtres", "filtrer", "filter", "filters", "funnel"]];
  const VIDES = new Set("le la les un une des de du d l et ou a au aux the of to for in on with pour dans sur avec".split(" "));
  const principalVide = (el) => interactif(el) && !nom(el);
  function chercher(q) {
    const mots = plat(q).split(/[^a-z0-9]+/).filter((m) => m && !VIDES.has(m));
    const res = [];
    for (const el of tous()) {
      if (/^(script|style|noscript|template)$/.test(el.localName) || !visible(el)) continue;
      const inter = interactif(el);
      if (!inter && ![...el.childNodes].some((x) => x.nodeType === 3 && x.data.trim())) continue;
      const parent = !inter && el.closest(INTERACTIF); if (parent && nom(parent) === nom(el)) continue; // déjà rendu par son bouton ou son lien
      const principal = plat(nom(el)), autre = plat([!principalVide(el) ? "" : icone(el), role(el), el.localName, el.type, el.id, el.name, el.placeholder, el.title, typeof el.className === "string" ? el.className : "", el.getAttribute("data-testid")].join(" "));
      let s = principal === plat(q) ? 10 : principal.includes(plat(q)) ? 6 : 0;
      for (const m of mots) {
        const equiv = SYNONYMES.find((g) => g.includes(m)) || [m];
        if (principal.includes(m)) s += 3; else if (autre.includes(m)) s += 2;
        else if (equiv.some((e) => e.length > 2 && principal.includes(e))) s += 2; else if (equiv.some((e) => e.length > 2 && autre.includes(e))) s += 1.5;
      }
      if (s) res.push({ s: s + (inter ? 1 : 0) - principal.length / 400, l: `${role(el) || "text"} "${nom(el)}" [${ref(el)}] ${details(el)}`.trimEnd() });
    }
    res.sort((a, b) => b.s - a.s);
    return res.slice(0, 20);
  }

  // ---------- Trouver ce qu'il y a sous un point ----------
  function sous(x, y) {
    let r = document, el = null;
    for (;;) { const e = r.elementFromPoint(x, y); if (!e || e === el) break; el = e; const s = ombre(e); if (!s) break; r = s; }
    if (!el) throw new Error(L(`Nothing at position (${Math.round(x)}, ${Math.round(y)}).`, `Rien à la position (${Math.round(x)}, ${Math.round(y)}).`));
    return el;
  }
  const actif = () => { let a = document.activeElement; while (a && ombre(a) && ombre(a).activeElement) a = ombre(a).activeElement; return a; };
  const cible = (m) => m.ref ? deRef(m.ref) : m.x !== undefined ? sous(m.x, m.y) : actif() || document.body;

  const SENSIBLE = /\b(achet\w*|programmer|planifier|schedule|command(er|e)|pay(er|ez|ment)?|paie\w*|regler|valider (la|ma|votre) commande|confirm\w*|envoy\w*|publi\w*|poster|partager|supprim\w*|effac\w*|resili\w*|virement|transferer|s'abonner|souscri\w*|accepter|signer|donner|reserver|buy|purchase|checkout|place (your )?order|order now|send|submit|publish|post|tweet|reply|repondre|share|delete|remove|erase|transfer|subscribe|unsubscribe|accept|agree|sign up|book now|donate|install\w*|authorize|autoriser|allow|grant)\b/;
  const bouton = (el) => el.closest("button,a[href],input,[role=button],[role=menuitem],[role=link],summary,label") || el;
  // Dit au reste de l'extension si l'action mérite une confirmation.
  function examiner(m) {
    const el = cible(m), b = bouton(el);
    const etiquette = nom(b) || role(b) || b.localName;
    let risque = null;
    const form = b.form || b.closest("form");
    const envoi = b.localName !== "a" && /^(submit|image)$/.test(b.type || "") && form;
    if (m.pour === "clic") {
      const ic = nom(b) ? "" : icone(b);
      if (/trash|delete|remove|corbeille|send|paper-?plane|publish|share/i.test(ic)) risque = L(`click the button with the "${ic}" icon`, `cliquer sur le bouton à l'icône « ${ic} »`);
      else if (SENSIBLE.test(plat(etiquette))) risque = L(`click "${etiquette}"`, `cliquer sur « ${etiquette} »`);
      else if (envoi && form.method === "post") risque = L(`submit a form with "${etiquette}"`, `envoyer un formulaire avec « ${etiquette} »`);
    } else if (m.pour === "entree") {
      const f = el.form || (el.closest && el.closest("form"));
      const env = f && [...f.elements].find((x) => /^(submit|image)$/.test(x.type));
      if (el.localName === "textarea" || el.isContentEditable) risque = L("press Enter in a message box, which may send the message", "appuyer sur Entrée dans une zone de rédaction, ce qui peut envoyer le message");
      else if (/^(button|a|summary)$/.test(el.localName) || el.getAttribute("role") === "button") { if (SENSIBLE.test(plat(etiquette))) risque = L(`activate "${etiquette}"`, `activer « ${etiquette} »`); }
      else if (f && (f.method === "post" || (env && SENSIBLE.test(plat(nom(env)))))) risque = L(`submit the form${env ? ` "${nom(env)}"` : ""}`, `envoyer le formulaire${env ? ` « ${nom(env)} »` : ""}`);
    }
    return { hote: location.host, etiquette, risque, saisie: !!editable(el), secret: secret(el), bancaire: bancaire(el), role: role(b) || b.localName };
  }

  // Fenêtres affichées par-dessus la page, déclarées comme telles ou reconnues à leur position fixe au centre de l'écran.
  function fenetres() {
    const grande = (el) => { const r = el.getBoundingClientRect(); return visible(el) && r.width * r.height > innerWidth * innerHeight * 0.08 && el.innerText.trim(); };
    let l = [...document.querySelectorAll("dialog[open],[role=dialog],[role=alertdialog],[aria-modal=true]")].filter((el) => el !== hote && grande(el));
    if (!l.length) for (let e = document.elementFromPoint(innerWidth / 2, innerHeight / 2), f = null; ; e = e.parentElement) {
      if (!e || e === document.body || e === document.documentElement) { if (f && grande(f)) l = [f]; break; }
      if (getComputedStyle(e).position === "fixed") f = e;
    }
    return l.filter((x) => !l.some((y) => y !== x && y.contains(x)));
  }

  // ---------- Agir ----------
  const plein = () => { const v = document.documentElement; return { l: v.clientWidth, h: innerHeight, dpr: devicePixelRatio, sx: scrollX, sy: scrollY }; };
  const centre = (el) => { const r = [...el.getClientRects()].find((r) => r.width && r.height) || el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
  // Amène l'élément à l'écran et rend son centre, dans le repère de ce cadre.
  async function placer(m) {
    const el = deRef(m.ref);
    el.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
    await new Promise((r) => setTimeout(r, 60));
    const p = centre(el), dessus = document.elementFromPoint(p.x, p.y);
    if (m.strict && dessus && dessus !== hote && !el.contains(sous(p.x, p.y)) && !dessus.contains(el)) {
      const d = dessus.closest("dialog,[role=dialog],[aria-modal=true]"), x = d || dessus;
      const vise = nom(el) || icone(el) || role(el), devant = `${role(x) || x.localName} "${nom(x).slice(0, 60)}" [${ref(x)}]`;
      throw new Error(L(`"${vise}" is covered by ${d ? "a dialog" : "another element"} (${devant}). Close it first, for example with the Escape key, or take a screenshot.`, `« ${vise} » est recouvert par ${d ? "une fenêtre" : "un autre élément"} (${devant}). Ferme-la d'abord, par exemple avec la touche Escape, ou fais une capture.`));
    }
    return p;
  }
  function pretASaisir(m) {
    const el = m.ref ? deRef(m.ref) : actif();
    if (m.ref) el.focus();
    if (el && el.localName === "iframe") return { cadre: true };
    if (!editable(el)) throw new Error(L("No input field is active. Click in a field first.", "Aucun champ de saisie n'est actif. Clique d'abord dans un champ."));
    if (secret(el)) throw new Error(L("Vibe does not type passwords or codes. Ask the user to do it.", "Vibe ne saisit ni mot de passe ni code. Demande à l'utilisateur de le faire."));
    return { nom: nom(el) || role(el), multi: el.isContentEditable || el.localName === "textarea", hote: location.host, bancaire: bancaire(el) };
  }
  const editable = (el) => el && (el.isContentEditable || el.localName === "textarea" || (el.localName === "input" && !/^(checkbox|radio|button|submit|reset|file|range|color|image|hidden)$/.test(el.type))) && !el.readOnly && !el.disabled;
  // Passe par le mutateur d'origine, sinon React et consorts ignorent le changement.
  function poser(el, v) {
    const P = el.localName === "textarea" ? HTMLTextAreaElement : el.localName === "select" ? HTMLSelectElement : HTMLInputElement;
    Object.getOwnPropertyDescriptor(P.prototype, "value").set.call(el, v);
    el.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true })); el.dispatchEvent(new Event("change", { bubbles: true }));
  }
  function remplir(m) {
    const el = deRef(m.ref); let v = m.valeur;
    if (secret(el)) throw new Error(L("Vibe does not type passwords or codes. Ask the user to do it.", "Vibe ne saisit pas de mot de passe ni de code. Demande à l'utilisateur de le faire."));
    el.scrollIntoView({ block: "center", behavior: "instant" });
    if (el.type === "checkbox" || el.type === "radio" || /^(checkbox|switch|radio)$/.test(el.getAttribute("role"))) {
      const oui = v === true || /^(true|1|oui|on)$/i.test(v), est = el.checked ?? el.getAttribute("aria-checked") === "true";
      if (oui !== est) el.click();
      return `"${nom(el)}" ${oui ? "checked" : "unchecked"}.`;
    }
    if (el.localName === "select") {
      const q = plat(String(v)), op = [...el.options].find((o) => o.value === String(v) || plat(o.text) === q) || [...el.options].find((o) => plat(o.text).includes(q));
      if (!op) throw new Error(L("Option not found. Choices: ", "Option introuvable. Choix : ") + [...el.options].map((o) => propre(o.text)).join(" | "));
      el.focus(); poser(el, op.value); return `"${nom(el)}" set to "${propre(op.text)}".`;
    }
    if (el.isContentEditable) { el.focus(); getSelection().selectAllChildren(el); document.execCommand("insertText", false, String(v)); return "Text replaced."; }
    if (!/^(input|textarea)$/.test(el.localName)) throw new Error(L("This element is not a form field.", "Cet élément n'est pas un champ de formulaire."));
    el.focus(); poser(el, String(v));
    if (el.value !== String(v)) return `The field changed the value to "${el.value}".`;
    return `"${nom(el)}" filled.`;
  }
  const depots = new Map();
  function deposer(m) {
    const morceaux = depots.get(m.jeton) || []; morceaux.push(Uint8Array.from(atob(m.morceau), (c) => c.charCodeAt(0))); depots.set(m.jeton, morceaux);
    if (!m.fin) return;
    depots.delete(m.jeton);
    const el = deRef(m.ref), champ = el.localName === "input" && el.type === "file" ? el : el.querySelector && el.querySelector("input[type=file]");
    const dt = new DataTransfer(); dt.items.add(new File(morceaux, m.nom, { type: m.type }));
    if (champ) { champ.files = dt.files; champ.dispatchEvent(new Event("input", { bubbles: true })); champ.dispatchEvent(new Event("change", { bubbles: true })); }
    else { const { x, y } = centre(el); for (const t of ["dragenter", "dragover", "drop"]) el.dispatchEvent(new DragEvent(t, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, dataTransfer: dt })); }
    return `File "${m.nom}" uploaded.`;
  }


  // ---------- Correspondance entre cadres ----------
  // Chaque enfant envoie un jeton à son parent. Le navigateur garantit l'émetteur (event.source),
  // donc une page ne peut pas se faire passer pour un autre cadre.
  let jetons = new Map();
  addEventListener("message", (e) => {
    const j = e.data && e.data.piloteVibe;
    if (!j || !e.source) return;
    e.stopImmediatePropagation();
    if (attendus.has(j) && !jetons.has(j)) jetons.set(j, e.source);
  }, true);
  let attendus = new Set();
  const iframes = () => tous().filter((e) => e.localName === "iframe" || e.localName === "frame");
  function placeDe(j) {
    const w = jetons.get(j), el = w && iframes().find((f) => f.contentWindow === w);
    if (!el) return null;
    const r = el.getBoundingClientRect(), c = getComputedStyle(el);
    return { ref: ref(el), x: r.x + el.clientLeft + parseFloat(c.paddingLeft), y: r.y + el.clientTop + parseFloat(c.paddingTop) };
  }

  // ---------- Témoin visible dans la page ----------
  let hote = null, bord, point, minuteurPoint;
  function temoin(on) {
    if (window !== top) return;
    if (!hote && on) {
      hote = document.createElement("div"); hote.style.cssText = "all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none";
      const r = hote.attachShadow({ mode: "closed" });
      const s = document.createElement("style");
      s.textContent = ".b{position:fixed;inset:0;box-shadow:inset 0 0 0 3px #1f6f5c,inset 0 0 18px #1f6f5c88}.p{position:fixed;width:18px;height:18px;margin:-9px;border-radius:50%;background:#1f6f5c99;border:2px solid #fff;opacity:0;transition:left .15s,top .15s,opacity .3s}.s{position:fixed;bottom:18px;left:50%;transform:translateX(-50%);pointer-events:auto;font:600 13px system-ui;background:#1f6f5c;color:#fff;border:0;border-radius:20px;padding:9px 18px;box-shadow:0 2px 12px #0005;cursor:pointer}.s:focus-visible{outline:3px solid #fff}";
      bord = document.createElement("div"); bord.className = "b"; point = document.createElement("div"); point.className = "p";
      const b = document.createElement("button"); b.className = "s"; b.textContent = L("Vibe is acting here. Stop", "Vibe agit ici. Arrêter");
      b.addEventListener("click", (e) => { if (e.isTrusted) chrome.runtime.sendMessage({ arret: true }); });
      r.append(s, bord, point, b);
    }
    if (on && !hote.isConnected) document.documentElement.append(hote);
    if (hote) hote.style.display = on ? "" : "none";
  }
  function pointer(x, y) { if (!point) return; point.style.left = x + "px"; point.style.top = y + "px"; point.style.opacity = 1; clearTimeout(minuteurPoint); minuteurPoint = setTimeout(() => { point.style.opacity = 0; }, 1500); }

  // ---------- Point d'entrée ----------
  const actions = {
    vue: plein,
    arbre, chercher: (m) => chercher(m.requete),
    calme: async ({ delai }) => {
      const debut = Date.now(), fin = debut + delai; let dernier = debut;
      const maigre = () => { const n = document.body.innerText.trim().length; return !n || (n < 30 && Date.now() - debut < 1500); };
      const o = new MutationObserver((l) => { if (l.some((x) => !hote || !hote.contains(x.target))) dernier = Date.now(); });
      o.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
      while (Date.now() < fin && (Date.now() - dernier < 400 || maigre())) await new Promise((r) => setTimeout(r, 100));
      o.disconnect(); return true;
    },
    texte: (m) => {
      const c = [...document.querySelectorAll("article,main,[role=main]")].sort((a, b) => b.innerText.length - a.innerText.length)[0], max = m.max || 50000;
      const f = fenetres(), corps = c && c.innerText.length > 200 ? c : document.body;
      // Une fenêtre ouverte passe avant le reste : c'est elle que l'utilisateur regarde.
      const t = f.filter((x) => !x.contains(corps)).map((x) => `--- Dialog open over the page ---\n${x.innerText.trim()}\n--- Page ---\n`).join("") + corps.innerText;
      return t.slice(0, max) + (t.length > max ? "\n… cut" : "");
    },
    sous: (m) => { const el = sous(m.x, m.y); return /^i?frame$/.test(el.localName) ? { cadre: ref(el) } : { liste: el.localName === "select" }; },
    attendre: (m) => { attendus = new Set(m.jetons); jetons = new Map(); return true; },
    annoncer: (m) => { parent.postMessage({ piloteVibe: m.jeton }, "*"); return true; },
    places: (m) => m.jetons.map(placeDe),
    actif: () => { const a = actif(); return a && /^i?frame$/.test(a.localName) ? { cadre: ref(a) } : {}; },
    examiner, placer, pretASaisir, remplir, deposer,
    temoin: (m) => temoin(m.on), pointer: (m) => pointer(m.x, m.y),
    ...globalThis.__piloteGestes?.({ sous, actif, editable, ombre, tous }), // Firefox seulement : firefox/gestes.js
  };
  chrome.runtime.onMessage.addListener((m, _, repondre) => {
    if (!m || !Object.hasOwn(actions, m.action)) return;
    (async () => {
      if (m.hote !== undefined && m.hote !== location.host) throw new Error(L("The page has changed in the meantime. Read it again.", "La page a changé entre-temps. Relis-la."));
      return actions[m.action](m);
    })().then((r) => repondre({ r }), (e) => repondre({ e: e.message }));
    return true;
  });
})();
