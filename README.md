# Pilote pour Vibe (non officiel)

Extension pour Brave, Chrome et Chromium. Elle laisse Mistral Vibe lire et piloter les onglets que tu lui confies, à la manière de Claude in Chrome. Projet personnel, sans lien avec Mistral AI.

## Installer sous Windows

Il faut [Node.js](https://nodejs.org) (version LTS) et Vibe Desktop, ouvert au moins une fois. La ligne de commande de Vibe n'est pas nécessaire.

1. Décompresse l'archive et double-clique sur `installer.bat`. Aucun droit d'administrateur n'est nécessaire.
2. Dans Brave, ouvre `brave://extensions` et active le **Mode développeur**.
3. Clique sur **Charger l'extension non empaquetée** et colle le chemin affiché par l'installateur (`%LOCALAPPDATA%\PiloteVibe\extension`).
4. Clique sur l'icône verte de l'extension, ou fais Alt+Maj+V.
5. Ferme complètement Vibe Desktop, puis rouvre-le.

L'installateur ajoute l'entrée `navigateur` à `%USERPROFILE%\.vibe\config.toml`. L'ancien fichier est gardé à côté, sous le nom `config.toml.avant-pilote-vibe`.

## Utiliser

- **Depuis Vibe Desktop** : ouvre une session **Code** locale (pas une session cloud) et demande par exemple « Avec le navigateur, ouvre wikipedia.org et résume la page d'accueil ». Vibe garde ses outils habituels et ses propres demandes d'accord. Le panneau de l'extension montre ce qu'il fait et sert à autoriser ou arrêter.
- **Depuis le panneau**, seulement si la ligne de commande de Vibe est aussi installée et connectée : ouvre un site et écris ta demande. Dans ce mode, Vibe n'a ni terminal ni accès aux fichiers, sauf un fichier que tu acceptes d'envoyer à un site.
- **Depuis un terminal** : lance `vibe` et demande-lui d'utiliser le navigateur. Vibe garde alors ses outils habituels et ses propres demandes d'accord.

Vibe ne voit que les onglets du groupe vert « Vibe ». Le bandeau « a commencé à déboguer ce navigateur » est normal : c'est ce qui permet de vrais clics. L'annuler arrête Vibe.

## Ce qui est protégé

- Chaque nouveau site demande ton accord.
- Acheter, envoyer, publier, supprimer et les actions semblables demandent une confirmation. La détection repose sur le texte des boutons en français et en anglais : elle peut en manquer, surtout sur une icône ou dans une autre langue.
- Déposer un fichier, exécuter du code, coller ton presse-papiers et remplir un champ bancaire demandent toujours une confirmation.
- Vibe ne saisit jamais de mot de passe.
- Un site piégé peut tenter d'influencer le modèle. N'utilise pas ce prototype sur ta banque ni sur un compte sensible, et garde un profil Brave à part.

Le contenu des pages lues est envoyé à Mistral par Vibe.

## Désinstaller

Lance `desinstaller.bat`, puis retire l'extension dans `brave://extensions`.

## Essais

Il faut Node.js 22 ou plus et Vibe (`pip install mistral-vibe`). Le modèle est simulé : aucune clé Mistral n'est nécessaire.

```
npm ci
npx playwright install chromium
npm run verifier
npm run essai:installateur
VIBE_EXE=/chemin/vibe npm run essai:outils
VIBE_EXE=/chemin/vibe npm run essai:discussion
VIBE_APP_SERVER=/chemin/vibe-app-server npm run essai:bureau
```

GitHub Actions lance ces essais sous Linux et sous Windows à chaque envoi, puis prépare `pilote-vibe.zip`.

### Sécurité de la CI

[Plumber](https://github.com/getplumber/plumber) contrôle les workflows à chaque envoi et bloque l'archive au moindre défaut. Ses réglages sont dans `.plumber.yaml`. Pour le lancer sur ton ordinateur, sans GitHub Actions :

```
PLUMBER_DISABLE_GITHUB_API=1 plumber analyze
```

Sans l'API de GitHub, les contrôles qui en ont besoin (failles connues, actions archivées) sont sautés. Avec `gh auth login` et sans cette variable, ils sont faits aussi.
