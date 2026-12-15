# Guide d'utilisation de l'API REST — Gestion Hôpital

Base de données : `gestion_hopital` │ Backend : Node.js, Express & MySQL

## 1. Introduction

Cette API permet d'effectuer les opérations CRUD (lecture, ajout, modification, suppression) sur les **patients**, les **consultations** et les **prescriptions**, et de gérer la **connexion** des utilisateurs.

- **URL de base** : `http://localhost:3000/api`
- **Format des échanges** : JSON
- **En-tête obligatoire (POST / PUT)** : `Content-Type: application/json`

## 2. Structure du projet

```
api-gestion-hopital/
├── database/gestion_hopital.sql   Script SQL (tables + utilisateurs)
├── routes/
│   ├── patients.js
│   ├── consultations.js
│   ├── prescriptions.js
│   └── login.js
├── db.js                          Connexion MySQL
├── utils.js                       Fonction utilitaire valeurs()
├── server.js                      Point d'entrée
├── tests.http                     Exemples de requêtes
└── package.json
```

## 3. Installation et démarrage

1. **Démarrer MySQL** (XAMPP, WampServer ou terminal).
2. **Importer** `database/gestion_hopital.sql` (phpMyAdmin > Importer).
3. **Vérifier `db.js`** : host `localhost`, user `root`, password vide, database `gestion_hopital`.
4. Dans le dossier du projet :

```
npm install
npm start
```

Le serveur écoute sur `http://localhost:3000`.

## 4. Endpoints

### A. Patients (`/api/patients`)

