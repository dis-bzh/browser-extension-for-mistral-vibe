# Confidentialité

[English](PRIVACY.md)

**Ce qui quitte ton ordinateur.** Quand Vibe utilise le navigateur, ce qu'il lit part chez le fournisseur du modèle réglé dans Vibe, Mistral AI par défaut : texte et structure des pages, captures d'écran, titres et adresses des onglets, messages de la console et adresses des requêtes réseau. Cela peut contenir des informations privées affichées dans la page. Ce que le fournisseur en fait dépend de ton compte Vibe et de ses conditions, pas de cette extension.

**Firefox avec ta propre clé.** L'extension envoie alors les mêmes données directement à `api.mistral.ai`, selon les conditions de ton compte API Mistral. Mistral indique que les requêtes faites avec son offre gratuite Experiment [peuvent servir à l'entraînement](https://help.mistral.ai/en/articles/455206-how-can-i-try-the-api-for-free-with-the-experiment-plan). La clé est gardée dans le stockage de l'extension, sans chiffrement, jusqu'à ce que tu l'effaces dans les **Réglages**.

**Ce qui est masqué.** Quand Vibe lit la structure d'une page, le contenu des champs de mot de passe et des champs bancaires reconnus est remplacé par une mention. Cela ne couvre ni les captures d'écran ni un secret affiché comme du texte ordinaire.

**Ce que ce projet collecte.** Rien. L'extension et son relais local n'ont ni serveur, ni mesure d'audience, ni publicité. Le mainteneur ne reçoit aucune donnée.

**Ce qui reste sur ton ordinateur.**

- Les sites que tu as choisi de toujours autoriser ou de bloquer, dans le stockage de l'extension. Tu peux les changer ou les oublier dans le panneau, sous **Sites**.
- L'activité affichée dans le panneau (200 lignes au plus) et les autorisations données pour la session, dans un stockage que le navigateur vide à sa fermeture.
- Le fichier de réglages de Vibe, où l'installateur ajoute une entrée, et une copie de l'ancienne version.
- Vibe garde son propre historique de conversations, qui peut contenir du texte de pages. Cela dépend de ses réglages, pas de cette extension.

**Ce que Vibe peut voir.** Seulement les onglets du groupe « Vibe », et seulement sur les sites que tu as autorisés. Il voit les titres et les adresses des onglets de ce groupe.
