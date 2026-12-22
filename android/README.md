# Fayan Terrain Android · v1.0.0

Application de suivi des interventions fibre, indépendante du site historique `index.html`.
Tout est conservé sur l'appareil (aucun accès réseau ni compte distant). Les espaces sont séparés dans l'interface, pas par authentification.

## Fonctions
- Espaces Mohamed et Anaïs, tableau de bord par mois.
- Saisie, modification et suppression des interventions : date, heure de clôture, libellé FFS/SOG exact, détail, commune, tarif et quantité.
- BPU Mohamed : immeuble 51, souterrain 114,38, façade 156,52, aérien 186,62, PLP 30,53 euros. Prévisite sur site au tarif aérien. SAV non tarifé automatiquement : renseigner le montant validé.
- Saisie des kilomètres aller-retour (un relevé par jour), prix du gazole et péages ; consommation hebdomadaire applicable du lundi au dimanche, avec indication si une valeur est reconduite provisoirement.
- Sauvegarde/restauration JSON via le sélecteur de fichiers Android. La restauration remplace les données locales après confirmation.
- Aucun identifiant, adresse de client ou intervention réelle inclus dans le dépôt public.

## APK
GitHub Actions compile un APK debug installable (pas une publication Play Store). Actions → Fayan Terrain - APK Android → dernière exécution réussie → Artifacts → Fayan-Terrain-v1-debug. Extraire le ZIP puis installer app-debug.apk. Le fichier est signé avec une clé de test du runner; une version ultérieure compilée avec une autre clé peut nécessiter la désinstallation, donc exporter une sauvegarde avant toute mise à jour.

Local : JDK 17, SDK 35, Gradle 8.10.2, puis `gradle -p android :app:assembleDebug`.
Tests : `node --test android/tests/model.test.cjs`.

Limites v1 : saisie manuelle, pas d'OCR, GPS, API FFS, synchronisation ou authentification. Les kilomètres incluent l'aller-retour domicile uniquement si saisis. Prix carburant et SAV saisis manuellement.
