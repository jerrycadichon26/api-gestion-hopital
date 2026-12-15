const express = require('express');   // framework web
const db = require('../db');           // connexion MySQL

const router = express.Router();       // groupe de routes /api/prescriptions

// ---------- LIRE : GET /api/prescriptions (?no_consultation=1) ----------
router.get('/', async (req, res) => {
  const { no_consultation } = req.query;  // filtre optionnel
  const [prescriptions] = no_consultation
    ? await db.query('SELECT * FROM prescription WHERE no_consultation = ?', [no_consultation])
    : await db.query('SELECT * FROM prescription');
  res.json(prescriptions);
});

// ---------- AJOUTER : POST /api/prescriptions ----------
router.post('/', async (req, res) => {
  const { no_consultation, prescription } = req.body;
  if (!no_consultation || !prescription) {
    return res.status(400).json({ error: 'no_consultation et prescription sont obligatoires' });
  }
  await db.query('INSERT INTO prescription (no_consultation, prescription) VALUES (?, ?)', [
    no_consultation,
    prescription
  ]);
  res.status(201).json({ message: 'Prescription ajoutée' });
});

// ---------- SUPPRIMER : DELETE /api/prescriptions/:no_consultation (?prescription=texte) ----------
// La table n'a pas de clé primaire : sans ?prescription=, on supprime toutes celles de la consultation
router.delete('/:no_consultation', async (req, res) => {
  const { prescription } = req.query;
  const [resultat] = prescription
    ? await db.query('DELETE FROM prescription WHERE no_consultation = ? AND prescription = ?', [
        req.params.no_consultation,
        prescription
      ])
    : await db.query('DELETE FROM prescription WHERE no_consultation = ?', [req.params.no_consultation]);
  if (resultat.affectedRows === 0) return res.status(404).json({ error: 'Aucune prescription trouvée' });
  res.json({ message: 'Prescription(s) supprimée(s)' });
});

module.exports = router;  // exporte le routeur vers server.js
