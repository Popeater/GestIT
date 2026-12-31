# GestIT

Application personnelle de gestion d'argent, installable sur iPhone et Android comme une application (PWA), sans passer par un store.

## Fonctionnalités

- **Accueil** : salaire du mois, dépenses, épargne versée, reste disponible, patrimoine total et graphique d'évolution sur 6 mois.
- **Dépenses** : budget global mensuel, catégories modifiables (nom + budget), ajout rapide, reste par catégorie, historique mois par mois.
- **Épargne** :
  - **PEA** : lignes de titres (nom, ISIN, symbole bourse, quantité, prix d'achat, date), total investi, valeur actuelle, gain/loss en € et en %, liquidités, versement mensuel modifiable.
  - **Épargne salariale** : entreprise, nombre de parts, total versé en distinguant vos versements et l'abondement, valeur actuelle, gain depuis le début.
  - **Autres épargnes** : nom libre, montant, versement mensuel.
- **Objectifs** : destination, montant visé, montant mis de côté, date souhaitée, somme à épargner par mois (arrondie au centime supérieur).
- **Sauvegarde** : export et import de fichier JSON.
- **Thème** clair / sombre / automatique, navigation en bas d'écran.

## Données et sécurité

L'application est **100 % locale** : les données sont stockées dans le navigateur de votre téléphone (localStorage). Il n'y a **ni compte, ni serveur de données, ni clé secrète**. Pensez à exporter régulièrement une sauvegarde (Réglages → Exporter) : effacer les données du navigateur efface aussi vos informations. Il n'y a pas de synchronisation entre téléphones pour le moment.

Tous les montants sont stockés en **centimes (entiers)** : aucun erreur d'arrondi. Les quantités de parts sont stockées en millionièmes d'unité.

## Cours de bourse

Aucune API gratuite ne fournit de cours **temps réel officiel sur Euronext Paris**. GestIT utilise donc :

1. **Une mise à jour automatique quotidienne** (jours de bourse, via GitHub Actions) qui récupère les cours de ~37 valeurs du CAC 40 sur Euronext Paris auprès de Yahoo Finance (service **non officiel**, sans garantie) et les enregistre dans `data/cours.json`.
2. **L'affichage de l'heure du dernier cours et du caractère différé** pour chaque ligne.
3. **La saisie manuelle du prix** pour toute valeur absente ou en cas d'échec (« Prix manuel » sur chaque ligne PEA). Le bouton « Actualiser » essaie aussi une récupération en direct depuis le navigateur.

## Installation sur le téléphone

Une fois l'application en ligne (GitHub Pages), ouvrez son adresse dans le navigateur :

- **iPhone (Safari)** : bouton **Partager** → **Sur l'écran principal** → **Ajouter**.
- **Android (Chrome)** : menu **⋮** → **Installer l'application** (ou **Ajouter à l'écran d'accueil**).

L'application se lance ensuite comme une application, en plein écran, et fonctionne hors connexion après le premier chargement.

## Limites des offres gratuites

- **GitHub Pages** : gratuit pour un dépôt public, sans engagement de disponibilité.
- **GitHub Actions** : la tâche de cours quotidienne consomme très peu de minutes ; le quota gratuit peut néanmoins s'épuiser si l'usage devient important.
- **Yahoo Finance / services de cours gratuits** : non officiels, sans quota garanti mais aussi sans garantie de disponibilité ni de temps réel. D'où l'affichage « différé » et la saisie manuelle.
- Il n'y a **pas de mise en pause pour inactivité** puisque aucun service type Supabase n'est utilisé.

## Tests

Prérequis : Node.js 22 ou supérieur. Aucune dépendance.

```bash
npm test
```

Les tests couvrent les conversions d'euros en centimes, les budgets et restes par catégorie, les calculs PEA (investi, valeur, gain €, gain %), l'épargne salariale (versements / abondement), les objectifs (mensualité arrondie), le patrimoine, les snapshots et la sauvegarde export/import.

## Structure

```
index.html               Page unique de l'application
manifest.webmanifest     Manifest PWA
sw.js                    Service worker (hors connexion)
assets/                  Styles et icônes (icônes générées par scripts/generate-icons.mjs)
src/js/money.js          Montants en centimes, formats français
src/js/calc.js           Calculs métiers (pure, testée)
src/js/store.js          État local, normalisation, export/import
src/js/quotes.js         Cours automatiques et saisie manuelle
src/js/charts.js         Graphiques SVG
src/js/app.js            Écrans et interactions
data/cours.json          Cours mis à jour automatiquement
scripts/maj-cours.mjs    Script de récupération des cours (GitHub Actions)
.github/workflows/       Planification quotidienne des cours
tests/                   Tests Node (node:test)
```

## Mise en ligne

L'application est un site statique. Pour la publier avec GitHub Pages :

**Settings → Pages → Build and deployment → Source : Deploy from a branch → Branch : `main` → Folder : `/ (root)`.**

L'adresse sera `https://<votre-compte>.github.io/<depot>/`.
