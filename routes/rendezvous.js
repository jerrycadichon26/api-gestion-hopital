const express = require('express');             // framework web
const db = require('../db');                     // connexion MySQL
const { valeurs, modifier, transaction } = require('../utils');         // fonctions utilitaires

const router = express.Router();                 // groupe de routes /api/rendezvous

// Colonnes de la table rendezvous (sans Id_RendezVous qui est auto-incrémenté)
const CHAMPS = ['Id_Patient', 'Id_Medecin', 'Date_RDV', 'Heure_RDV', 'Motif', 'Statut'];

// Requête de base : rendez-vous + patient + médecin (et sa spécialité)
const SELECT_RDV = `
  SELECT r.*, p.Nom AS nom_patient, p.Prenom AS prenom_patient,
         m.Nom AS nom_medecin, m.Prenom AS prenom_medecin, m.Specialite
  FROM rendezvous r
  INNER JOIN patient p ON p.Id_Patient = r.Id_Patient
  LEFT JOIN medecin m ON m.Id_Medecin = r.Id_Medecin`;

// ---------- LIRE : GET /api/rendezvous (?prochains=1) ----------
router.get('/', async (req, res) => {
  // ?prochains=1 : seulement les rendez-vous d'aujourd'hui et à venir
  const [rendezvous] = req.query.prochains
    ? await db.query(`${SELECT_RDV} WHERE r.Date_RDV >= CURDATE() ORDER BY r.Date_RDV, r.Heure_RDV`)
    : await db.query(`${SELECT_RDV} ORDER BY r.Date_RDV DESC`);
  res.json(rendezvous);
});

// ---------- AJOUTER : POST /api/rendezvous ----------
router.post('/', async (req, res) => {
  if (!req.body.Id_Patient || !req.body.Date_RDV) {
    return res.status(400).json({ error: 'Id_Patient et Date_RDV sont obligatoires' });
  }
  // COALESCE(?, 'Prévu') : statut "Prévu" si aucun statut n'est envoyé
  const [resultat] = await db.query(
    `INSERT INTO rendezvous (Id_Patient, Id_Medecin, Date_RDV, Heure_RDV, Motif, Statut)
     VALUES (?, ?, ?, ?, ?, COALESCE(?, 'Prévu'))`,
    valeurs(req.body, CHAMPS)
  );
  res.status(201).json({ message: 'Rendez-vous ajouté', Id_RendezVous: resultat.insertId });
});

// ---------- MODIFIER : PUT /api/rendezvous/:id ----------
router.put('/:id', async (req, res) => {
  const resultat = await modifier('rendezvous', 'Id_RendezVous', req.params.id, req.body, CHAMPS);
  if (resultat.affectedRows === 0) return res.status(404).json({ error: 'Rendez-vous introuvable' });
  res.json({ message: 'Rendez-vous modifié' });
});

// ---------- SUPPRIMER : DELETE /api/rendezvous/:id ----------
router.delete('/:id', async (req, res) => {
  const [resultat] = await db.query('DELETE FROM rendezvous WHERE Id_RendezVous = ?', [req.params.id]);
  if (resultat.affectedRows === 0) return res.status(404).json({ error: 'Rendez-vous introuvable' });
  res.json({ message: 'Rendez-vous supprimé' });
});

module.exports = router;  // exporte le routeur vers server.js
