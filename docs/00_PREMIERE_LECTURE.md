# 00 — PREMIÈRE LECTURE (passation au développeur)

Ce fichier est le point d'entrée. Lis-le en premier, puis suis l'ordre ci-dessous.

## 1. Ordre de lecture (environ 2 heures)

| # | Fichier | Pourquoi le lire |
|---|---|---|
| 1 | `docs/01_cahier_des_charges.md` | Ce qu'on construit, pour qui, les 5 rôles, les règles métier. |
| 2 | `docs/02_design_et_contrat.md` | Marque blanche : chaque opérateur (« Proprio ») a son appli et ses couleurs. Modèle commercial. |
| 3 | `docs/03_cahier_des_charges_technique.md` | **Le document de référence technique** : pile imposée, modules, API, sprints et critères de recette. |
| 4 | `README.md` | Démarrage pas à pas. |
| 5 | `docker-compose.yml` + `.env.example` | Lancer la base et Redis en local. |
| 6 | `database/01_init_schema.sql` | La structure des données et l'isolation entre Proprios (RLS). |
| 7 | `backend/src/main.ts`, `backend/src/app.module.ts` | Le point d'entrée du serveur et le câblage des modules. |
| 8 | `backend/src/common/` | Connexion à la base avec le contexte du Proprio (`db.ts`), variables d'environnement. |
| 9 | `backend/src/modules/auth/` | Connexion par SMS (OTP) et jetons. |
| 10 | `backend/src/modules/pricing/` | Calcul des tarifs (fonction pure, facile à lire). |
| 11 | `backend/src/modules/wallet/` | Règlement de la commission en espèces. Le plus sensible : à relire attentivement. |
| 12 | `backend/src/modules/dispatch/` et `rides/rides.gateway.ts` | Position des chauffeurs et temps réel (incomplet, voir section 3). |
| 13 | `backend/src/**/*.spec.ts` et `database/tests/rls_tests.sql` | Les tests : ce qui est garanti aujourd'hui. |
| 14 | `.github/workflows/ci.yml` | Vérifications automatiques à chaque envoi de code. |
| 15 | `mobile_flutter/` | Maquette de l'appli passager (pas encore une vraie application). |

## 2. Mise en place sur GitHub (première fois)

```bash
# 1. Dézipper projet_vtc_angola.zip, puis à la racine du projet :
git init -b main
git add .
git commit -m "Socle initial : structure, auth OTP, tarifs, portefeuille, tests"

# 2. Créer un dépôt PRIVÉ sur GitHub (vide), puis :
git remote add origin git@github.com:ORGANISATION/vtc-angola.git
git push -u origin main

# 3. Créer la branche de travail
git checkout -b develop && git push -u origin develop
```

**Ne jamais committer le fichier `.env`** (il contient les secrets). Le `.gitignore` le bloque déjà.

Ensuite, la CI (GitHub Actions) lance le build et les tests à chaque envoi.

## 3. État du projet (à lire avant de coder)

### Fait et testé
- Structure du projet (backend NestJS, base PostgreSQL, Flutter passager).
- Connexion par code SMS : code haché, 3 tentatives max, 3 SMS max par 15 minutes. Testé avec un faux Redis.
- Jetons d'accès (15 min) et de session (30 jours, haché, rotation). Testé sur une vraie base PostgreSQL.
- Calcul des tarifs : recommandé, plancher (-20 %), plafond (x3), arrondi à 50 Kz. Testé.
- Règlement de la commission en espèces : débit chauffeur, crédit Proprio, crédit plateforme, une seule fois. Testé sur une vraie base.
- Isolation entre Proprios (RLS) : 18 tests SQL passés sur PostgreSQL 19.
- Journal des mouvements immuable (aucune modification possible).

### Non fait ou incomplet
- **Application chauffeur Flutter** : absente.
- **Tableau de bord web (Next.js)** : absent.
- **Événements temps réel** : `ride:subscribe`, `ride:new_request`, `ride:assigned`, `ride:status_changed` manquent. Les offres de prix ne sont ni enregistrées ni expirées.
- **Filtres de dispatch** : `is_busy`, KYC approuvé, solde minimum, filtre chauffeuse femme ne sont pas encore appliqués.
- **Configuration du Proprio** : `GET /api/v1/public/tenant-config` renvoie une valeur fixe, pas celle de la base.
- **Routes de course** : estimation (`/rides/estimate`), création, changement d'état, règlement : pas encore exposés en HTTP.
- **Fournisseur SMS réel** : non choisi. Le mode test affiche le code dans les journaux et est interdit en production.
- **Paiements électroniques** (Multicaixa Express, Unitel Money) : non commencés.
- **SOS, notifications push, KYC documents (S3)** : non commencés.
- **PostGIS** : le schéma le demande, mais il n'a pas été testé avec (les tests ont utilisé une version simplifiée des colonnes géographiques).
- **Redis** : le code de dispatch n'a jamais été exécuté contre un vrai Redis.

### Décisions déjà prises
- Le portefeuille de la plateforme n'est modifiable que par la fonction SQL `credit_platform_commission`.
- L'API se connecte avec le rôle `vtc_app`, jamais avec `vtc_admin` (superutilisateur, RLS contourné).
- Le tenant technique `platform` porte le portefeuille de l'Éditeur et ne peut pas se connecter.

## 4. Premières tâches suggérées

1. Lancer `docker compose up -d`, puis `npm test` dans `backend/` : vérifier que tout passe.
2. Lancer `psql -f database/tests/rls_tests.sql` sur la base locale : vérifier les 18 tests d'isolation.
3. Brancher les routes HTTP : estimation, création de course, règlement (en s'appuyant sur les modules existants).
4. Tester l'ensemble avec un vrai Redis et une vraie base (c'est la première validation de bout en bout).
5. Choisir le fournisseur SMS et remplacer le mode test.
