# CAHIER DES CHARGES & ARCHITECTURE — PLATEFORME VTC MULTI-TENANT (ANGOLA)

Version : 1.0 (Socle de Production)
Marché prioritaire : Luanda, extensible aux 18 provinces (Interprovincial)
Langues : Portugais d'Angola (pt-AO par défaut), Français, Anglais
Devise : Kwanza angolais (AOA / Kz)

======================================================================
1. OBJECTIF DU SYSTÈME (MODÈLE MARQUE BLANCHE / MULTI-TENANT)
======================================================================
Créer une plateforme technologique unique détenue par l'Éditeur (Super-Admin)
et louée en marque blanche à plusieurs opérateurs locaux (« Proprios »).

Chaque Proprio obtient son propre espace isolé :
- Nom commercial, logo, couleurs et sous-domaine propres ;
- Flotte de chauffeurs et base clients strictement séparées ;
- Grilles tarifaires personnalisées par type de véhicule et par zone ;
- Tableau de bord d'exploitation indépendant.

Revenus de l'Éditeur :
Frais d'installation (Setup) + Abonnement mensuel SaaS + Commission (%) par course.

======================================================================
2. LES 5 RÔLES UTILISATEURS
======================================================================
1. Passager : commande immédiate ou planifiée, propose/accepte un prix, paie, note.
2. Chauffeur : reçoit les courses proches, accepte ou contre-offre, gère son solde prépayé.
3. Répartiteur / Gestionnaire de flotte : gère un groupe de véhicules et saisit des courses.
4. Admin Proprio (Tenant) : valide les documents chauffeurs (KYC), fixe les prix, suit la flotte.
5. Super-Admin (Éditeur) : crée/suspend les Proprios, configure la marque blanche, suit les revenus.

======================================================================
3. CATÉGORIES DE TRANSPORT (MULTI-MODAL)
======================================================================
- KUPAPATA        : Moto-taxi (trajets rapides anti-embouteillage, rayon 1 à 3 km)
- ECONOMICO       : Voiture 4 places standard (rayon 2 à 5 km)
- CONFORTO        : Véhicule climatisé récent (rayon 3 à 7 km)
- VAN_7L          : Van / Carrinha 7-9 places (groupes, aéroport, bagages)
- CARGA           : Camionnette / Camion (transport de marchandises et colis lourds)
- INTERPROVINCIAL : Trajets longue distance (Luanda <-> Benguela, Huambo, Lubango, etc.)
                    avec réservation programmée à l'avance (date, heure, sièges/véhicule).

======================================================================
4. FONCTIONNALITÉS CLÉS & DIFFÉRENCIATEURS ANGOLA
======================================================================
A. Application Passager (Android & iOS — Flutter)
- Inscription par numéro angolais (+244 9XX XXX XXX) + code SMS OTP.
- Recherche par carte GPS + points de repère locaux connus à Luanda
  (Mutamba, Maianga, Talatona, Kilamba, Viana, Cacuaco, Benfica, Aéroport).
- Double mode de tarification (activable par le Proprio) :
  1) Tarif fixe calculé d'avance (Base + Km + Minute + Majoration demande).
  2) Mode négociation (type inDriver) : prix recommandé affiché, le client propose
     son prix (plancher -20% max), les chauffeurs acceptent ou envoient une contre-offre.
- Filtre optionnel « Motorista Mulher » (chauffeuse femme pour les passagères).
- Paiements : Dinheiro em mão (Cash dès le jour 1), Multicaixa Express (EMIS),
  Unitel Money, Afrimoney, Portefeuille interne.
- Sécurité : photo chauffeur + plaque + modèle, partage de trajet en direct via
  WhatsApp/SMS, bouton SOS d'urgence.

B. Application Chauffeur (Android prioritaire — Flutter)
- Dossier KYC numérique : Bilhete de Identidade (BI), Carta de Condução,
  Livrete du véhicule, Assurance, Selfie de contrôle.
- Alerte sonore haute priorité : départ, destination, distance et gain net en Kz visibles
  pendant 15 secondes ; boutons rapides Accepter ou Contre-offre (+300 / +500 / +1.000 Kz).
- Système Portefeuille Prépayé (indispensable pour les paiements Cash) :
  Le client paie 100% en espèces au chauffeur. Le système débite automatiquement
  la commission (part Proprio + part Éditeur) sur le solde prépayé du chauffeur.
  Sous un seuil minimum (ex: 1.000 Kz), le chauffeur doit recharger (via Multicaixa
  ou dépôt chez son Proprio) pour continuer à recevoir des courses Cash.
- Mode connexion instable : mise en cache locale sur le téléphone si la 3G/4G coupe
  sur la route, avec resynchronisation automatique dès le retour du réseau.

C. Tableau de Bord Web (Admin Proprio & Super-Admin)
- Carte temps réel des chauffeurs (En ligne, En approche, En course).
- Validation / blocage des dossiers chauffeurs et des véhicules.
- Création et édition des zones tarifaires (polygones géographiques) et forfaits interprovinciaux.
- Historique financier, recharges, litiges, alertes SOS et journal d'audit (audit_logs).

======================================================================
5. ARCHITECTURE TECHNIQUE DE PRODUCTION
======================================================================
- Applications Mobiles : Flutter (1 code pour Android + iOS ; Passager & Chauffeur séparés).
- Backend API & Temps réel : NestJS (Node.js / TypeScript) + WebSockets (Socket.io).
- Base de données : PostgreSQL 15 + PostGIS (calculs géographiques).
- Isolation Multi-Tenant : Colonne tenant_id sur toutes les tables + Row-Level Security (RLS)
  native dans PostgreSQL + clés Redis préfixées par tenant_id.
- Temps réel GPS : Redis GEO + Pub/Sub (positions mises à jour toutes les 5 sec en mémoire RAM,
  avec expiration automatique si le chauffeur coupe son téléphone).
- Cartographie : OpenStreetMap + OSRM auto-hébergé (ou Mapbox) pour maîtriser les coûts.
- Hébergement Cloud : AWS région São Paulo (sa-east-1) reliée à l'Angola par le câble
  sous-marin SACS (latence à mesurer depuis Luanda avant validation).
- Stockage documents KYC : AWS S3 privé + Cloudflare CDN.
- Sécurité & Déploiement : Dépôt GitHub privé, CI/CD GitHub Actions, clés API dans
  AWS Secrets Manager / GitHub Secrets (jamais dans le code).

======================================================================
6. CRITÈRES D'ACCEPTATION (POUR VALIDER LE TRAVAIL DU DÉVELOPPEUR)
======================================================================
1. Test d'isolation : Un utilisateur du Proprio A ne peut jamais accéder aux données
   du Proprio B (validé au niveau SQL par PostgreSQL RLS).
2. Performance dispatch : Recherche des chauffeurs proches en moins de 100 ms avec
   2 000 chauffeurs simulés en ligne.
3. Exactitude comptable : Débit chauffeur / crédit Proprio / crédit Éditeur exécutés
   en une transaction SQL atomique sans perte ni erreur d'arrondi.
4. Résilience réseau : Coupure internet de 60 sec en pleine course sans perte de la course.
5. Sécurité : Toutes les actions sensibles (blocage, changement de prix) journalisées.
