# CAHIER DES CHARGES TECHNIQUE (CCT) — PRODUCTION v1.0

**Projet :** Plateforme SaaS VTC, Kupapata & Transport Multi-Modal en Marque Blanche

**Zone de déploiement :** Luanda (Phase 1) → 18 Provinces d'Angola / Interprovincial (Phase 2)

**Destinataires :** Lead Technique / CTO, Équipe Backend, Équipe Mobile Flutter, DevOps, QA

**Rôle du Commanditaire :** Product Owner & Superviseur (validation par livrables et recette)

---

## 1. PILE TECHNOLOGIQUE IMPOSÉE & JUSTIFICATIONS

Aucune déviation majeure de cette pile n'est autorisée sans validation écrite.

### 1.1 Backend & Temps Réel

- **Langage & Framework :** TypeScript 5+ / NestJS 10+ (architecture modulaire).
- **Temps réel :** Socket.io + @socket.io/redis-adapter (indispensable pour permettre le scaling horizontal sur plusieurs instances).
- **Files de tâches :** BullMQ (basé sur Redis) pour : expiration des offres de négociation, élargissement progressif du rayon de recherche, déclenchement des trajets interprovinciaux programmés, envoi asynchrone des SMS/Push et génération de rapports.

### 1.2 Persistance & Cache

- **Base relationnelle :** PostgreSQL 15+ avec extensions `postgis`, `uuid-ossp`, `pgcrypto`.
- **Cache & Géospatial :** Redis 7+ (structures GEO, HASH, Pub/Sub, TTL).
- **Stockage fichiers :** AWS S3 privé (accès uniquement par URL pré-signées expirant en 5 minutes pour les documents KYC : BI, Carta, Livrete).

### 1.3 Applications Mobiles & Web Admin

