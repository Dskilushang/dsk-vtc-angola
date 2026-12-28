# DSK VTC ANGOLA — Point d'entrée du projet

## Document de référence

**Lire en premier :** [04_CAHIER_DES_CHARGES_CONSOLIDE.md](04_CAHIER_DES_CHARGES_CONSOLIDE.md)

Ce document consolide les décisions métier validées le 28 décembre 2026. En cas de contradiction, il prévaut sur les anciennes spécifications 01, 02 et 03.

## Ordre de lecture

1. `docs/04_CAHIER_DES_CHARGES_CONSOLIDE.md` — référence produit et technique actuelle.
2. `docs/00_PREMIERE_LECTURE.md` — ce point d'entrée et les consignes de gouvernance.
3. `docs/01_cahier_des_charges.md`, `docs/02_design_et_contrat.md`, `docs/03_cahier_des_charges_technique.md` — documents historiques à consulter uniquement pour comprendre le socle initial ; leurs choix commerciaux, périmètres et certaines exigences techniques sont obsolètes lorsqu'ils contredisent le document 04.
4. `README.md`, `.env.example`, `docker-compose.yml` — environnement de développement.
5. `database/` et `backend/` — schéma et implémentation actuelle.
6. `mobile_flutter/` — maquette Flutter existante ; ne pas la considérer comme une application de production.

## État du dépôt vérifié le 28 décembre 2026

- Dépôt : `Dskilushang/dsk-vtc-angola`.
- Branche de développement unique : `main`.
- Révision avant consolidation : `1df16e112342f7ba5d974093528e27940cc2e699`.
- La consolidation métier a été ajoutée dans le commit `2c4269480ea1128aaebd83256910cdafa502b27e`.
- La branche `main` est la seule branche distante constatée lors de cette vérification.

Ces informations décrivent le dépôt à la date de vérification et doivent être actualisées avant une nouvelle livraison.

## Règles de gouvernance

- Travailler uniquement sur `main`.
- Ne créer aucune branche secondaire et ne proposer aucun flux de livraison par pull request.
- Inspecter le code et les tests avant toute modification.
- Ne jamais committer `.env`, clés API, mots de passe, documents KYC ou données personnelles réelles.
- Chaque livraison doit mentionner les fichiers modifiés, le commit, les tests réellement exécutés et les limites non vérifiées.
- Un build vert ou une maquette ne prouve pas qu'un parcours métier fonctionne en production.

## Démarrage développeur

Les commandes d'installation et de lancement figurent dans `README.md`. Les exécuter dans un environnement de développement adapté ; ne pas utiliser de données de production pour les tests.

## Rappel sur l'état fonctionnel

La présence d'un dossier, d'un service ou d'une table ne signifie pas que le module est complet. Avant de déclarer une fonction opérationnelle, vérifier :
- ses routes et permissions ;
- sa persistance et ses contraintes ;
- son intégration à l'application concernée ;
- les tests unitaires, d'intégration et de bout en bout ;
- son comportement sur une infrastructure réellement configurée.

**Le cahier des charges consolidé décrit la cible. Il ne constitue pas une preuve que les fonctions listées sont déjà implémentées.**
