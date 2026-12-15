const express = require('express');   // framework web
const db = require('../db');           // connexion MySQL
const { creerSession } = require('../auth');

const router = express.Router();       // groupe de routes /api/login

// ---------- CONNEXION : POST /api/login ----------
// Corps attendu : { "nomUtilisateur": "admin", "motPasse": "admin123" }
router.post('/', async (req, res) => {
  const { nomUtilisateur, motPasse } = req.body;
  // On ne sélectionne pas motPasse : on ne renvoie jamais le mot de passe au client.
  const [utilisateurs] = await db.query(
    'SELECT Id_Utilisateur, nomUtilisateur, role FROM utilisateur WHERE nomUtilisateur = ? AND motPasse = ?',
    [nomUtilisateur, motPasse]
  );
  if (utilisateurs.length === 0) return res.status(401).json({ error: 'Identifiants incorrects' });
  // Identifiants bons : on crée la session et on renvoie le jeton avec l'utilisateur
  const token = creerSession(utilisateurs[0]);
  res.json({ message: 'Connexion réussie', utilisateur: utilisateurs[0], token });
});

module.exports = router;