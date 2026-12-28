# Extension de navigateur non officielle pour Mistral Vibe

[English](README.md)

**Laisse [Mistral Vibe](https://github.com/mistralai/mistral-vibe) se servir de ton propre navigateur** : il ouvre des pages, lit, clique et remplit des formulaires dans Brave, Chrome ou Chromium, à partir d'une demande écrite dans Vibe Desktop.

> **Non officielle** : projet personnel, sans lien avec Mistral AI. **Prototype** : utilisé sur un seul PC Windows pour l'instant.

## Points forts

- 🖥️ **Marche depuis Vibe Desktop.** Pas besoin de ligne de commande.
- 🔑 **Ton navigateur, tes sessions.** Vibe agit sur les sites où tu es déjà connecté, sans tes mots de passe.
- ✋ **Tu gardes la main.** Chaque nouveau site demande ton accord, les actions sensibles demandent une confirmation, et un clic sur Arrêter stoppe Vibe.
- 👁️ **Seulement les onglets confiés.** Vibe voit le groupe d'onglets vert « Vibe », rien d'autre.
- 🔌 **Serveur MCP local.** La liaison entre Vibe et le navigateur tourne sur ton ordinateur : ni serveur tiers, ni compte en plus, ni mesure d'usage.
- 🌍 **Tous les sites.** Rien n'est réglé pour un site en particulier.

**Tout n'est pas local** : ce que Vibe lit (texte des pages, captures d'écran) part chez le fournisseur d'IA réglé dans Vibe, Mistral AI par défaut. Voir [Confidentialité](PRIVACY.fr.md).

## Installer sous Windows

Il faut [Node.js](https://nodejs.org) (LTS) et Vibe Desktop, ouvert au moins une fois.

1. **Code > Download ZIP**, décompresse, puis double-clique sur `installer.bat`.
2. Ouvre `brave://extensions` (ou `chrome://extensions`) et active le **Mode développeur**.
3. Clique sur **Charger l'extension non empaquetée** et choisis `%LOCALAPPDATA%\PiloteVibe\extension`.
4. Ferme complètement Vibe Desktop, puis rouvre-le.

L'installateur ajoute une entrée `navigateur` au `config.toml` de Vibe et garde une copie de l'ancien. Sous Linux, lance `node installer.js` pour l'étape 1 ; il affiche le dossier à choisir.

## Firefox, sur ordinateur ou Android (expérimental)

Deux façons de s'en servir : avec **ta propre [clé API Mistral](https://console.mistral.ai)**, sans Vibe ni ordinateur (la seule possible sur Android), ou avec **Vibe Desktop** sur un ordinateur.

- **Essayer sur ordinateur :** lance `node construire.js`, ouvre `about:debugging#/runtime/this-firefox`, clique sur **Charger un module complémentaire temporaire** et choisis `dist/firefox/manifest.json`. Firefox le retire à sa fermeture.
- **Android et installation durable** demandent un fichier signé par Mozilla.

Ajoute la clé dans le panneau, sous **Réglages**, ou appuie sur **Relier** au même endroit pour passer par Vibe Desktop (lance d'abord `installer.bat`). Un seul navigateur à la fois peut être relié à Vibe Desktop.

Firefox ne laisse pas les extensions faire de vrais clics : ils sont simulés, et certains sites peuvent les ignorer. La console des pages n'est pas lisible. **Pas encore essayé sur un vrai téléphone ni sous Windows.**

## Utiliser

Dans Vibe Desktop, ouvre une session **Code** locale (pas cloud) et demande :

> Avec le navigateur, ouvre wikipedia.org et résume la page d'accueil.

Clique sur l'icône de l'extension (ou Alt+Maj+V) pour suivre, autoriser ou arrêter. Le bandeau « a commencé à déboguer ce navigateur » est normal ; l'annuler arrête Vibe.

Si la ligne de commande de Vibe est installée, tu peux aussi faire ta demande depuis un terminal ou le panneau de l'extension.

## Limites

- Les actions sensibles sont reconnues au texte des boutons, en français et en anglais, et au nom des icônes : **certaines peuvent passer**.
- Une page piégée peut tenter d'influencer le modèle. Prends un profil de navigateur à part, sans ta banque ni tes comptes sensibles.

Lis [Sécurité](SECURITY.fr.md) avant de commencer.

## Aide et contributions

[Signaler un bug](https://github.com/dis-bzh/browser-extension-for-mistral-vibe/issues/new/choose) · [Question ou idée](https://github.com/dis-bzh/browser-extension-for-mistral-vibe/discussions) · [Contribuer](CONTRIBUTING.fr.md) · [Signaler une faille](SECURITY.fr.md) · [Versions](CHANGELOG.md)

Pour désinstaller, lance `desinstaller.bat` (Linux : `node installer.js --desinstaller`), puis retire l'extension du navigateur.

Licence : [Apache 2.0](LICENSE)
