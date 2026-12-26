"use strict";
// Assemble la version Firefox (ordinateur et Android) : les fichiers communs de extension/, puis ceux de firefox/ par-dessus.
const fs = require("fs"), path = require("path");
module.exports = (sortie = path.join(__dirname, "dist", "firefox")) => {
  fs.rmSync(sortie, { recursive: true, force: true });
  for (const d of ["extension", "firefox"]) fs.cpSync(path.join(__dirname, d), sortie, { recursive: true });
  const { OUTILS, CONSIGNES } = require("./pont/outils-liste");
  fs.writeFileSync(path.join(sortie, "outils-liste.js"), `// Écrit par construire.js à partir de pont/outils-liste.js.\nexport const OUTILS = ${JSON.stringify(OUTILS, null, 1)};\nexport const CONSIGNES = ${JSON.stringify(CONSIGNES)};\n`);
  return sortie;
};
if (require.main === module) console.log(module.exports(process.argv[2]));
