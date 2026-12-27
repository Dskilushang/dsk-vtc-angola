# Plateforme SaaS VTC & Transport Multi-Modal (Marque Blanche — Angola)

Socle de démarrage pour une plateforme VTC multi-propriétaires (multi-tenant)
conçue pour Luanda et les trajets interprovinciaux en Angola.

## Démarrage rapide (pour le développeur)
1. Copier `.env.example` vers `.env` et renseigner les secrets.
2. Lancer PostgreSQL + PostGIS et Redis : `docker compose up -d`
3. Donner un mot de passe à l'utilisateur de l'API (une seule fois) :
   `docker exec -it vtc_angola_postgis psql -U vtc_admin -d vtc_angola_prod -c "ALTER ROLE vtc_app LOGIN PASSWORD 'MOT_DE_PASSE_FORT';"`
4. Dans `.env`, mettre `DB_USER=vtc_app` et `DB_PASSWORD=MOT_DE_PASSE_FORT`.
   **Important :** l'API ne doit jamais se connecter avec `vtc_admin` (superutilisateur) :
   PostgreSQL ne applique pas le RLS à un superutilisateur, donc l'isolation entre Proprios serait nulle.
5. Installer et lancer le serveur : `cd backend && npm install && npm test && npm run start:dev`

## Tests
- Tests unitaires (tarifs, OTP, règlement) : `cd backend && npm test`
- Tests d'isolation SQL (RLS, portefeuille plateforme, journal immuable) :
  `psql -U vtc_admin -d vtc_angola_prod -f database/tests/rls_tests.sql`
  (le test se termine par une erreur `ROLLBACK_TEST` volontaire : il annule ses propres données).

## Rôles de base de données
- `vtc_app` : utilisé par l'API. Ni superutilisateur, ni BYPASSRLS.
- `vtc_settlement` : propriétaire de la fonction `credit_platform_commission` (seule voie d'écriture sur le portefeuille de la plateforme). Sans connexion.
