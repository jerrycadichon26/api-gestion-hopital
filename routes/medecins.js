const express = require('express');             // framework web
const db = require('../db');                     // connexion MySQL
const { valeurs, modifier, transaction } = require('../utils');         // fonctions utilitaires

const router = express.Router();                 // groupe de routes /api/medecins

// Colonnes de la table medecin (sans Id_Medecin qui est auto-incrémenté)
const CHAMPS = ['Nom', 'Prenom', 'Specialite', 'Tel', 'Email'];

// ---------- LIRE : GET /api/medecins (?q=code, nom ou spécialité) ----------
router.get('/', async (req, res) => {
  const { q } = req.query;
  const [medecins] = q
    ? await db.query(
        `SELECT * FROM medecin
         WHERE Id_Medecin = ? OR Nom LIKE ? OR Prenom LIKE ? OR Specialite LIKE ?`,
        [q, `%${q}%`, `%${q}%`, `%${q}%`]
      )
    : await db.query('SELECT * FROM medecin ORDER BY Nom');
  res.json(medecins);
});

// ---------- LIRE un médecin : GET /api/medecins/:id ----------
router.get('/:id', async (req, res) => {
  const [medecins] = await db.query('SELECT * FROM medecin WHERE Id_Medecin = ?', [req.params.id]);
  if (medecins.length === 0) return res.status(404).json({ error: 'Médecin introuvable' });
  res.json(medecins[0]);
});

// ---------- AJOUTER : POST /api/medecins ----------
router.post('/', async (req, res) => {
  if (!req.body.Nom || !req.body.Prenom) {
    return res.status(400).json({ error: 'Nom et Prenom sont obligatoires' });
  }
  const [resultat] = await db.query(
    'INSERT INTO medecin (Nom, Prenom, Specialite, Tel, Email) VALUES (?, ?, ?, ?, ?)',
    valeurs(req.body, CHAMPS)
  );
  res.status(201).json({ message: 'Médecin ajouté', Id_Medecin: resultat.insertId });
});

// ---------- MODIFIER : PUT /api/medecins/:id ----------
router.put('/:id', async (req, res) => {
  const resultat = await modifier('medecin', 'Id_Medecin', req.params.id, req.body, CHAMPS);
  if (resultat.affectedRows === 0) return res.status(404).json({ error: 'Médecin introuvable' });
  res.json({ message: 'Médecin modifié' });
});

// ---------- SUPPRIMER : DELETE /api/medecins/:id ----------
router.delete('/:id', async (req, res) => {
  const id = req.params.id;
  // On détache le médecin de ses patients, consultations et rendez-vous, puis on le supprime (tout ou rien)
  const resultat = await transaction(async (connexion) => {
    await connexion.query('UPDATE patient SET Id_Medecin = NULL WHERE Id_Medecin = ?', [id]);
    await connexion.query('UPDATE consultation SET Id_Medecin = NULL WHERE Id_Medecin = ?', [id]);
    await connexion.query('UPDATE rendezvous SET Id_Medecin = NULL WHERE Id_Medecin = ?', [id]);
    const [suppression] = await connexion.query('DELETE FROM medecin WHERE Id_Medecin = ?', [id]);
    return suppression;
  });
  if (resultat.affectedRows === 0) return res.status(404).json({ error: 'Médecin introuvable' });
  res.json({ message: 'Médecin supprimé' });
});

module.exports = router;  // exporte le routeur vers server.js
