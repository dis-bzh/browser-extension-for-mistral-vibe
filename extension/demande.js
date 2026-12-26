import { carte } from "./carte.js";
import { traduirePage } from "./langue.js";
traduirePage();
const id = +new URLSearchParams(location.search).get("id"), port = chrome.runtime.connect({ name: "demande" });
let montre = false;
port.onMessage.addListener((e) => {
  const d = e.demandes.find((x) => x.id === id);
  if (!d) return window.close();
  if (!montre) { montre = true; document.querySelector("#demandes").append(carte(d, (i, reponse) => port.postMessage({ c: "repondre", id: i, reponse }))); }
});
