# DESIGN SYSTEM MARQUE BLANCHE & MODÈLE COMMERCIAL PROPRIOS

======================================================================
1. IDENTITÉ DYNAMIQUE PAR PROPRIO (WHITE-LABEL)
======================================================================
Au lancement, l'application charge la fiche du Proprio depuis le serveur :
- Nom de l'application (ex: "Luanda Move", "Kupapata Express")
- Couleur principale, couleur secondaire, logo clair/sombre
- Numéro de support WhatsApp/Téléphone du Proprio
- Activation ou non de la négociation de prix et du filtre chauffeuse femme

Ergonomie adaptée au terrain angolais :
- Contraste élevé (lisible en plein soleil, police >= 16px, prix en Kz >= 24px).
- Mode sombre automatique de nuit pour les chauffeurs.
- Cartes légères économisant les données mobiles (Unitel / Africell).

======================================================================
2. LEXIQUE OFFICIEL PORTUGAIS D'ANGOLA (pt-AO)
======================================================================
- Course / Trajet      : Corrida / Viagem
- Moto-taxi            : Kupapata / Motorizada
- Plaque véhicule      : Matrícula
- Permis de conduire   : Carta de Condução
- Carte grise          : Livrete / Título de Propriedade
- Paiement en espèces  : Dinheiro em mão
- Paiement mobile      : Multicaixa Express / Unitel Money
- Chauffeuse femme     : Motorista Mulher
- Trajet longue dist.  : Viagem Interprovincial

======================================================================
3. STRUCTURE DES 2 ÉCRANS PRINCIPAUX
======================================================================
[ÉCRAN PASSAGER - COMMANDE & NÉGOCIATION]
- Haut : Menu + Nom de la marque + Bouton SOS rouge visible.
- Centre : Carte GPS temps réel montrant les motos/voitures proches.
- Bas (panneau glissant) :
  * Départ (Recolha) et Destination (Destino)
  * Choix rapide horizontal : Kupapata | Económico | Conforto | Van 7L | Interprovincial
  * Prix recommandé en Kz + boutons [- 200 Kz] / [+ 200 Kz] pour proposer son tarif
  * Choix paiement (Dinheiro / Multicaixa Express) + option Motorista Mulher
  * Gros bouton d'action : "CHAMAR ECONÓMICO (3.300 Kz)"

[ÉCRAN CHAUFFEUR - RÉCEPTION D'UNE COURSE (15 SECONDES)]
- Haut : Statut ONLINE/OFFLINE + Solde portefeuille commissions (ex: Saldo: 8.450 Kz)
- Centre :
  * Catégorie + Compte à rebours 15s
  * Gain en gros caractères (ex: 3.300 Kz - Dinheiro)
  * Lieu de prise en charge (distance + minutes) et Destination finale
  * Note du passager (ex: 4.9 - 42 viagens)
- Bas :
  * Boutons de contre-offre rapide : [3.600 Kz] [3.800 Kz] [4.200 Kz]
  * Boutons principaux : [RECUSAR]  |  [ACEITAR 3.300 Kz]

======================================================================
4. GRILLE TARIFAIRE POUR NÉGOCIER AVEC LES PROPRIOS
======================================================================
A. Pack Flotte Locale (Propriétaire de 20 à 80 voitures/Kupapatas à Luanda)
   - Frais de mise en service (Setup) : 1.500 USD (payable en Kz au taux BNA)
   - Abonnement mensuel SaaS           : 250 USD / mois
   - Commission Éditeur sur courses    : 6%

B. Pack Marque Ville (Entrepreneur lançant sa marque grand public dans 1 province)
   - Frais de mise en service (Setup) : 3.000 USD
   - Abonnement mensuel SaaS           : 450 USD / mois
   - Commission Éditeur sur courses    : 4%

C. Pack Réseau National (Multi-provinces + Interprovincial + Fret)
   - Frais de mise en service (Setup) : 6.500 USD
   - Abonnement mensuel SaaS           : 900 USD / mois
   - Commission Éditeur sur courses    : 3%

Argument de vente principal :
"Créez VOTRE propre marque, fixez VOS tarifs et gardez la relation avec vos
clients. La commission de la plateforme est de 3% à 6%, hors abonnement."

======================================================================
5. CLAUSES CLÉS DU CONTRAT DE LICENCE SAAS
======================================================================
1. Objet : Location d'une plateforme logicielle en marque blanche. L'Éditeur est
   exclusivement fournisseur technologique, jamais entreprise de transport.
2. Propriété intellectuelle : Le code source, les serveurs, les bases techniques
   et les algorithmes restent à 100% la propriété de l'Éditeur (jamais cédés).
   Le Proprio conserve sa marque, son logo et sa relation avec ses chauffeurs.
3. Conformité légale : Le Proprio est seul responsable des licences de transport,
   des assurances véhicules et des autorisations en République d'Angola.
4. Paiement & Suspension : Redevances par course prélevées automatiquement via le
   portefeuille intégré ; abonnement mensuel payable d'avance le 5 du mois.
   Suspension automatique des nouvelles commandes après 10 jours d'impayé.
5. Disponibilité (SLA) : Hébergement sécurisé et sauvegardes quotidiennes (objectif 99,5%).
