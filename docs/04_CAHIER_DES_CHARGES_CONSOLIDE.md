# DSK VTC ANGOLA — Cahier des charges consolidé

**Version :** 1.0 — consolidation des décisions métier du 28 décembre 2026  
**Dépôt :** `Dskilushang/dsk-vtc-angola`  
**Branche de référence :** `main`  
**Marché pilote :** Luanda, Angola  
**Statut :** spécification produit et technique cible — ne constitue pas une preuve d'implémentation.

---

## 1. Vision et positionnement

DSK VTC ANGOLA est une plateforme SaaS multi-opérateurs de mobilité et de services de transport. DSK fournit l'infrastructure technologique, les applications, les outils de gestion, la sécurité, la supervision et la traçabilité. Les opérateurs restent responsables de leur exploitation quotidienne, de leurs chauffeurs, de leurs véhicules, de leurs autorisations et de leurs tarifs.

Le produit doit être une alternative locale accessible, fiable et simple à utiliser. La priorité n'est pas d'accumuler les fonctionnalités, mais d'assurer un service réel, transparent et économiquement soutenable à Luanda avant l'expansion.

### Principes non négociables

- Une seule plateforme centrale, avec séparation stricte des données entre opérateurs.
- Chaque opérateur gère son activité, ses chauffeurs, ses véhicules, ses zones et ses tarifs.
- DSK ne perçoit aucune commission sur les courses et ne collecte pas les recettes des opérateurs.
- Le modèle de revenu DSK repose sur des abonnements SaaS mensuels configurables selon la taille de flotte et les fonctionnalités. Les prix commerciaux restent à définir.
- Aucun frais d'installation obligatoire ni tarif d'abonnement ne doit être inventé dans le code ou les contrats avant décision commerciale.
- La sécurité, la confidentialité, l'accessibilité et la traçabilité sont intégrées dès la conception.
- Les automatisations signalent et assistent ; les sanctions importantes et les décisions de sécurité restent soumises à une revue humaine documentée.

## 2. Périmètre et déploiement progressif

### Phase 1 — MVP pilote à Luanda

Le lancement doit se concentrer sur le transport de personnes avec trois catégories :

1. Voitures.
2. Tricycles.
3. Motos-taxis (Kupapata).

Le MVP doit couvrir le parcours réel : inscription, vérification, disponibilité, estimation tarifaire, réservation, attribution, suivi, réalisation, paiement, reçu, assistance et traitement des incidents.

Une application Android commune, financée et maintenue par DSK, est privilégiée au lancement. L'opérateur est identifié automatiquement et sa marque (nom, logo, couleurs et coordonnées de support) est affichée dans l'expérience. L'isolation des données ne dépend jamais de l'apparence de marque.

### Phase 2 — Services complémentaires

Après validation du pilote et de ses capacités opérationnelles :

- Livraison de petits, moyens et grands colis, avec limites de poids et dimensions adaptées au véhicule.
- Transport de marchandises volumineuses avec module spécialisé, véhicules adaptés, capacité, manutentionnaires, devis et preuves de livraison.
- Comptes professionnels et commandes d'entreprise.
- Facturation et rapports professionnels plus complets.
- Applications Android personnalisées comme prestation distincte, avec frais de génération et de publication communiqués avant engagement.
- Extension iOS lorsque le budget, les comptes développeur et les moyens de maintenance sont disponibles.

### Phase 3 — Expansion

- Extension progressive aux autres provinces après validation du pilote.
- Ajout de langues nationales angolaises après traduction et validation.
- Nouveaux services ou catégories uniquement après analyse réglementaire, opérationnelle et économique.

L'architecture doit permettre cette extension, sans activer prématurément les fonctions non nécessaires au MVP.

## 3. Modèle SaaS et responsabilités

### DSK — fournisseur technologique et QG

DSK assure :
- l'exploitation et l'évolution de la plateforme centrale ;
- la sécurité, l'isolation des données, les sauvegardes et la supervision technique ;
- la gestion des comptes opérateurs, abonnements et accès au QG ;
- la traçabilité, les rapports de plateforme et l'escalade des incidents ;
- le contrôle technique et contractuel des personnalisations de marque.

DSK n'est pas l'exploitant quotidien des flottes et ne détient pas les recettes des courses.

### Opérateur

Chaque opérateur :
- soumet sa candidature et ses documents légaux/commerciaux ;
- signe le contrat SaaS avant activation ;
- recrute, contrôle et gère ses chauffeurs et véhicules ;
- valide les dossiers et autorisations selon les règles applicables ;
- définit ses zones et ses tarifs ;
- traite en premier les opérations, plaintes et incidents ;
- conserve les recettes qui lui reviennent selon ses accords avec les prestataires de paiement.

