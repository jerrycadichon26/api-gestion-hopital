// On importe Express, le framework qui crée le serveur web et les routes
const express = require('express');
const { exigerConnexion, ecritureReservee } = require('./auth');

// express() crée l'application (notre serveur)
const app = express();

// express.json() lit le JSON envoyé par le client et le place dans req.body
app.use(express.json());

// express.static() sert les fichiers du dossier "public" (le tableau de bord)
app.use(express.static('public'));

// ---------- Routes publiques : la connexion uniquement ----------
app.use('/api/login', require('./routes/login'));   // ancien chemin, gardé pour compatibilité
// /api/utilisateurs/login est public ; tout le reste de ce module est réservé à l'administrateur
app.use('/api/utilisateurs', require('./routes/utilisateurs'));

// ---------- Routes protégées : il faut être connecté ----------
// exigerConnexion : sans jeton valide -> 401
// ecritureReservee : seuls les rôles listés peuvent ajouter, modifier ou supprimer (la lecture reste libre)
app.use('/api/patients', exigerConnexion, require('./routes/patients'));
app.use('/api/consultations', exigerConnexion, require('./routes/consultations'));
app.use('/api/prescriptions', exigerConnexion, ecritureReservee('Administrateur', 'Medecin'), require('./routes/prescriptions'));
app.use('/api/rendezvous', exigerConnexion, require('./routes/rendezvous'));
app.use('/api/hospitalisations', exigerConnexion, require('./routes/hospitalisations'));
app.use('/api/medecins', exigerConnexion, ecritureReservee('Administrateur'), require('./routes/medecins'));
app.use('/api/infirmieres', exigerConnexion, ecritureReservee('Administrateur'), require('./routes/infirmieres'));
app.use('/api/stats', exigerConnexion, require('./routes/stats'));

// Si aucune route ci-dessus ne correspond, on arrive ici : erreur 404
app.use((req, res) => res.status(404).json({ error: 'Route introuvable' }));

// ---------- Gestion des erreurs ----------
// Un middleware à 4 paramètres (err, req, res, next) est un gestionnaire d'erreurs.
// Express 5 y envoie automatiquement toute erreur survenue dans une route async.
app.use((err, req, res, next) => {
  // JSON mal formé dans le corps de la requête : c'est une erreur du client -> 400
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'JSON invalide : vérifiez le corps de la requête' });
  }
  // Erreur volontaire de nos routes (ex. aucun champ à modifier)
  if (err.status === 400) {
    return res.status(400).json({ error: err.message });
  }
  // err.code vient de MySQL : on traduit les erreurs courantes en messages clairs
  if (err.code === 'ER_ROW_IS_REFERENCED_2') {
    return res.status(409).json({ error: 'Suppression impossible : des données y sont liées' });
  }
  if (err.code === 'ER_NO_REFERENCED_ROW_2') {
    return res.status(400).json({ error: 'Patient ou consultation inexistant(e)' });
  }
  if (err.code === 'ER_BAD_NULL_ERROR') {
    return res.status(400).json({ error: 'Un champ obligatoire est vide' });
  }
  // Toute autre erreur : 500 (erreur serveur ou SQL)
  res.status(500).json({ error: err.message });
});

const PORT = 3000;
app.listen(PORT, () => console.log(`Serveur démarré sur http://localhost:${PORT}`));