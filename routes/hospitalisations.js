const express = require('express');             // framework web
const db = require('../db');                     // connexion MySQL
const { valeurs, modifier, transaction } = require('../utils');         // fonctions utilitaires

const router = express.Router();                 // groupe de routes /api/hospitalisations

// Colonnes de la table hospitalisation (sans Id_Hospitalisation qui est auto-incrémenté)
const CHAMPS = ['Id_Patient', 'Date_Entree', 'Date_Sortie', 'Motif', 'Chambre'];

// Requête de base : hospitalisation + nom du patient
const SELECT_HOSPITALISATIONS = `
  SELECT h.*, p.Nom AS nom_patient, p.Prenom AS prenom_patient
  FROM hospitalisation h
  INNER JOIN patient p ON p.Id_Patient = h.Id_Patient`;

// ---------- LIRE : GET /api/hospitalisations (?en_cours=1) ----------
router.get('/', async (req, res) => {
  // ?en_cours=1 : seulement les patients encore hospitalisés (pas de date de sortie)
  const [hospitalisations] = req.query.en_cours
    ? await db.query(`${SELECT_HOSPITALISATIONS} WHERE h.Date_Sortie IS NULL ORDER BY h.Date_Entree DESC`)
    : await db.query(`${SELECT_HOSPITALISATIONS} ORDER BY h.Date_Entree DESC`);
  res.json(hospitalisations);
});

// ---------- AJOUTER : POST /api/hospitalisations ----------
router.post('/', async (req, res) => {
  if (!req.body.Id_Patient) return res.status(400).json({ error: 'Id_Patient est obligatoire' });
  // COALESCE(?, CURDATE()) : date d'entrée = aujourd'hui si elle n'est pas envoyée
  const [resultat] = await db.query(
    `INSERT INTO hospitalisation (Id_Patient, Date_Entree, Date_Sortie, Motif, Chambre)
     VALUES (?, COALESCE(?, CURDATE()), ?, ?, ?)`,
    // Ordre des champs : Id_Patient, Date_Entree, Date_Sortie, Motif, Chambre
    valeurs(req.body, CHAMPS)
  );
  res.status(201).json({ message: 'Hospitalisation ajoutée', Id_Hospitalisation: resultat.insertId });
});

// ---------- MODIFIER : PUT /api/hospitalisations/:id ----------
router.put('/:id', async (req, res) => {
  const resultat = await modifier('hospitalisation', 'Id_Hospitalisation', req.params.id, req.body, CHAMPS);
  if (resultat.affectedRows === 0) return res.status(404).json({ error: 'Hospitalisation introuvable' });
  res.json({ message: 'Hospitalisation modifiée' });
});

// ---------- SUPPRIMER : DELETE /api/hospitalisations/:id ----------
router.delete('/:id', async (req, res) => {
  const [resultat] = await db.query('DELETE FROM hospitalisation WHERE Id_Hospitalisation = ?', [req.params.id]);
  if (resultat.affectedRows === 0) return res.status(404).json({ error: 'Hospitalisation introuvable' });
  res.json({ message: 'Hospitalisation supprimée' });
});

module.exports = router;  // exporte le routeur vers server.js
