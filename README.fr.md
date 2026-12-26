# Extension de navigateur non officielle pour Mistral Vibe

> **Non officielle.** C'est un projet personnel. Il n'est ni fait, ni relu, ni pris en charge par Mistral AI. « Mistral » et « Vibe » appartiennent à leur propriétaire et ne sont cités que pour dire avec quoi l'extension fonctionne.

[English](README.md)

Une extension pour Brave, Chrome et Chromium qui laisse [Mistral Vibe](https://github.com/mistralai/mistral-vibe) lire et piloter les onglets que tu lui confies, à la manière de Claude in Chrome. Tu écris ta demande dans Vibe Desktop, et Vibe ouvre des pages, lit, clique et remplit des formulaires dans ton propre navigateur. Elle est générique : rien n'est réglé pour un site en particulier.

**Liaison locale, modèle distant.** Le serveur MCP et sa liaison avec l'extension tournent sur ton ordinateur. Ce projet n'a pas de serveur à lui, ne demande pas de compte en plus et ne mesure pas l'usage, et tes sessions connectées restent dans ton navigateur. Tout n'est pas local pour autant : ce que Vibe lit (texte des pages, captures d'écran) est envoyé au fournisseur d'IA réglé dans Vibe, Mistral AI par défaut, car c'est là que tourne le modèle. Détails dans [Confidentialité](PRIVACY.fr.md).

**État : prototype.** Elle a servi sur un seul PC Windows avec Vibe Desktop. Les essais automatiques n'ont tourné pour l'instant que sous Linux, avec un modèle simulé. Lis [Sécurité](SECURITY.fr.md) et [Confidentialité](PRIVACY.fr.md) avant de t'en servir.

## Installer sous Windows

Il faut [Node.js](https://nodejs.org) (version LTS) et Vibe Desktop, ouvert au moins une fois. La ligne de commande de Vibe n'est pas nécessaire.

1. Télécharge le code (**Code > Download ZIP**), décompresse-le et double-clique sur `installer.bat`. Aucun droit d'administrateur n'est nécessaire.
2. Dans Brave, ouvre `brave://extensions` et active le **Mode développeur**. Dans Chrome, l'adresse est `chrome://extensions`.
3. Clique sur **Charger l'extension non empaquetée** et colle le chemin affiché par l'installateur (`%LOCALAPPDATA%\PiloteVibe\extension`).
4. Clique sur l'icône verte de l'extension, ou fais Alt+Maj+V.
5. Ferme complètement Vibe Desktop, puis rouvre-le.

L'installateur ajoute l'entrée `navigateur` à `%USERPROFILE%\.vibe\config.toml`. L'ancien fichier est gardé à côté, sous le nom `config.toml.avant-pilote-vibe`.

Sous Linux, lance `node installer.js` à la place de l'étape 1.

## Utiliser

- **Depuis Vibe Desktop** : ouvre une session **Code** locale (pas une session cloud) et demande par exemple « Avec le navigateur, ouvre wikipedia.org et résume la page d'accueil ». Vibe garde ses outils habituels et ses propres demandes d'accord. Le panneau de l'extension montre ce qu'il fait et sert à autoriser ou arrêter.
- **Depuis le panneau**, seulement si la ligne de commande de Vibe est aussi installée et connectée : ouvre un site et écris ta demande. Dans ce mode, Vibe n'a ni terminal ni accès aux fichiers, sauf un fichier que tu acceptes d'envoyer à un site.
- **Depuis un terminal** : lance `vibe` et demande-lui d'utiliser le navigateur. Vibe garde ses outils habituels et ses propres demandes d'accord.

Vibe ne voit que les onglets du groupe vert « Vibe ». Le bandeau « a commencé à déboguer ce navigateur » est normal : c'est ce qui permet de vrais clics. L'annuler arrête Vibe.

L'interface est en français si le navigateur est en français, en anglais sinon.

## Ce qui est protégé

- Chaque nouveau site demande ton accord.
- Acheter, envoyer, publier, supprimer et les actions semblables demandent une confirmation. La détection repose sur le texte des boutons en français et en anglais et sur le nom des icônes : **elle peut en manquer**. Le réglage « Autorisé, sans confirmation » d'un site la désactive sur ce site.
- Déposer un fichier, exécuter du code, coller ton presse-papiers et remplir un champ bancaire demandent toujours une confirmation.
- Vibe n'écrit jamais dans un champ de mot de passe.
- Une page piégée peut tenter d'influencer le modèle. N'utilise pas ce prototype sur ta banque ni sur un compte sensible, et garde un profil de navigateur à part.

La suite est dans [SECURITY.fr.md](SECURITY.fr.md).

## Désinstaller

Lance `desinstaller.bat` (sous Linux, `node installer.js --desinstaller`), puis retire l'extension dans `brave://extensions`.

## Aide et contributions

- Quelque chose ne marche pas : [ouvre une issue](https://github.com/dis-bzh/browser-extension-for-mistral-vibe/issues/new/choose).
- Une question ou une idée : [lance une discussion](https://github.com/dis-bzh/browser-extension-for-mistral-vibe/discussions).
- Une correction : lis [CONTRIBUTING.fr.md](CONTRIBUTING.fr.md) et ouvre une pull request.
- Une faille de sécurité : n'ouvre pas d'issue, suis [SECURITY.fr.md](SECURITY.fr.md).

Le français et l'anglais sont tous deux bienvenus. Les changements sont listés dans [CHANGELOG.md](CHANGELOG.md), en anglais.

## Licence

[Apache 2.0](LICENSE)