### Abonnement

- Facturation mensuelle.
- Formules configurables selon la taille de flotte, les modules et les besoins.
- Rappels et délai de grâce configurables.
- En cas d'impayé persistant, limitations progressives des fonctions non essentielles.
- Les fonctions SOS, sécurité, gestion des incidents, accès aux courses en cours et aux données nécessaires à la continuité ne doivent jamais être coupées par une sanction d'abonnement.
- Aucune commission sur les courses.

## 4. Utilisateurs, rôles et marque blanche

### Rôles principaux

- Passager.
- Chauffeur.
- Personnel opérateur : propriétaire, direction, opérations/dispatch, sécurité, finance, service client et gestion de flotte.
- Administrateur central DSK avec privilèges limités par fonction.
- Personnel d'astreinte QG pour la supervision des alertes et incidents.

Le contrôle d'accès suit le principe du moindre privilège. Les actions sensibles sont journalisées. Les comptes administrateurs disposent d'une authentification multifacteur, de codes de récupération, d'alertes de connexion inhabituelle et d'un historique des sessions.

### Marque blanche

La marque de l'opérateur est visible dans l'application commune : nom, logo, couleurs, identifiant et coordonnées de support. DSK reste identifié dans les contrats, mentions légales, politique de confidentialité et informations relatives aux responsabilités. La marque blanche ne doit pas masquer l'identité du fournisseur technologique ni les responsables de traitement.

## 5. Langues, accessibilité et communications

Langues de lancement :
- Portugais d'Angola (pt-AO), langue par défaut.
- Français.
- Anglais.

L'architecture permet d'ajouter ultérieurement d'autres langues angolaises après traduction et validation. Les traductions couvrent aussi les erreurs, alertes de sécurité, reçus et communications d'urgence.

Les interfaces doivent être lisibles en extérieur, fonctionner avec des connexions mobiles modestes et limiter la consommation de données et de batterie.

### Notifications multicanales

- Push pour les événements courants.
- SMS pour les vérifications et alertes importantes.
- E-mail pour les documents, reçus, rapports et communications administratives.

Chaque envoi conserve son état technique. « Envoyé » ne signifie pas « reçu » ni « lu ». Les alertes critiques suivent une procédure d'accusé de réception et d'escalade.

## 6. Référentiel géographique et zones de service

DSK maintient le référentiel des provinces, municipalités et zones. Chaque opérateur choisit les zones où il exerce, sous réserve des autorisations applicables et de ses capacités. Le lancement commercial reste limité à Luanda.

Les données géographiques servent à l'estimation, au dispatch et à la sécurité. Une zone configurée dans l'application ne vaut pas autorisation légale d'exercer.

## 7. Tarification et transparence

Chaque opérateur configure ses tarifs par service, catégorie de véhicule et zone. Le moteur peut prendre en compte :
- prise en charge ;
- distance ;
- durée ;
- catégorie et type de service ;
- horaires et majorations annoncées ;
- frais supplémentaires explicitement autorisés et affichés.

Le système rejette les montants négatifs, les paramètres incohérents et les dépassements des limites configurées. Chaque course conserve la version du tarif utilisée.

Avant réservation, le passager voit une estimation claire. Le montant confirmé est enregistré. Aucun frais caché ne peut être ajouté.

Si la destination ou le trajet change pendant la course, le système calcule l'écart, explique le motif et présente le nouveau montant. Le passager confirme avant application. En cas de désaccord, la modification est contestable et son historique est conservé.

Les arrêts intermédiaires peuvent être ajoutés ou modifiés pendant la course, avec recalcul et confirmation du prix. La négociation de prix, présente dans l'ancien concept, n'est pas une dépendance du MVP ; elle pourra être activée ultérieurement par opérateur après validation de son utilité et de ses règles.

## 8. Réservation, dispatch et cycle de course

Le passager peut demander une course immédiate ou programmée. Les réservations à l'avance exigent une vérification de disponibilité, une confirmation explicite et des rappels. Si le chauffeur devient indisponible, le système tente une réaffectation et informe l'opérateur et le passager. Une réservation n'est garantie que lorsque les confirmations prévues ont été obtenues.

### Attribution intelligente

Le moteur propose les chauffeurs selon :
- proximité et ETA ;
- disponibilité et absence de course incompatible ;
- catégorie et capacité du véhicule ;
- zone de service ;
- conformité des documents, du véhicule et du chauffeur ;
- règles opérationnelles configurées par l'opérateur.

