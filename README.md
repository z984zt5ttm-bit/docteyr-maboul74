# Docteur Maboul 74 — Projet final prêt à déployer

Cette version est pensée comme une **mini-app mobile complète** avec un **vrai back-office Admin** utilisable depuis le téléphone.

## Inclus

### Côté client
- Accueil mobile
- 6 catégories de départ :
  - Résine
  - Fleur
  - Spécial ❄️
  - Ballons 🎈
  - Collections
  - Puffs 💨
- Collections présenté comme « les meilleurs produits »
- Recherche
- Fiches produits
- Plusieurs grammages + plusieurs prix par produit
- Aucune gestion de stock
- Panier
- Quantités
- Validation de commande
- Remise en main propre
- Affichage photos / vidéos

### Admin mobile
- Connexion par PIN
- Dashboard
- Commandes
- Produits
- Grammages et prix illimités par produit
- Catégories
- Accueil par blocs
- Bibliothèque médias
- Upload photo / vidéo depuis la bibliothèque du téléphone
- Apparence
- Paramètres
- Historique des changements
- Mode Édition visuel directement sur la boutique
- Duplication de produits
- Masquer / afficher produits et catégories
- Marquer un produit « vedette »
- Ajouter un produit à « Collections / meilleurs produits »
- Modifier le statut des commandes
- Suppression des commandes
- Gestion de la couleur principale, des textes, du slogan, de la livraison et des contacts


### Bot Telegram
- Bouton **🤖 Bot** visible dans l’en-tête de la mini-app
- Bot par défaut : `@dcmaboul74bot`
- Modifiable depuis **Admin > Paramètres > Bot Telegram**
- Le bouton ouvre directement le bot Telegram

## Architecture

- **GitHub** : dépôt / sauvegarde / versionnement du code
- **Google Apps Script** : hébergement de la mini-app + backend
- **Google Sheets** : base de données
- **Google Drive** : photos et vidéos

Cette architecture évite d’avoir besoin d’un serveur externe et permet à l’Admin de fonctionner directement depuis le téléphone.

## Installation

1. Crée un **nouveau projet Google Apps Script**.
2. Ajoute les fichiers suivants :
   - `Code.gs`
   - `Index.html`
   - `Styles.html`
   - `AppJS.html`
   - `appsscript.json`
3. Copie chaque fichier du projet dans le fichier du même nom côté Apps Script.
4. Dans l’éditeur Apps Script, lance une fois :
   - `setupDocteurMaboul74()`
5. Accepte les autorisations demandées pour Google Sheets et Google Drive.
6. Lance ensuite une fois :
   - `setAdminPin("TON_PIN")`
7. Dans Apps Script :
   - **Déployer**
   - **Nouveau déploiement**
   - Type : **Application Web**
   - Exécuter en tant que : **Moi**
   - Accès : **Toute personne disposant du lien** ou l’option disponible correspondant à ton usage
8. Ouvre l’URL du déploiement sur le téléphone.
9. Appuie sur **Admin** et connecte-toi avec ton PIN.

## Ce que le setup crée automatiquement

Un Google Sheet `Docteur Maboul 74 - Données` avec :
- SETTINGS
- CATEGORIES
- PRODUCTS
- VARIANTS
- MEDIA
- ORDERS
- ORDER_ITEMS
- HOME_BLOCKS
- AUDIT

Il crée aussi un dossier Google Drive :
- `Docteur Maboul 74 - Médias`

## Utilisation de GitHub

Le plus simple :
1. Crée un nouveau dépôt GitHub, par exemple `docteur-maboul-74`.
2. Mets tous ces fichiers dans le dépôt.
3. Utilise GitHub pour sauvegarder les versions du code.
4. Les contenus quotidiens (produits, prix, photos, textes, commandes, etc.) restent gérés depuis l’Admin.

## Important sur les vidéos

L’upload direct Apps Script fonctionne bien pour les photos et petites vidéos. Les gros fichiers vidéo sont moins adaptés à Apps Script à cause des limites de taille et de temps d’exécution. Cette version limite donc volontairement l’upload direct à environ 18 Mo par fichier.

Pour de grosses vidéos, utilise de préférence :
- une vidéo compressée,
- ou une image d’aperçu,
- ou un fichier déjà placé dans Google Drive puis ajouté via une évolution ultérieure.

## Sécurité

- Le PIN n’est pas stocké en clair.
- Une empreinte SHA-256 est conservée dans les propriétés du script.
- Les sessions Admin expirent automatiquement.
- Les écritures sensibles nécessitent un token Admin.
- Un historique des modifications est enregistré dans l’onglet AUDIT.

Pour changer le PIN plus tard :
`resetAdminPin("NOUVEAU_PIN")`

## Avant mise en production

Teste :
- création produit,
- plusieurs grammages/prix,
- affichage d’un média,
- création d’une commande,
- changement de statut,
- Mode Édition,
- upload depuis ton téléphone.

Cette version est prête à être déployée comme base de production légère avec Google Apps Script.
