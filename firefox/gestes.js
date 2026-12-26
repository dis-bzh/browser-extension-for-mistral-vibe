"use strict";
// Souris et clavier simulés pour Firefox. page.js appelle cette fonction avec ses propres outils.
globalThis.__piloteGestes ||= ({ sous, actif, editable, ombre, tous }) => {
  const hoteDe = (el) => el.parentElement || (el.getRootNode() instanceof ShadowRoot ? el.getRootNode().host : null);
  const remonter = (el, f) => { for (; el; el = hoteDe(el)) if (f(el)) return el; return null; };
  const touches = (m) => ({ altKey: !!(m & 1), ctrlKey: !!(m & 2), metaKey: !!(m & 4), shiftKey: !!(m & 8) });
  const FOCUS = "a[href],button,input:not([type=hidden]),select,textarea,summary,iframe,[tabindex],[contenteditable]:not([contenteditable=false])";
  const focalisable = (el) => el.matches(FOCUS) && !el.disabled;
  const inactif = (el) => remonter(el, (e) => /^(button|input|select|textarea)$/.test(e.localName) && e.disabled);
  const texte = (el) => /^(input|textarea)$/.test(el?.localName);
  const change = (el) => el.dispatchEvent(new Event("change", { bubbles: true }));

  // ---------- Souris ----------
  let survol = null, appui = null, dernier = null;
  function souris(type, el, m, plus = {}) {
    const b = { left: 0, middle: 1, right: 2 }[m.button] ?? 0;
    const o = { bubbles: true, cancelable: true, composed: true, view: window, clientX: m.x, clientY: m.y, screenX: m.x + screenX, screenY: m.y + screenY, button: b, buttons: m.buttons || 0, detail: m.clickCount || 0, ...touches(m.modifiers), ...plus };
    const pointeur = type.startsWith("pointer") || /^(click|contextmenu)$/.test(type);
    return el.dispatchEvent(pointeur ? new PointerEvent(type, { ...o, pointerId: 1, pointerType: "mouse", isPrimary: true }) : new MouseEvent(type, o));
  }
  const glisser = (type, el, m) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: m.x, clientY: m.y, dataTransfer: appui.donnees, ...touches(m.modifiers) }));
  function bouger(m) {
    const el = sous(m.x, m.y);
    if (appui?.glisse) {
      if (!appui.donnees) { appui.donnees = new DataTransfer(); if (!glisser("dragstart", appui.glisse, { ...m, x: appui.x, y: appui.y })) { appui.glisse = appui.donnees = null; return; } }
      if (el !== appui.sur) { if (appui.sur) glisser("dragleave", appui.sur, m); glisser("dragenter", el, m); appui.sur = el; }
      appui.accepte = !glisser("dragover", el, m); return;
    }
    if (el !== survol) {
      if (survol?.isConnected) { souris("pointerout", survol, m); souris("mouseout", survol, m, { relatedTarget: el }); if (!survol.contains(el)) { souris("pointerleave", survol, m, { bubbles: false }); souris("mouseleave", survol, m, { bubbles: false, relatedTarget: el }); } }
      souris("pointerover", el, m); souris("mouseover", el, m, { relatedTarget: survol });
      const entres = []; remonter(el, (e) => { if (survol && e.contains(survol)) return true; entres.unshift(e); return false; });
      for (const e of entres) { souris("pointerenter", e, m, { bubbles: false }); souris("mouseenter", e, m, { bubbles: false, relatedTarget: survol }); }
      survol = el;
    }
    souris("pointermove", el, m); souris("mousemove", el, m);
  }
  function placerCurseur(el, m) {
    if (texte(el)) { try { el.setSelectionRange(el.value.length, el.value.length); } catch {} return; }
    const p = document.caretPositionFromPoint(m.x, m.y); if (p?.offsetNode && el.contains(p.offsetNode)) getSelection().collapse(p.offsetNode, p.offset);
  }
  function enfoncer(m) {
    const el = sous(m.x, m.y); appui = { el, x: m.x, y: m.y };
    if (inactif(el)) return;
    souris("pointerdown", el, m);
    if (!souris("mousedown", el, m)) { appui.retenu = true; return; }
    if (m.button === "left") appui.glisse = remonter(el, (e) => e.draggable && !/^(a|img)$/.test(e.localName));
    const f = remonter(el, focalisable), avant = actif();
    if (f) { if (f !== avant) f.focus({ preventScroll: true }); if (editable(f) && m.clickCount <= 1) placerCurseur(f, m); }
    else if (avant && avant !== document.body) avant.blur();
  }
  function relacher(m) {
    const a = appui; if (!a) return; 
    if (a.donnees) { if (a.sur && a.accepte) glisser("drop", a.sur, m); else if (a.sur) glisser("dragleave", a.sur, m); if (a.glisse) glisser("dragend", a.glisse, m); appui = null; return; }
    appui = null;
    const el = sous(m.x, m.y); if (inactif(a.el)) return;
    souris("pointerup", el, m); souris("mouseup", el, m);
    const cible = remonter(a.el, (e) => e === el || e.contains(el)); if (!cible) return;
    if (m.button === "right") { souris("contextmenu", cible, m); return; }
    const r = cliquer(cible, (o) => souris("click", cible, m, o));
    if (m.clickCount === 2) { souris("dblclick", cible, m); choisir(cible, m, false); }
    if (m.clickCount === 3) choisir(cible, m, true);
    return r;
  }
  // Un clic simulé sur un lien vers un nouvel onglet serait bloqué comme une fenêtre publicitaire.
  function cliquer(el, envoyer) {
    const a = remonter(el, (e) => e.localName === "a" && e.href);
    const ailleurs = a && /^https?:/.test(a.href) && a.target && !/^_(self|parent|top)$/i.test(a.target) && !a.hasAttribute("download");
    if (!ailleurs) { envoyer(); return; }
    let ouvrir = null;
    const garder = (e) => { if (!e.defaultPrevented) { e.preventDefault(); ouvrir = a.href; } };
    // En dernier sur window : le site a déjà pu refuser le clic.
    addEventListener("click", garder); try { envoyer(); } finally { removeEventListener("click", garder); }
    return ouvrir ? { ouvrir } : undefined;
  }
  function choisir(el, m, tout) {
    const f = remonter(el, editable);
    if (texte(f)) { if (tout && f.localName === "input") return f.select(); let d = f.selectionStart ?? 0, i = d, j = d; while (i > 0 && (tout ? f.value[i - 1] !== "\n" : /[\p{L}\p{N}_]/u.test(f.value[i - 1]))) i--; while (j < f.value.length && (tout ? f.value[j] !== "\n" : /[\p{L}\p{N}_]/u.test(f.value[j]))) j++; try { f.setSelectionRange(i, j); } catch {} return; }
    const s = getSelection(), p = document.caretPositionFromPoint(m.x, m.y); if (!p?.offsetNode) return;
    if (tout) { const b = remonter(el, (e) => /^(block|list-item|table-cell|flex|grid)$/.test(getComputedStyle(e).display)); if (b) s.selectAllChildren(b); }
    else { s.collapse(p.offsetNode, p.offset); s.modify("move", "backward", "word"); s.modify("extend", "forward", "word"); }
  }
  function defiler(el, dx, dy) {
    const f = remonter(el, (e) => {
      if (e === document.body || e === document.documentElement) return false;
      const c = getComputedStyle(e), v = dy && /auto|scroll/.test(c.overflowY) && e.scrollHeight > e.clientHeight + 1, h = dx && /auto|scroll/.test(c.overflowX) && e.scrollWidth > e.clientWidth + 1;
      return (v && (dy > 0 ? e.scrollTop + e.clientHeight < e.scrollHeight - 1 : e.scrollTop > 0)) || (h && (dx > 0 ? e.scrollLeft + e.clientWidth < e.scrollWidth - 1 : e.scrollLeft > 0));
    }) || document.scrollingElement;
    f?.scrollBy({ left: dx, top: dy, behavior: "instant" });
  }
  function geste(m) {
    if (m.type === "mouseMoved") bouger(m);
    else if (m.type === "mousePressed") enfoncer(m);
    else if (m.type === "mouseReleased") return relacher(m);
    else if (m.type === "mouseWheel") {
      const el = sous(m.x, m.y);
      if (el.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, composed: true, view: window, clientX: m.x, clientY: m.y, deltaX: m.deltaX, deltaY: m.deltaY }))) defiler(el, m.deltaX, m.deltaY);
    }
  }

  // ---------- Clavier ----------
  // execCommand émet les mêmes événements beforeinput et input qu'une vraie saisie, et garde l'historique d'annulation.
  function inserer({ texte: t }) {
    const el = actif(); if (!editable(el)) return;
    const avant = texte(el) ? el.value : null;
    const fait = document.execCommand("insertText", false, t);
    if (avant === null || el.value !== avant || (fait && el.maxLength >= 0)) return;
    const P = el.localName === "textarea" ? HTMLTextAreaElement : HTMLInputElement;
    Object.getOwnPropertyDescriptor(P.prototype, "value").set.call(el, avant + t);
    el.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true, inputType: "insertText", data: t }));
  }
  function valider(el) {
    if (texte(el) && el.localName === "input") {
      change(el);
      const f = el.form; if (!f) return;
      const b = [...f.elements].find((x) => /^(submit|image)$/.test(x.type));
      if (b) { if (!b.disabled) b.click(); } else if ([...f.elements].filter((x) => editable(x) && x.localName === "input").length <= 1) f.requestSubmit();
    } else if (el.localName === "textarea") inserer({ texte: "\n" });
    else if (el.isContentEditable) document.execCommand("insertParagraph");
    else if (/^(a|button|summary)$/.test(el.localName)) return cliquer(el, () => el.click());
  }
  function suivant(arriere) {
    const l = tous().filter((e) => focalisable(e) && e.tabIndex >= 0 && e.checkVisibility()), i = l.indexOf(actif());
    const s = l[arriere ? (i <= 0 ? l.length - 1 : i - 1) : (i + 1) % l.length];
    if (s) { s.focus(); if (texte(s)) try { s.select(); } catch {} }
  }
  function curseur(el, k, maj) {
    const vers = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[k], horizontal = /Left|Right/.test(k);
    if (/^(range|number)$/.test(el.type) && (el.type === "range" || !horizontal)) { (el.type === "range" ? (/Up|Right/.test(k)) : k === "ArrowUp") ? el.stepUp() : el.stepDown(); el.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true })); return change(el); }
    if (texte(el) && editable(el)) {
      let a, b; try { a = el.selectionStart; b = el.selectionEnd; } catch { return; } if (a === null) return;
      const arr = el.selectionDirection === "backward", bout = maj ? (arr ? a : b) : vers < 0 || k === "Home" ? a : b, v = el.value;
      let n;
      if (k === "Home") n = v.lastIndexOf("\n", bout - 1) + 1; else if (k === "End") { n = v.indexOf("\n", bout); if (n < 0) n = v.length; }
      else if (horizontal) n = !maj && a !== b ? bout : Math.max(0, Math.min(v.length, bout + vers));
      else { const deb = v.lastIndexOf("\n", bout - 1) + 1, col = bout - deb; if (vers < 0) { if (!deb) n = 0; else { const p = v.lastIndexOf("\n", deb - 2) + 1; n = Math.min(p + col, deb - 1); } } else { const f = v.indexOf("\n", bout); if (f < 0) n = v.length; else { const g = v.indexOf("\n", f + 1); n = Math.min(f + 1 + col, g < 0 ? v.length : g); } } }
      if (maj) { const fixe = arr ? b : a; el.setSelectionRange(Math.min(fixe, n), Math.max(fixe, n), n < fixe ? "backward" : "forward"); } else el.setSelectionRange(n, n);
      return;
    }
    if (el.isContentEditable) return getSelection().modify(maj ? "extend" : "move", vers < 0 || k === "Home" ? "backward" : "forward", /Home|End/.test(k) ? "lineboundary" : horizontal ? "character" : "line");
    if (k === "Home" || k === "End") document.scrollingElement.scrollTo({ top: k === "Home" ? 0 : document.scrollingElement.scrollHeight, behavior: "instant" });
    else defiler(el, horizontal ? vers * 40 : 0, horizontal ? 0 : vers * 40);
  }
  function parDefaut(el, m) {
    const k = m.key, cmd = m.modifiers & 6, maj = !!(m.modifiers & 8);
    if (cmd) {
      const l = k.toLowerCase();
      if (l === "a") { if (texte(el)) el.select(); else if (el.isContentEditable) getSelection().selectAllChildren(el); else getSelection().selectAllChildren(document.body); return; }
      if (editable(el) && l === "z") return void document.execCommand(maj ? "redo" : "undo");
      if (editable(el) && l === "y") return void document.execCommand("redo");
      if (k === "Enter" || k === "Control" || k === "Meta") return;
      return { raccourci: true };
    }
    if (k === "Enter") return maj && el.isContentEditable ? void document.execCommand("insertLineBreak") : valider(el);
    if (k === "Tab") return suivant(maj);
    if (k === "Escape") { const d = [...document.querySelectorAll("dialog:modal")].at(-1); if (d && d.dispatchEvent(new Event("cancel", { cancelable: true }))) d.close(); else document.querySelectorAll("[popover=''],[popover=auto]").forEach((p) => p.matches(":popover-open") && p.hidePopover()); return; }
    if (k === "Backspace" || k === "Delete") { if (editable(el)) document.execCommand(k === "Delete" ? "forwardDelete" : "delete"); return; }
    if (/^(Arrow|Home$|End$)/.test(k)) return curseur(el, k, maj);
    if (/^Page/.test(k)) return defiler(el, 0, (k === "PageUp" ? -0.9 : 0.9) * innerHeight);
    if (m.text && editable(el)) return inserer({ texte: m.text });
    if (k === " " && !/^(button|summary)$/.test(el.localName) && !/^(checkbox|radio|button|submit)$/.test(el.type)) defiler(el, 0, 0.9 * innerHeight);
  }
  function frappe(m) {
    const el = actif() || document.body;
    const ev = (type, plus = {}) => new KeyboardEvent(type, { key: m.key, code: m.code, keyCode: m.windowsVirtualKeyCode, which: m.windowsVirtualKeyCode, bubbles: true, cancelable: true, composed: true, view: window, ...touches(m.modifiers), ...plus });
    if (m.type === "keyUp") {
      const oui = el.dispatchEvent(ev("keyup"));
      if (oui && m.key === " " && (/^(button|summary)$/.test(el.localName) || /^(checkbox|radio|button|submit)$/.test(el.type))) el.click();
      return;
    }
    if (!el.dispatchEvent(ev("keydown"))) return;
    if (m.text) { const c = m.text.charCodeAt(0); if (!el.dispatchEvent(ev("keypress", { keyCode: c, which: c, charCode: c }))) return; }
    return parDefaut(actif() || document.body, m);
  }
  return { geste, frappe, inserer };
};
