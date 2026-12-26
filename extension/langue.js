// Textes affichés : français si le navigateur est en français, anglais sinon.
// Ce qui est destiné au modèle seul (résultats et description des outils) est toujours en anglais.
export const FR = chrome.i18n.getUILanguage().startsWith("fr");
export const L = (en, fr) => FR ? fr : en;
// Les pages sont écrites en anglais ; data-fr, data-fr-label et data-fr-placeholder donnent le français.
export function traduirePage() {
  document.documentElement.lang = FR ? "fr" : "en";
  if (!FR) return;
  for (const e of document.querySelectorAll("[data-fr]")) e.textContent = e.dataset.fr;
  for (const e of document.querySelectorAll("[data-fr-label]")) e.ariaLabel = e.dataset.frLabel;
  for (const e of document.querySelectorAll("[data-fr-placeholder]")) e.placeholder = e.dataset.frPlaceholder;
}
