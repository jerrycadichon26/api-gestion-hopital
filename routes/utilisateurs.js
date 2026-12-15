const express = require('express');             // framework web
const db = require('../db');                     // connexion MySQL
const { valeurs, modifier } = require('../utils');
const { creerSession, fermerSession, exigerConnexion, exigerRole } = require('../auth');

const router = express.Router();                 // groupe de routes /api/utilisateurs

// Colonnes modifiables de la table utilisateur (sans Id_Utilisateur)
const CHAMPS = ['nomUtilisateur', 'motPasse', 'role'];

// ---------- CONNEXION : POST /api/utilisateurs/login (publique) ----------
// Corps : { "nomUtilisateur": "admin", "motPasse": "admin123" }
router.post('/login', async (req, res) => {
  const { nomUtilisateur, motPasse } = req.body;
  const [utilisateurs] = await db.query(
    'SELECT Id_Utilisateur, nomUtilisateur, role FROM utilisateur WHERE nomUtilisateur = ? AND motPasse = ?',
    [nomUtilisateur, motPasse]
  );
  if (utilisateurs.length === 0) return res.status(401).json({ error: 'Identifiants incorrects' });
  const token = creerSession(utilisateurs[0]);   // jeton à renvoyer dans Authorization: Bearer ...
  res.json({ message: 'Connexion réussie', utilisateur: utilisateurs[0], token });
});

// ---------- DÉCONNEXION : POST /api/utilisateurs/logout (connecté) ----------
router.post('/logout', exigerConnexion, (req, res) => {
  fermerSession(req);
  res.json({ message: 'Déconnexion réussie' });
});

// ---------- Tout ce qui suit est réservé à l'administrateur ----------
router.use(exigerConnexion, exigerRole('Administrateur'));

// ---------- LIRE : GET /api/utilisateurs ----------
// ?role=Medecin (optionnel) filtre par rôle. On ne renvoie jamais le mot de passe.
router.get('/', async (req, res) => {
  const { role } = req.query;
  const [utilisateurs] = role
    ? await db.query('SELECT Id_Utilisateur, nomUtilisateur, role FROM utilisateur WHERE role = ?', [role])
    : await db.query('SELECT Id_Utilisateur, nomUtilisateur, role FROM utilisateur');
  res.json(utilisateurs);
});

// ---------- LIRE un utilisateur : GET /api/utilisateurs/:id ----------
router.get('/:id', async (req, res) => {
  const [utilisateurs] = await db.query(
    'SELECT Id_Utilisateur, nomUtilisateur, role FROM utilisateur WHERE Id_Utilisateur = ?',
    [req.params.id]
  );
  if (utilisateurs.length === 0) return res.status(404).json({ error: 'Utilisateur introuvable' });
  res.json(utilisateurs[0]);
});

// ---------- AJOUTER : POST /api/utilisateurs ----------
router.post('/', async (req, res) => {
  if (!req.body.nomUtilisateur || !req.body.motPasse) {
    return res.status(400).json({ error: 'nomUtilisateur et motPasse sont obligatoires' });
  }
  // Id_Utilisateur n'est pas auto-incrémenté dans le dump : on prend le plus grand + 1
  const [[ligne]] = await db.query('SELECT COALESCE(MAX(Id_Utilisateur), 0) + 1 AS id FROM utilisateur');
  await db.query(
    'INSERT INTO utilisateur (Id_Utilisateur, nomUtilisateur, motPasse, role) VALUES (?, ?, ?, ?)',
    [ligne.id, ...valeurs(req.body, CHAMPS)]
  );
  res.status(201).json({ message: 'Utilisateur ajouté', Id_Utilisateur: ligne.id });
});

// ---------- MODIFIER : PUT /api/utilisateurs/:id ----------
// Seuls les champs envoyés changent. Un motPasse absent ou vide est ignoré (l'ancien est gardé).
router.put('/:id', async (req, res) => {
  if (!req.body.motPasse) delete req.body.motPasse;
  const resultat = await modifier('utilisateur', 'Id_Utilisateur', req.params.id, req.body, CHAMPS);
  if (resultat.affectedRows === 0) return res.status(404).json({ error: 'Utilisateur introuvable' });
  res.json({ message: 'Utilisateur modifié' });
});

// ---------- SUPPRIMER : DELETE /api/utilisateurs/:id ----------
router.delete('/:id', async (req, res) => {
  const [resultat] = await db.query('DELETE FROM utilisateur WHERE Id_Utilisateur = ?', [req.params.id]);
  if (resultat.affectedRows === 0) return res.status(404).json({ error: 'Utilisateur introuvable' });
  res.json({ message: 'Utilisateur supprimé' });
});

module.exports = router;  // exporte le routeur vers server.js