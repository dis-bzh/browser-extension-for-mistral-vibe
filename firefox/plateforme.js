// Ce qui change sous Firefox, sur ordinateur et sur Android. Remplace extension/plateforme.js.
import { L } from "./langue.js";
export const FICHIERS_PAGE = ["gestes.js", "page.js"];
export * as direct from "./mistral.js";

// Le panneau est une barre latérale sur ordinateur et une fenêtre surgissante sur Android : ouvert, il est sous les yeux.
export const panneauAffiche = async (ports) => ports.some((p) => !p.cache);
export function preparerBouton() {
  if (!chrome.sidebarAction) return; // Android garde la fenêtre surgissante du manifeste
  chrome.action.setPopup({ popup: "" });
  chrome.action.onClicked.addListener(() => chrome.sidebarAction.toggle());
}
export function finDiscussion(texte) {
  chrome.notifications?.create("fin", { type: "basic", iconUrl: "icone128.png", title: L("Vibe has finished", "Vibe a terminé"), message: texte.replace(/[*`]/g, "").slice(0, 200) }).catch(() => {});
}
chrome.notifications?.onClicked.addListener(async (id) => {
  if (id !== "fin") return;
  chrome.notifications.clear(id);
  const url = chrome.runtime.getURL("panneau.html"), [t] = await chrome.tabs.query({ url });
  if (t) chrome.tabs.update(t.id, { active: true }); else chrome.tabs.create({ url });
});