- **Mobile Passager :** Flutter 3.x (Android APK/AAB + iOS IPA — code séparé de l'app Chauffeur avec package commun interne pour DTO/thème).
- **Mobile Chauffeur :** Flutter 3.x (optimisé Android 8+ à 14+, gestion service GPS en arrière-plan / Foreground Service).
- **Web Admin & Super :** Next.js (React + TypeScript + Tailwind CSS + Leaflet/Mapbox).

### 1.4 Cartographie & Routage (Maîtrise des coûts Kwanza/USD)

- **Calcul d'itinéraires :** OSRM (Open Source Routing Machine) auto-hébergé sur EC2/ECS avec la carte OpenStreetMap de l'Angola (mise à jour mensuelle), couplé à un fallback Mapbox Directions API si besoin.
- **Géocodage local :** Base interne de Points d'Intérêt (POI) de Luanda et provinces (marchés, hôpitaux, centralités, ronds-points) pour pallier l'absence de numérotation de rues fiable.

### 1.5 Infrastructure Cloud (Contrainte Angola)

- **Région principale :** AWS São Paulo (`sa-east-1`), reliée à l'Angola via le câble sous-marin SACS (latence cible API < 180 ms depuis Luanda).
- **Conteneurisation :** Docker + AWS ECS Fargate (ou EKS/EC2 managé).
- **CDN & Pare-feu :** Cloudflare (WAF, protection DDoS, cache des tuiles/logos).

---

## 2. ARCHITECTURE MULTI-TENANT & ISOLATION STRICTE (CŒUR SAAS)

La plateforme sert simultanément plusieurs opérateurs (« Proprios » / Tenants) sur une infrastructure mutualisée, avec étanchéité absolue des données.

### 2.1 Résolution du Tenant

Chaque client (App mobile ou Panel Web) s'identifie via :

- Sous-domaine dédié (`proprio-a.plateforme.ao`) ou
- `tenant_id` (UUID) signé dans le payload du jeton JWT (pour les requêtes authentifiées, le `tenant_id` du JWT fait toujours foi sur le header client).

### 2.2 Sécurité à 3 Niveaux (Défense en profondeur)

**1. Niveau Base de Données (PostgreSQL Row-Level Security - RLS) :**

- Chaque table métier porte une colonne `tenant_id UUID NOT NULL`.
- Un intercepteur global exécute en début de chaque transaction SQL : `SELECT set_config('app.current_tenant_id', $1, true);`
- Les politiques RLS bloquent tout `SELECT/INSERT/UPDATE/DELETE` hors tenant.
- Un rôle applicatif distinct (sans privilège `BYPASSRLS`) est utilisé par l'API.

**2. Niveau Redis :**

- Toutes les clés sont strictement préfixées par `tenant_id` : `geo:{tenant_id}:{category_code}`, `driver:meta:{tenant_id}:{driver_id}`, etc.

**3. Niveau AWS S3 :**

- Arborescence isolée : `s3://bucket-prod/{tenant_id}/kyc/{user_id}/...` et `s3://bucket-prod/{tenant_id}/branding/...`.

---

## 3. SPÉCIFICATIONS TECHNIQUES PAR MODULE BACKEND

### MODULE 1 : AUTHENTIFICATION, OTP & SÉCURITÉ

- Format téléphone normalisé E.164 : `^\+2449[0-9]{8}$` (Angola).
- **Flux OTP :**
  - Génération code 6 chiffres cryptographiquement aléatoire, stocké haché dans Redis avec TTL = 300 secondes et max 3 tentatives par code.
  - Rate-limiting strict : max 3 SMS par numéro sur 15 minutes (anti-spam/coût).
  - Passerelle SMS : Adaptateur abstrait (`SmsProviderInterface`) supportant un fournisseur principal (ex: Unitel/Africell aggregator ou Africa's Talking) + un fournisseur de secours automatique en cas d'échec.
- **Sessions JWT :**
  - Access Token (durée 15 min, signé RS256/HS256) + Refresh Token (30 jours, stocké haché en base avec rotation et révocation par appareil).
- **RBAC (Rôles) :** `PASSENGER`, `DRIVER`, `DISPATCHER`, `TENANT_ADMIN`, `SUPER_ADMIN`.

### MODULE 2 : WHITE-LABEL & GESTION DES PROPRIOS (SUPER-ADMIN)

- Endpoint public de configuration (`GET /api/v1/public/tenant-config`) mis en cache Redis (TTL 5 min) : renvoie nom, palette HEX, logos, devise (`AOA`/`Kz`), locale (`pt-AO`), numéros SOS/support et flags fonctionnels (`priceNegotiation`, `femaleDriverFilter`, `interprovincial`).
- Suspension d'un Proprio (`status = SUSPENDED`) : bloque immédiatement la création de nouvelles courses (HTTP 403 `TENANT_SUSPENDED`) tout en laissant finir les courses `IN_PROGRESS` déjà en cours et en préservant l'accès aux historiques.

### MODULE 3 : KYC CHAUFFEURS & FLOTTE MULTI-MODALE

- Pièces obligatoires en base (`driver_profiles.documents_json`) :
  1. Bilhete de Identidade (BI - recto/verso) + numéro validé,
  2. Carta de Condução (recto/verso + date d'expiration),
  3. Livrete / Título de Propriedade du véhicule + Matrícula,
  4. Seguro Automóvel (attestation d'assurance valide),
  5. Photo selfie récente + photo du véhicule (plaque lisible).
- Alerte expiration automatique : tâche cron quotidienne suspendant un chauffeur si son assurance ou permis expire (notification 15j et 3j avant).
- Catégories supportées (`vehicle_categories`) : `KUPAPATA`, `ECONOMICO`, `CONFORTO`, `VAN_7L`, `CARGA`, `INTERPROVINCIAL`.

### MODULE 4 : GÉOLOCALISATION TEMPS RÉEL & DISPATCH

- **Ingestion GPS Chauffeur :**
  - Fréquence : toutes les 4 à 6 secondes si véhicule en mouvement (> 5 km/h), toutes les 20 secondes à l'arrêt (économie batterie + data).
  - Écriture exclusive dans **Redis GEO** (`GEOADD`) + mise à jour hash `driver:meta:{tenant_id}:{driver_id}` (catégorie, genre F/M, solde suffisant, statut libre/occupé) avec TTL = 45 secondes.
  - Aucun `UPDATE` SQL sur la position toutes les 5 secondes (protection disque DB).
- **Algorithme de Dispatch (Matching) :**
  1. Récupération des chauffeurs via `GEOSEARCH` dans rayon initial `R1` (ex: 2.5 km pour Kupapata, 4 km pour voiture).
  2. Filtrage métier : `is_online = true`, `is_busy = false`, `kyc_status = APPROVED`, `wallet_balance >= min_wallet_required_aoa` (si paiement Cash), et `gender = 'F'` si le passager a activé `female_driver_only`.
  3. Envoi simultané aux 5 à 10 chauffeurs les plus proches (WebSocket + Push FCM haute priorité pour réveiller l'app même écran éteint).
  4. Si aucune acceptation/offre après 15 secondes : élargissement automatique à `R2` (ex: 6 km) puis `R3` (10 km) via BullMQ.

### MODULE 5 : MOTEUR TARIFAIRE (KWANZA) & NÉGOCIATION (TYPE INDRIVER)

- **Calcul tarif recommandé :** `Tarif = MAX(min_fare, Arrondi_50Kz((base + km * per_km + min * per_min) * surge_zone))`
- **Calcul des bornes de négociation :**
  - Plancher passager : `recommended * (1 - max_discount_percent / 100)` (ex: -20%).
  - Plafond anti-erreur : `recommended * 3.0`.
- **Flux d'enchères (`ride_bids`) :**
  - Le passager publie sa course à `offered_fare_aoa`.
  - Chaque chauffeur éligible peut soit :
    - (a) Accepter directement au prix du passager (verrou atomique Redis `SET NX` sur la course pour empêcher 2 chauffeurs d'accepter la même course), soit
    - (b) Soumettre une contre-offre (`bid_amount_aoa`, `eta_minutes`) valable 45 sec.
  - Le passager choisit le chauffeur parmi les offres reçues (photo, note, véhicule, ETA, prix). À la sélection, la course passe à `ACCEPTED` et les autres offres passent automatiquement à `EXPIRED`.

### MODULE 6 : MACHINE À ÉTATS DE LA COURSE & RÉSILIENCE

États autorisés : `REQUESTED` → `BIDDING` → `ACCEPTED` → `DRIVER_ARRIVED` → `IN_PROGRESS` → `COMPLETED`

(Transition vers `CANCELLED` possible avant `IN_PROGRESS`, avec motif obligatoire et traçabilité de l'auteur : Passager / Chauffeur / Admin).

- Code PIN de sécurité optionnel (4 chiffres) : le passager dicte le code au chauffeur pour démarrer (`IN_PROGRESS`), évitant les démarrages frauduleux.
- **Résilience perte réseau (3G/4G instable) :**
  - L'app chauffeur enregistre localement dans SQLite la trace GPS et l'horodatage d'arrivée/fin avec signature locale.
  - À la reconnexion, un endpoint `POST /rides/:id/sync-offline-events` recalcule la distance réelle parcourue sans annuler la course.

### MODULE 7 : INTERPROVINCIAL & RÉSERVATIONS PROGRAMMÉES

- Gestion des corridors tarifaires entre provinces (ex: Luanda ↔ Benguela, Luanda ↔ Huambo, Luanda ↔ Lubango).
- Champ `scheduled_at` obligatoire (+60 min minimum dans le futur).
- Un job planifié BullMQ notifie le chauffeur assigné à `T - 60 min` et `T - 20 min` pour confirmer sa disponibilité ; à défaut de confirmation à `T - 30 min`, la course est réouverte automatiquement au dispatch.

### MODULE 8 : PORTEFEUILLE, COMMISSIONS CASH & PAIEMENTS ANGOLA

- Tout appel de mutation financière exige un header HTTP `Idempotency-Key` (UUID) stocké 24h en Redis/DB pour empêcher tout double débit en cas de double-clic ou réseau lent.
- **Clôture course CASH (`COMPLETED`) :**
  - Exécutée dans une transaction SQL `READ COMMITTED` avec verrou `SELECT ... FOR UPDATE` sur les lignes `wallet_accounts` concernées (triées par ID pour éviter tout deadlock).
  - Débit Portefeuille Chauffeur = `-(Part_Proprio + Part_Éditeur)`.
  - Crédit Portefeuille Proprio = `+Part_Proprio`.
  - Crédit Portefeuille Éditeur = `+Part_Éditeur`.
  - Chaque mouvement crée une ligne immuable dans `wallet_ledger` (jamais d'`UPDATE` ni de `DELETE` sur `wallet_ledger`).
- **Intégration Paiements Électroniques (Adaptateurs modulaires) :**
  - **Multicaixa Express / Referência EMIS** : Génération de référence / demande de paiement + endpoint Webhook sécurisé par signature HMAC-SHA256 et vérification de statut serveur-à-serveur avant de créditer `wallet_accounts`.
  - **Unitel Money / Afrimoney** : Interface `MobileMoneyProvider` prête à brancher dès obtention des accès marchands locaux.

### MODULE 9 : NOTIFICATIONS, SOS & AUDIT

- Push FCM (Firebase Cloud Messaging) : payload `data` haute priorité pour réveiller l'écran du chauffeur lors d'une nouvelle course.
- Module SOS : bouton d'alerte envoyant position GPS + ID course + plaque + audio ou appel vers le centre de contrôle du Proprio (alerte sonore instantanée sur le Web Admin + log critique).
- Audit Logs : toute action Admin (`APPROVE_KYC`, `SUSPEND_DRIVER`, `UPDATE_FARE`, `MANUAL_WALLET_ADJUSTMENT`, `SUSPEND_TENANT`) écrit dans `audit_logs`.

---

## 4. CONTRATS D'API REST & ÉVÉNEMENTS WEBSOCKET PRINCIPAUX

### 4.1 Endpoints REST clés (`/api/v1/...`)

- `GET  /public/tenant-config`           : Config marque blanche (logo, couleurs, flags)
- `POST /auth/otp/request`               : Envoi code OTP sur numéro `+244...`
- `POST /auth/otp/verify`                : Vérification OTP → JWT Access + Refresh
- `POST /drivers/kyc/upload-url`         : Génération URL S3 pré-signée pour document
- `POST /drivers/online-status`          : Passage ONLINE/OFFLINE + vérification solde min
- `POST /rides/estimate`                 : Calcul distance OSRM + tarif Kz + bornes négo
- `POST /rides`                          : Création demande (immédiate ou `scheduled_at`)
- `POST /rides/:id/bids`                 : Soumission contre-offre chauffeur
- `POST /rides/:id/bids/:bidId/accept`   : Validation du chauffeur choisi par passager
- `POST /rides/:id/status`               : Transition (`DRIVER_ARRIVED`, `IN_PROGRESS`, `COMPLETED`)
- `POST /wallets/topup/multicaixa`       : Initiation recharge portefeuille chauffeur
- `POST /webhooks/emis/multicaixa`       : Callback asynchrone confirmation paiement EMIS
- `POST /sos/trigger`                    : Déclenchement alerte d'urgence
- `POST /super-admin/tenants`            : Création complète d'un nouveau Proprio

### 4.2 Événements WebSocket (Namespace `/realtime`)

**Client → Serveur :**

- `driver:online`       : Enregistrement dans la room isolée du Proprio
- `driver:location`     : `{ tenantId, categoryCode, driverId, lat, lng, activeRideId? }`
- `ride:subscribe`      : Le passager écoute les mises à jour d'une course précise
- `ride:submit_bid`     : Envoi contre-offre instantanée en Kz

**Serveur → Client :**

- `ride:new_request`    : Poussée aux chauffeurs éligibles dans le rayon
- `ride:new_bid`        : Affichée en direct sur l'écran du passager
- `ride:assigned`       : Confirmation d'attribution (verrou atomique)
- `ride:driver_moved`   : Coordonnées temps réel du véhicule en approche/course
- `ride:status_changed` : Notification changement d'état + reçu final en Kz

---

## 5. SPÉCIFICATIONS DES APPLICATIONS MOBILES (FLUTTER)

- Architecture mobile : Clean Architecture ou Feature-first avec Riverpod / Bloc.
- **Build Marque Blanche (Flavoring automatisé) :**
  - Un script CI/CD doit permettre de générer une APK/AAB et un IPA avec le `applicationId`, l'icône, le splash screen et l'URL/slug d'un Proprio donné en moins de 15 minutes sans dupliquer le code source.
- **Optimisation Poids & Données (Angola) :**
  - Taille APK cible < 35 Mo (split-per-abi activé pour ARM64 / ARMv7).
  - Cache local SQLite des trajets actifs et des 50 dernières recherches de lieux.
  - Mode sombre activable automatiquement pour l'app Chauffeur.
  - Accessibilité solaire : boutons d'action >= 52 px de hauteur, montants en `Kz` en gras >= 22 sp.

---

## 6. EXIGENCES NON-FONCTIONNELLES (PERFORMANCE, SÉCURITÉ, QA, CI/CD)

### 6.1 Objectifs de Performance (SLA)

- Latence API REST p95                 : < 250 ms (hors API bancaires tierces).
- Temps recherche Redis GEO (2 000 drv) : < 50 ms.
- Capacité cible MVP                    : 5 000 chauffeurs en ligne simultanés et 50 courses/seconde sans dégradation.
- Disponibilité cible                   : 99,5% mensuel ; sauvegardes PostgreSQL automatiques toutes les 24h (rétention 30j) + Point-in-Time Recovery (PITR).

### 6.2 Sécurité & Conformité

- Zéro secret en clair dans GitHub (utilisation de GitHub Secrets + AWS Secrets Manager).
- Protection OWASP API Top 10 : validation stricte DTO (`class-validator`), requêtes SQL paramétrées uniquement, CORS restreint par environnement, en-têtes Helmet.
- Chiffrement TLS 1.3 en transit et AES-256 au repos (RDS + S3).

### 6.3 Qualité, Tests & CI/CD (GitHub Actions)

- Tests obligatoires avant tout déploiement en production :
  1. Tests unitaires : moteur de prix Kz, machine à états, calculs commissions.
  2. Tests d'intégration RLS : tentative prouvée d'accès croisé Tenant A -> Tenant B devant obligatoirement échouer (0 ligne retournée).
  3. Tests d'atomicité concurrence : 2 chauffeurs acceptant la même course à 1 ms d'intervalle (1 seul accepté, l'autre reçoit `409 Conflict`).
  4. Test de charge (k6 ou Artillery) simulant 2 000 chauffeurs mobiles actifs.
- Monitoring en production : Sentry (erreurs backend/mobile) + Prometheus/Grafana ou CloudWatch (alertes CPU, RAM Redis, erreurs HTTP 5xx).

---

## 7. PLAN DE LIVRAISON PAR SPRINTS & CRITÈRES DE RECETTE (POUR LE SUPERVISEUR)

Chaque sprint dure 2 semaines et donne lieu à une démo en direct sur serveur de test (Staging) avant validation du paiement correspondant.

- **SPRINT 1 (Fondations & Multi-Tenant)**
  - Livrables : Repo GitHub privé + CI/CD, infra AWS São Paulo, schéma PostGIS + RLS, Auth OTP, CRUD Super-Admin création d'un Proprio.
  - Recette : Tu crées 2 Proprios fictifs et vérifies qu'ils sont totalement isolés.

- **SPRINT 2 (Cœur GPS, Prix Kz & Boucle de Course Cash)**
  - Livrables : App Passager + App Chauffeur (MVP), Redis GEO, OSRM Luanda, mode tarif fixe + négociation, cycle complet jusqu'au paiement Cash + débit automatique de commission sur le portefeuille chauffeur.
  - Recette : Tu fais une vraie course test entre 2 téléphones à Luanda et vérifies que le portefeuille chauffeur est bien débité du bon montant en Kz.

- **SPRINT 3 (KYC, Panel Admin Proprio, Sécurité & Résilience)**
  - Livrables : Upload documents KYC sur S3, Web Admin complet (validation chauffeurs, carte live, zones tarifaires), bouton SOS, mode offline 60 sec, tests de charge 2 000 chauffeurs simulés.
  - Recette : Coupe internet 1 minute sur le téléphone chauffeur en pleine course, rallume : la course se termine et se synchronise sans erreur.

- **SPRINT 4 (Multi-Modal complet, Interprovincial & Paiements EMIS)**
  - Livrables : Kupapata, Van, Fret/Carga, filtre Motorista Mulher, réservations interprovinciales programmées, intégration Multicaixa Express / Unitel Money (selon obtention contrats marchands).
  - Recette : Réservation d'un trajet Luanda -> Benguela pour le lendemain + test complet de génération d'une nouvelle marque Proprio en marque blanche.
