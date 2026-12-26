# Sécurité

[English](SECURITY.md)

## Signaler une faille

**N'ouvre pas d'issue publique**, s'il te plaît. Utilise [Report a vulnerability](https://github.com/dis-bzh/browser-extension-for-mistral-vibe/security/advisories/new) (onglet **Security** du dépôt) : seul le mainteneur voit ton message. Si cette page n'est pas disponible, ouvre une issue qui demande seulement un contact privé, sans aucun détail.

Indique ta version, ce qu'un attaquant peut faire et comment le reproduire. C'est un projet personnel, tenu sur du temps libre : il n'y a ni délai de réponse garanti ni récompense. Seule la dernière version reçoit des corrections.

## Risques connus

Cette extension donne à un modèle de langage le contrôle d'un vrai navigateur, avec tes comptes connectés. À savoir avant de l'installer :

- **Droits étendus.** L'extension demande l'accès à tous les sites et à l'interface de débogage du navigateur, nécessaire pour de vrais clics et des captures. Son code se limite aux onglets du groupe « Vibe » et aux sites que tu as autorisés.
- **Une page peut mentir au modèle.** Le texte d'une page peut contenir des consignes destinées au modèle (injection). Le contenu des pages est signalé comme non fiable, mais aucun signalement n'est sûr à 100 %.
- **Des confirmations peuvent manquer.** Les boutons sensibles sont reconnus à leur texte français ou anglais et au nom de leur icône. Un bouton dans une autre langue, ou à l'icône peu claire, peut être cliqué sans confirmation. « Autorisé, sans confirmation » désactive ce contrôle pour un site.
- **Les autres programmes de ton compte.** Le navigateur et Vibe se parlent par un canal local (canal nommé sous Windows, fichier socket ailleurs), sans mot de passe. Un programme déjà lancé sous ton compte pourrait y envoyer des commandes. Les autorisations de site et les confirmations s'appliquent quand même.
- **Les autres outils de Vibe.** Depuis Vibe Desktop ou un terminal, Vibe garde ses outils habituels (fichiers, commandes) avec ses propres demandes d'accord. Une page piégée pourrait tenter de les lui faire utiliser. Seule la discussion dans le panneau de l'extension s'en passe.

## Bon usage

Prends un profil de navigateur à part, sans ta banque ni ta messagerie principale. Autorise les sites pour la session seulement, lis chaque confirmation, et appuie sur **Arrêter** dès que quelque chose semble anormal.
