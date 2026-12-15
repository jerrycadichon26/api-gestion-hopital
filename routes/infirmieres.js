const express = require('express');             // framework web
const db = require('../db');                     // connexion MySQL
const { valeurs, modifier, transaction } = require('../utils');         // fonctions utilitaires

const router = express.Router();                 // groupe de routes /api/infirmieres

// Colonnes de la table infirmiere (sans Id_Infirmiere qui est auto-incrémenté)
const CHAMPS = ['Nom', 'Prenom', 'Tel', 'Email'];

// ---------- LIRE : GET /api/infirmieres (?q=code ou nom) ----------
router.get('/', async (req, res) => {
  const { q } = req.query;
  const [infirmieres] = q
    ? await db.query(
        'SELECT * FROM infirmiere WHERE Id_Infirmiere = ? OR Nom LIKE ? OR Prenom LIKE ?',
        [q, `%${q}%`, `%${q}%`]
      )
    : await db.query('SELECT * FROM infirmiere ORDER BY Nom');
  res.json(infirmieres);
});

// ---------- LIRE une infirmière : GET /api/infirmieres/:id ----------
router.get('/:id', async (req, res) => {
  const [infirmieres] = await db.query('SELECT * FROM infirmiere WHERE Id_Infirmiere = ?', [req.params.id]);
  if (infirmieres.length === 0) return res.status(404).json({ error: 'Infirmière introuvable' });
  res.json(infirmieres[0]);
});

// ---------- AJOUTER : POST /api/infirmieres ----------
router.post('/', async (req, res) => {
  if (!req.body.Nom || !req.body.Prenom) {
    return res.status(400).json({ error: 'Nom et Prenom sont obligatoires' });
  }
  const [resultat] = await db.query(
    'INSERT INTO infirmiere (Nom, Prenom, Tel, Email) VALUES (?, ?, ?, ?)',
    valeurs(req.body, CHAMPS)
  );
  res.status(201).json({ message: 'Infirmière ajoutée', Id_Infirmiere: resultat.insertId });
});

// ---------- MODIFIER : PUT /api/infirmieres/:id ----------
router.put('/:id', async (req, res) => {
  const resultat = await modifier('infirmiere', 'Id_Infirmiere', req.params.id, req.body, CHAMPS);
  if (resultat.affectedRows === 0) return res.status(404).json({ error: 'Infirmière introuvable' });
  res.json({ message: 'Infirmière modifiée' });
});

// ---------- SUPPRIMER : DELETE /api/infirmieres/:id ----------
router.delete('/:id', async (req, res) => {
  const [resultat] = await db.query('DELETE FROM infirmiere WHERE Id_Infirmiere = ?', [req.params.id]);
  if (resultat.affectedRows === 0) return res.status(404).json({ error: 'Infirmière introuvable' });
  res.json({ message: 'Infirmière supprimée' });
});

module.exports = router;  // exporte le routeur vers server.js