| Méthode | Route | Paramètres | Description |
|---|---|---|---|
| GET | /api/patients | `?sexe=...` (optionnel) | Liste les patients ou filtre par sexe |
| GET | /api/patients/:id | Id_Patient (URL) | Fiche d'un patient |
| POST | /api/patients | Corps JSON | Ajoute un patient |
| PUT | /api/patients/:id | id + JSON | Modifie un patient |
| DELETE | /api/patients/:id | id (URL) | Supprime un patient (impossible s'il a des consultations) |

```json
{
  "Nom": "Jean",
  "Prenom": "Marc",
  "Sexe": "Masculin",
  "Tel": "+509 3712-3456",
  "Adresse": "Delmas 33, Port-au-Prince",
  "Email": "marc.jean@mail.com"
}
```

`Id_Patient` est auto-incrémenté. `Date_enregistrement` vaut la date du jour si elle est omise. `Nom` et `Prenom` sont obligatoires.

### B. Consultations (`/api/consultations`)

`GET` réalise un `INNER JOIN` avec `patient` : chaque objet contient aussi `nom_patient` et `prenom_patient`.

| Méthode | Route | Paramètres | Description |
|---|---|---|---|
| GET | /api/consultations | `?Id_Patient=...` (optionnel) | Liste les consultations avec le patient |
| POST | /api/consultations | Corps JSON | Ajoute une consultation |
| PUT | /api/consultations/:no | no + JSON | Modifie une consultation |
| DELETE | /api/consultations/:no | no (URL) | Supprime une consultation et ses prescriptions |

```json
{
  "Id_Patient": 1,
  "Nom_Prenom_medecin": "Dr Claire Pierre",
  "Telephone": "+509 3845-6789",
  "Poids": 72.5,
  "Taille_cm": 175,
  "Diagnostique": "Hypertension légère",
  "Date_Consultation": "2026-12-08"
}
```

Obligatoires : `Id_Patient`, `Nom_Prenom_medecin`, `Telephone`.

### C. Prescriptions (`/api/prescriptions`)

| Méthode | Route | Paramètres | Description |
|---|---|---|---|
| GET | /api/prescriptions | `?no_consultation=...` (optionnel) | Liste les prescriptions |
| POST | /api/prescriptions | Corps JSON | Ajoute une prescription |
| DELETE | /api/prescriptions/:no_consultation | no_consultation (URL) | Supprime les prescriptions d'une consultation |

```json
{ "no_consultation": 1, "prescription": "Repos et suivi tensionnel" }
```

### D. Connexion (`/api/login`)

| Méthode | Route | Description |
|---|---|---|
| POST | /api/login | Vérifie `nomUtilisateur` et `motPasse` |

```json
{ "nomUtilisateur": "admin", "motPasse": "admin123" }
```

Comptes de test : `admin/admin123`, `med/med123`, `secretaire/secret123`.

## 5. Bonnes pratiques et codes HTTP

- Toujours envoyer `Content-Type: application/json` pour POST et PUT.
- Envoyer les nombres (`Id_Patient`, `Poids`, `Taille_cm`) sous forme de nombres dans le JSON.
- Vérifier le code de statut et lire le champ `error` en cas d'échec.
- Encoder les valeurs dans l'URL (ex. `Féminin` → `F%C3%A9minin`).

| Code | Signification |
|---|---|
| 200 | OK |
| 201 | Ressource créée |
| 400 | Données manquantes ou patient inexistant |
| 401 | Identifiants incorrects |
| 404 | Enregistrement introuvable |
| 409 | Suppression impossible (données liées) |
| 500 | Erreur serveur ou SQL |

## 6. Explication des fonctions et mots-clés utilisés

| Élément | Rôle |
|---|---|
| `require('x')` | Importe un module ou un fichier |
| `module.exports` | Rend un élément disponible dans les autres fichiers |
| `express()` | Crée l'application (le serveur) |
| `express.Router()` | Crée un groupe de routes dans un fichier séparé |
| `app.use(...)` | Ajoute un middleware ou branche un routeur sur un chemin |
| `express.json()` | Middleware qui lit le JSON reçu et le met dans `req.body` |
| `app.listen(port)` | Démarre le serveur sur le port indiqué |
| `router.get/post/put/delete` | Définit une route pour la méthode HTTP correspondante (lire / ajouter / modifier / supprimer) |
| `req.body` | Données JSON envoyées par le client |
| `req.params` | Valeurs dans l'URL (`/:id`) |
| `req.query` | Filtres après le `?` dans l'URL |
| `res.json(données)` | Envoie la réponse en JSON |
| `res.status(code)` | Fixe le code HTTP (200, 201, 400, 404...) |
| `mysql.createPool()` | Crée un groupe de connexions MySQL réutilisables |
| `db.query(sql, [valeurs])` | Exécute une requête SQL ; chaque `?` est remplacé par une valeur (protège des injections SQL) |
| `async / await` | Attendre le résultat de MySQL avant de continuer |
| `insertId` | Identifiant auto-incrémenté de la ligne ajoutée |
| `affectedRows` | Nombre de lignes touchées (0 = introuvable) |
| `.map()` | Transforme chaque élément d'un tableau |
| `[...tab, x]` | Copie un tableau et ajoute `x` à la fin |
| `??` | Valeur de remplacement si la valeur est absente (`undefined`) |
| `SELECT / INSERT / UPDATE / DELETE` | Lire / ajouter / modifier / supprimer en SQL |
| `INNER JOIN` | Relie deux tables (consultation + patient) |
| `COALESCE(a, b)` | Retourne `a`, ou `b` si `a` est vide |
| `CURDATE()` | Date du jour en MySQL |

## 7. Tableau de bord (navigateur)

Après `npm start`, ouvrir **http://localhost:3000** dans le navigateur.

**Mise en place (une seule fois)** : dans phpMyAdmin, importer `database/extension.sql`
(il ajoute les tables médecin, secrétaire, rendez-vous et hospitalisation, avec quelques données de départ), puis `database/extension2.sql` (maladie et médecin du patient ; la table secrétaire devient **infirmière**). Chaque fichier est importé **une seule fois**, dans cet ordre.

Fonctionnalités :
- **Tableau de bord** : nombre de patients, médecins, secrétaires, consultations, rendez-vous à venir, patients hospitalisés ; liste des patients hospitalisés et des prochains rendez-vous.
- **Patients / Médecins / Infirmières** : barre de recherche (par code ou par nom ; les patients aussi par maladie ; les médecins aussi par spécialité), boutons Ajouter, Modifier, Supprimer.
- **Dossier du patient** (bouton *Dossier*) : étiquette *Hospitalisé actuellement / Déjà hospitalisé / Jamais hospitalisé*, toutes ses consultations (avec le médecin et sa spécialité), prescriptions, rendez-vous et hospitalisations, avec Ajouter / Modifier / Supprimer pour chacune.

### Nouveaux endpoints

| Route | Description |
|---|---|
| GET /api/patients?q=... | Recherche par code ou nom |
| GET /api/patients/:id/dossier | Dossier complet d'un patient |
| DELETE /api/patients/:id?dossier=oui | Supprime le patient et tout son dossier |
| GET, POST, PUT, DELETE /api/medecins | Gestion des médecins (`?q=` code, nom ou spécialité) |
| GET, POST, PUT, DELETE /api/infirmieres | Gestion des infirmières (`?q=` code ou nom) |
| GET, POST, PUT, DELETE /api/rendezvous | Rendez-vous (`?prochains=1` : à venir) |
| GET, POST, PUT, DELETE /api/hospitalisations | Hospitalisations (`?en_cours=1` : patients encore hospitalisés) |
| GET /api/stats | Chiffres du tableau de bord |
| GET /api/consultations, /api/rendezvous, /api/hospitalisations | Listes complètes (onglets du tableau de bord) |

Une consultation peut recevoir `Id_Medecin` : le nom et le téléphone du médecin sont alors remplis automatiquement.

### Fichiers ajoutés
`public/index.html`, `public/style.css`, `public/app.js` (tableau de bord), `routes/medecins.js`, `routes/infirmieres.js`, `routes/rendezvous.js`, `routes/hospitalisations.js`, `routes/stats.js`, `database/extension.sql`, `database/extension2.sql`.

### Formulaire « Ajouter patient »
Le formulaire demande : nom, prénom, sexe, téléphone, adresse, email, **maladie** (obligatoire) et **médecin** choisi dans une liste (nom + spécialité).
Trois questions Oui / Non créent automatiquement les données liées :
- **Consultation = Oui** : une consultation est ajoutée (diagnostic = la maladie) et comptée dans la liste des consultations.
- **Rendez-vous = Oui** : un champ *date* (et heure) apparaît ; le rendez-vous est créé avec le médecin choisi.
- **Hospitalisé = Oui** : un champ *date d'entrée* apparaît ; l'hospitalisation est créée (« En cours » tant qu'il n'y a pas de date de sortie).

Exemple pour Postman (`POST /api/patients`) :
```json
{
  "Nom": "Jean", "Prenom": "Marc", "Sexe": "Masculin",
  "Maladie": "Hypertension", "Id_Medecin": 1,
  "consultation": "Oui",
  "rendezvous": "Oui", "Date_RDV": "2027-01-15", "Heure_RDV": "10:00",
  "hospitalise": "Oui", "Date_Entree": "2026-12-09"
}
```
Sans `Maladie`, l'API répond 400. Une consultation ou un rendez-vous demande aussi un `Id_Medecin`.

## 8. Utilisateurs et connexion (comme dans le guide du prof)

| Méthode | URL | Rôle |
|---|---|---|
| POST | `/api/utilisateurs/login` | Connexion (`nomUtilisateur`, `motPasse`) |
| GET | `/api/utilisateurs` | Lister (sans mot de passe) |
| POST | `/api/utilisateurs` | Ajouter |
| PUT | `/api/utilisateurs/:Id_Utilisateur` | Modifier |
| DELETE | `/api/utilisateurs/:Id_Utilisateur` | Supprimer |

Corps JSON pour POST et PUT : `{ "nomUtilisateur": "prof", "motPasse": "pass2026", "role": "Administrateur" }`.
L'ancien chemin `/api/login` fonctionne toujours. Fichier : `routes/utilisateurs.js`.

## 9. Connexion dans le tableau de bord

`http://localhost:3000` affiche d'abord un écran de connexion (appel à `POST /api/utilisateurs/login`).
Comptes : `admin / admin123`, `med / med123`, `secretaire / secret123`. Le bouton « Se déconnecter » est dans le menu.