L'opérateur conserve la possibilité d'intervenir. Les refus, délais et réaffectations sont tracés. Aucun chauffeur suspendu ou non conforme ne reçoit de nouvelle course.

### États et annulations

Le cycle de course est modélisé par une machine à états contrôlée. Les transitions, auteurs, horodatages et motifs sont enregistrés. Les annulations distinguent les situations du passager, du chauffeur, de l'opérateur et les cas de force majeure. Les frais éventuels doivent être annoncés à l'avance. Une anomalie ou une plainte ne déclenche pas automatiquement une sanction.

## 9. Chauffeurs, véhicules et conformité

Le dossier chauffeur peut comprendre identité, photo, permis, expérience, documents, formations, historique d'incidents, évaluations et statut de conformité. Le chauffeur peut consulter ses informations et demander leur correction.

L'opérateur décide de l'activation. DSK automatise le contrôle des champs, la détection des documents manquants et le suivi des échéances.

Chaque véhicule doit avoir les justificatifs requis, notamment assurance adaptée au transport et contrôle technique valide. Le système envoie des rappels. Un document expiré peut entraîner la suspension préventive des nouvelles courses du véhicule concerné, après application des règles de validation. La suspension d'un véhicule ne bloque pas automatiquement toute la flotte.

Un carnet d'entretien conserve interventions, dates, prestataires et justificatifs. Les signalements de danger déclenchent une vérification humaine documentée.

Les formations initiales et périodiques portent notamment sur sécurité, premiers secours, comportement professionnel et protection des passagers. Les évaluations distinguent les avis subjectifs des incidents établis.

## 10. Vérification passager et sécurité des trajets

- Vérification du téléphone et de l'identité pour les passagers, avec vérification renforcée selon le niveau de risque et des règles proportionnées.
- Avant embarquement, vérification par QR du chauffeur et du véhicule, combinée à la confirmation dans l'application et à la comparaison avec la réservation. Le QR seul ne suffit pas, car il peut être copié.
- Affichage des seules informations professionnelles nécessaires ; aucune adresse privée ni numéro personnel ne doit être exposé inutilement.
- Partage de localisation en temps réel facultatif, choisi à chaque course, avec un contact désigné. Le lien est sécurisé, expire à la clôture et peut être arrêté à tout moment. Le refus ne bloque pas la réservation.
- Détection d'écart d'itinéraire avec tolérance aux détours légitimes, possibilité pour le chauffeur d'indiquer un motif et alerte graduée. Aucun arrêt ou sanction automatique sur le seul écart GPS.

### SOS et incidents graves

Le SOS est distinct du support client et discret pour l'utilisateur. Il alerte simultanément l'opérateur et le QG, transmet les informations disponibles sur la course et la localisation, et informe le contact d'urgence selon le protocole choisi. Le QG conserve déclenchement, destinataires, accusés de réception, actions et clôture.

L'opérateur est le premier intervenant. Le QG supervise les accusés de réception et escalade vers l'astreinte si l'opérateur ne répond pas dans le délai défini. Les services d'urgence locaux sont contactés selon un protocole vérifié. Aucune ambulance, police ou intervention n'est annoncée comme envoyée sans confirmation réelle.

Un choc détecté par capteur n'est qu'un indice : il déclenche une demande de confirmation ou une vérification humaine et ne doit jamais retarder la possibilité de demander de l'aide.

Les signalements graves sont confidentiels. Une suspension préventive temporaire des nouvelles courses peut être décidée par une personne habilitée sur la base d'un niveau de risque documenté. Le chauffeur dispose d'un droit de réponse et de contestation. Une accusation non vérifiée ne constitue pas une preuve.

Toute fonction caméra ou enregistrement audio/vidéo reste désactivée tant qu'un avis juridique angolais et une validation des autorités compétentes n'ont pas confirmé sa légalité, sa finalité et ses conditions. Aucun enregistrement clandestin n'est prévu.

## 11. Paiements, traçabilité et remboursements

Moyens visés : espèces, portefeuille électronique, paiement bancaire et mobile money, selon la disponibilité réelle des prestataires et l'obtention des contrats marchands nécessaires en Angola.

Le système distingue :
- montant convenu ;
- montant déclaré encaissé ;
- montant confirmé par un prestataire ou rapproché ;
- remboursement demandé, approuvé, exécuté ou échoué.

Une déclaration d'espèces n'est pas une preuve bancaire. Les paiements électroniques sont confirmés côté serveur auprès du prestataire et protégés contre les webhooks falsifiés ou rejoués.

