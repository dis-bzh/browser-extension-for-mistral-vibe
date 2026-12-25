// Carte de demande, partagée par le panneau et la petite fenêtre.
export const el = (nom, props = {}, ...enfants) => { const e = Object.assign(document.createElement(nom), props); e.append(...enfants); return e; };
export function carte(d, repondre) {
  const choix = d.genre === "site"
    ? [["Autoriser pour cette session", "session", "fort"], ["Toujours autoriser ce site", "toujours", ""], ["Refuser", "non", ""]]
    : [["Autoriser cette fois", "oui", "fort"], ["Refuser", "non", ""]];
  const c = el("section", { className: "demande" }, el("p", {}, d.genre === "site" ? d.texte : `Vibe veut ${d.texte}.`), el("p", { className: "site" }, `Site : ${d.hote}`));
  if (d.detail) c.append(el("pre", {}, d.detail));
  const b = choix.map(([t, r, k]) => el("button", { className: k, textContent: t, disabled: true, onclick: () => repondre(d.id, r) }));
  c.append(el("div", { className: "choix" }, ...b));
  c.dataset.id = d.id;
  setTimeout(() => b.forEach((x) => { x.disabled = false; }), 500); // évite un clic parti trop vite
  return c;
}
