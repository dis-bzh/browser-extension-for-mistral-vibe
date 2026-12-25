"use strict";
// Canal privé entre le relais et Vibe : tube nommé sous Windows, socket ailleurs. Aucun port réseau.
const os = require("os"), path = require("path"), fs = require("fs");
// Une fois installé, le dossier est celui qui contient ce fichier : le navigateur ne transmet pas toujours les mêmes variables.
const installe = fs.existsSync(path.join(__dirname, "..", "config.json"));
const dossier = installe ? path.join(__dirname, "..") : process.platform === "win32" ? path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "PiloteVibe") : path.join(os.homedir(), ".pilote-vibe");
exports.dossier = dossier;
exports.tube = process.platform === "win32" ? `\\\\.\\pipe\\pilote-vibe-${os.userInfo().username}` : path.join(dossier, "canal.sock");
exports.config = () => { try { return JSON.parse(fs.readFileSync(path.join(dossier, "config.json"), "utf8")); } catch { return {}; } };
// Découpe un flux en lignes JSON.
exports.lignes = (flux, f) => {
  let t = "";
  flux.setEncoding("utf8");
  flux.on("data", (d) => { t += d; let i; while ((i = t.indexOf("\n")) >= 0) { const l = t.slice(0, i).trim(); t = t.slice(i + 1); if (l) { let o; try { o = JSON.parse(l); } catch { continue; } f(o); } } });
};