DSK ne collecte pas les recettes de course et ne prend aucune commission. Les fonds vont aux bénéficiaires prévus par les accords opérateur/prestataire. Les abonnements DSK sont suivis séparément.

Chaque mouvement financier possède un identifiant idempotent, une référence, un horodatage et un historique append-only. Les corrections sont des écritures compensatoires documentées, jamais une réécriture silencieuse de l'historique.

Les remboursements sont instruits par l'opérateur, avec escalade DSK en cas de litige. Un remboursement n'est marqué exécuté qu'après confirmation du prestataire ou preuve de restitution.

## 12. Livraisons et marchandises — phases ultérieures

Le module de livraison conserve identité du livreur, véhicule, collecte, suivi, preuve de réception par code ou signature, historique et réclamations pour colis perdu ou endommagé.

Les colis sont classés par poids, dimensions et capacité du véhicule. Les objets interdits, dangereux ou réglementés sont bloqués ou soumis à autorisation selon la loi.

Le transport volumineux est un module distinct : véhicules utilitaires/camions adaptés, capacité, manutentionnaires, devis, réservation, preuve de collecte et de livraison, assurance et traitement des dommages. Son activation est postérieure au MVP.

## 13. Entreprises, facturation et support — phases ultérieures

Les comptes professionnels peuvent gérer collaborateurs, budgets, limites, commandes, historique et factures. Les accès sont limités à l'entreprise concernée.

Les reçus passagers, factures entreprises et documents comptables doivent respecter les exigences fiscales angolaises, après validation par un spécialiste local. Les promotions sont configurables par opérateur et protégées contre les abus.

Le support comprend messagerie, téléphone, dossiers numérotés, échanges et historique. Il reste distinct du SOS. Les plaintes sont d'abord traitées par l'opérateur ; DSK supervise les délais et les dossiers sensibles.

## 14. QG DSK, audit et supervision

Le QG dispose d'une vue de supervision sur :
- opérateurs et état de service ;
- disponibilité API et applications ;
- bases de données, latence, erreurs, files d'attente et ressources ;
- courses, livraisons et réclamations selon les autorisations ;
- conformité des chauffeurs et véhicules ;
- alertes SOS et incidents ;
- abonnements et état de paiement ;
- indicateurs agrégés par opérateur et zone.

La surveillance technique automatisée fonctionne en continu. Une permanence humaine d'astreinte sécurité est organisée au lancement ; cela ne signifie pas que chaque fonction de support dispose d'un agent présent en permanence.

L'accès du QG aux données opérationnelles est justifié par une finalité, un rôle et une autorisation. Les recettes privées des opérateurs ne sont pas accessibles librement. Les journaux d'audit sont append-only, protégés, consultables selon rôle et eux-mêmes journalisés.

## 15. Mode hors ligne et résilience réseau

L'application peut mettre en cache les informations non sensibles nécessaires et mettre en attente certaines opérations réessayables. La synchronisation gère l'idempotence, les doublons, les conflits et l'ordre des événements.

Limites impératives :
- une demande n'est pas une course confirmée avant accusé serveur ;
- un paiement n'est pas validé avant confirmation du prestataire ;
- un SOS n'est pas considéré reçu par le QG sans accusé de réception ;
- l'interface indique clairement les états en attente, échoué, synchronisé ou confirmé.

## 16. Architecture technique cible

Architecture recommandée : monolithe modulaire au départ, pas de microservices prématurés.

- Backend : NestJS / TypeScript avec API REST et WebSocket authentifié.
- Données : PostgreSQL avec PostGIS et politiques RLS testées.
- Cache et temps réel : Redis, avec clés isolées par opérateur.
- Applications : Flutter Android passager/chauffeur ; application commune au lancement.
- Console : interface web de gestion opérateur et QG.
- Cartographie : solution OSM/routage ou fournisseur tiers choisi après mesure de précision, latence et coûts à Luanda.
- Fichiers : stockage privé, liens temporaires, chiffrement et contrôle d'accès.
- Notifications : adaptateurs fournisseurs SMS, push et e-mail.
- Paiements : adaptateurs prestataires ; aucune dépendance à un fournisseur non contracté.
- Hébergement : choix fondé sur le coût total, la latence depuis l'Angola, la sauvegarde, la sécurité et les limites du plan gratuit/économique. AWS n'est pas imposé.

### Isolation multi-opérateurs

