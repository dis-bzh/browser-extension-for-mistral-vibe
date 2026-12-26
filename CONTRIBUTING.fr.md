# Contribuer

[English](CONTRIBUTING.md)

Merci de ton aide. Le français et l'anglais sont tous deux bienvenus.

## Problèmes, idées, questions

- **Bug** : [ouvre une issue](https://github.com/dis-bzh/browser-extension-for-mistral-vibe/issues/new/choose) et remplis le formulaire. Masque ce qui est privé dans tes captures et tes journaux.
- **Idée ou question** : [lance une discussion](https://github.com/dis-bzh/browser-extension-for-mistral-vibe/discussions).
- **Faille de sécurité** : jamais en public, voir [SECURITY.fr.md](SECURITY.fr.md).

## Pull requests

1. Pour un gros changement, ouvre d'abord une issue ou une discussion, pour qu'on s'accorde sur la direction.
2. Crée un fork du dépôt, puis une branche à partir de `main`.
3. Garde un seul sujet par pull request, et ajoute ou adapte un essai quand le comportement change.
4. Lance les essais ci-dessous, puis ouvre la pull request et remplis son modèle.

Deux règles guident le projet :

- **Générique.** Aucune correction ni exception pour un site en particulier. Si un site échoue, cherche la cause générale et reproduis-la dans une petite page d'essai, dans `essais/`.
- **Prudent par défaut.** Un changement ne retire pas une autorisation, une confirmation ou un masquage sans le dire clairement.

Ta contribution est publiée sous licence [Apache 2.0](LICENSE), comme le prévoit sa section 5.

## Fonctionnement

```
Vibe <-> pont/serveur-mcp.js <-> pont/relais.js <-> extension/ <-> page web
      MCP                 canal local   native messaging   debugger
```

- `extension/` : `fond.js` (service worker), `outils.js` (outils), `onglets.js` (onglets), `autorisations.js` (autorisations), `page.js` (dans les pages), `panneau.*` (panneau latéral).
- `firefox/` : les fichiers qui remplacent ou complètent `extension/` dans la version Firefox. `node construire.js` l'assemble dans `dist/firefox`.
- `pont/` : le serveur MCP lancé par Vibe et le relais lancé par le navigateur.
- `essais/` : les essais.

Les noms et les commentaires du code sont en français. Les nouveaux peuvent être en anglais. Un texte montré à l'utilisateur passe par `L("English", "Français")`. Un texte destiné au seul modèle est en anglais.

## Essais

Il faut Node.js 22 ou plus et Vibe (`pip install mistral-vibe`). Le modèle est simulé : aucune clé Mistral n'est nécessaire.

```
npm ci
npx playwright install chromium
npm run verifier
npm run essai:installateur
npm run essai:langue
VIBE_EXE=/chemin/vibe npm run essai:outils
VIBE_EXE=/chemin/vibe npm run essai:discussion
VIBE_APP_SERVER=/chemin/vibe-app-server npm run essai:bureau
FIREFOX=/chemin/firefox GECKODRIVER=/chemin/geckodriver npm run essai:firefox
FIREFOX=/chemin/firefox GECKODRIVER=/chemin/geckodriver npm run essai:android
```

`essai:android` imite Firefox pour Android sur un ordinateur : il ne remplace pas un vrai téléphone. Lance les six derniers l'un après l'autre : ils utilisent les mêmes ports.

GitHub Actions est réglé pour les lancer sous Linux et sous Windows à chaque pull request. [Plumber](https://github.com/getplumber/plumber) contrôle aussi les workflows, avec les réglages de `.plumber.yaml`. Pour le lancer sur ton ordinateur :

```
PLUMBER_DISABLE_GITHUB_API=1 plumber analyze
```

Sans l'API de GitHub, les contrôles qui en ont besoin (failles connues, actions archivées) sont sautés.
