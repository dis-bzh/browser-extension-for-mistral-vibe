// Carte de demande, partagée par le panneau et la petite fenêtre.
import { L } from "./langue.js";
export const el = (nom, props = {}, ...enfants) => { const e = Object.assign(document.createElement(nom), props); e.append(...enfants); return e; };
export function carte(d, repondre) {
  const choix = d.genre === "site"
    ? [[L("Allow for this session", "Autoriser pour cette session"), "session", "fort"], [L("Always allow this site", "Toujours autoriser ce site"), "toujours", ""], [L("Deny", "Refuser"), "non", ""]]
    : [[L("Allow this time", "Autoriser cette fois"), "oui", "fort"], [L("Deny", "Refuser"), "non", ""]];
  const c = el("section", { className: "demande" }, el("p", {}, d.genre === "site" ? d.texte : L(`Vibe wants to ${d.texte}.`, `Vibe veut ${d.texte}.`)), el("p", { className: "site" }, L(`Site: ${d.hote}`, `Site : ${d.hote}`)));
  if (d.detail) c.append(el("pre", {}, d.detail));
  const b = choix.map(([t, r, k]) => el("button", { className: k, textContent: t, disabled: true, onclick: () => repondre(d.id, r) }));
  c.append(el("div", { className: "choix" }, ...b));
  c.dataset.id = d.id;
  setTimeout(() => b.forEach((x) => { x.disabled = false; }), 500); // évite un clic parti trop vite
  return c;
}
