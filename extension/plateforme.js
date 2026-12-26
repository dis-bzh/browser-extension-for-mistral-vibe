// Ce qui change d'un navigateur à l'autre. Ici Chromium ; firefox/plateforme.js remplace ce fichier dans la version Firefox.
export const FICHIERS_PAGE = ["page.js"];
export const direct = null; // discussion avec l'API Mistral sans Vibe : Firefox seulement
export async function panneauAffiche() {
  const c = await chrome.runtime.getContexts({ contextTypes: ["SIDE_PANEL"] }).catch(() => []);
  const f = await chrome.windows.getLastFocused().catch(() => null);
  return !c.length || !f || c.some((x) => x.windowId === f.id);
}
export function preparerBouton() {
  if (chrome.sidePanel) chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
  else chrome.action.onClicked.addListener(() => chrome.windows.create({ type: "popup", url: "panneau.html", width: 420, height: 720 }));
}
export function finDiscussion() {}