Le tenant est déterminé à partir d'une identité authentifiée et vérifiée côté serveur, jamais d'un tenant_id librement fourni par le client. Les politiques RLS couvrent toutes les tables contenant des données d'opérateur. Le rôle API n'est ni superutilisateur ni BYPASSRLS. Les WebSockets vérifient jeton, rôle, opérateur, course et autorisations avant toute souscription ou émission.

## 17. Protection des données et continuité

- Chiffrement en transit et au repos.
- Secrets hors dépôt, rotation et droits minimaux.
- Journalisation des accès sensibles.
- Sauvegardes automatiques chiffrées et copies indépendantes.
- Restauration testée périodiquement ; une sauvegarde non restaurée n'est pas considérée comme validée.
- Durées de conservation définies par catégorie et finalité ; suppression ou anonymisation à échéance lorsque légalement possible.
- Procédures de violation de données et de réponse aux incidents.
- Objectifs RPO/RTO à définir selon le budget et les capacités réelles.

Les traitements d'identité, de localisation, de paiement et de surveillance doivent faire l'objet d'une validation de conformité à la législation angolaise applicable avant mise en production.

## 18. Priorités de réalisation

### P0 — avant tout pilote réel
1. Authentification, sessions, rôles et révocation fiables.
2. Isolation tenant réelle en base et dans les WebSockets.
3. Validation KYC, statut chauffeur et conformité véhicule.
4. Machine à états et API de réservation/course.
5. Dispatch authentifié, disponibilité et attribution atomique.
6. Tarification non négative, transparente et versionnée.
7. Paiement espèces avec déclaration et rapprochement distincts ; aucun prélèvement de commission.
8. Journal d'audit et SOS avec accusés de réception.
9. Notifications fiables et configuration opérateur réelle.
10. Tests automatisés de sécurité, RLS, concurrence et parcours de bout en bout.

### P1 — pilote et stabilisation
- Application passager et chauffeur utilisables.
- Console opérateur et QG.
- Suivi GPS et mode réseau dégradé.
- Gestion des plaintes et assistance.
- Surveillance technique, sauvegarde et restauration testée.
- Intégration d'un prestataire SMS et d'au moins un moyen de paiement électronique seulement après validation commerciale et technique.

### P2 — après validation du pilote
- Livraison et fret.
- Comptes entreprises et facturation avancée.
- Promotions, remboursements automatisés et modules supplémentaires.
- Applications personnalisées et iOS.
- Extension provinciale et nouvelles langues.

## 19. Critères de recette

Aucun module n'est déclaré terminé sur la seule base d'une maquette ou d'un build réussi. La recette exige des preuves reproductibles :

- Isolation : un opérateur A ne lit ni ne modifie les données de B, y compris via WebSocket, recherche, fichiers et tâches asynchrones.
- Auth : aucun chauffeur non validé ou suspendu ne reçoit de nouvelle course ; les sessions révoquées ne sont plus utilisables.
- Course : transitions invalides refusées ; deux chauffeurs concurrents ne peuvent pas obtenir la même course.
- Prix : aucune valeur négative, aucun frais caché, toute modification est confirmée et auditée.
- Paiement : idempotence, rapprochement et absence de double débit ; espèces distinguées des confirmations prestataires.
- SOS : réception, accusés, escalade et clôture testés de bout en bout.
- Offline : coupure réseau, reprise, doublons et conflits testés sans faux statut de confirmation.
- Documents : expiration et suspension limitée au véhicule/chauffeur concerné.
- Restauration : sauvegarde restaurée avec preuve, durée mesurée et intégrité contrôlée.
- Performance : tests de charge réalistes, avec seuils fixés après mesure sur l'infrastructure retenue.
- Exploitation : démonstration complète d'un parcours réel dans un environnement de test avant pilote.

## 20. Gouvernance du dépôt et règles de livraison

- La branche unique de développement est `main`.
- Aucune branche secondaire, aucun workflow de livraison via branches de contournement.
- Toute modification est examinée avant commit.
- Les commits doivent être petits, explicites et vérifiables.
- La CI doit tester le build, les tests unitaires, les migrations et les tests d'intégration pertinents.
- Les changements de schéma sont versionnés et rejouables.
- Les secrets, données personnelles réelles et documents KYC ne sont jamais committés.
- Chaque livraison indique les fichiers modifiés, le commit, les tests exécutés, les résultats et les limites non testées.

---

**Note de statut :** ce document consolide les décisions métier et définit la cible. Il ne signifie pas que les modules listés existent déjà dans le dépôt, sont déployés, conformes juridiquement ou validés en production. L'état réel doit être vérifié module par module avant chaque phase d'implémentation.
