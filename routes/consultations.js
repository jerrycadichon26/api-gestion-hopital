const express = require('express');             // framework web
const db = require('../db');                     // connexion MySQL
const { valeurs, modifier, transaction } = require('../utils');         // fonctions utilitaires

const router = express.Router();                 // groupe de routes /api/consultations

// Colonnes de la table consultation (sans no_Consultation qui est auto-incrémenté)
const CHAMPS = ['Id_Patient', 'Id_Medecin', 'Nom_Prenom_medecin', 'Telephone', 'Poids', 'Taille_cm', 'Diagnostique', 'Date_Consultation'];

// Requête de base : INNER JOIN relie chaque consultation à son patient,
// LEFT JOIN ajoute le médecin et sa spécialité s'il est connu
const SELECT_CONSULTATIONS = `
  SELECT c.*, p.Nom AS nom_patient, p.Prenom AS prenom_patient,
         m.Nom AS nom_medecin, m.Prenom AS prenom_medecin, m.Specialite
  FROM consultation c
  INNER JOIN patient p ON p.Id_Patient = c.Id_Patient
  LEFT JOIN medecin m ON m.Id_Medecin = c.Id_Medecin`;

// Si un Id_Medecin est envoyé, on remplit automatiquement le nom et le téléphone du médecin
async function completerMedecin(body) {
  if (!body.Id_Medecin) return;  // pas de médecin choisi : rien à faire
  const [medecins] = await db.query('SELECT * FROM medecin WHERE Id_Medecin = ?', [body.Id_Medecin]);
  if (medecins.length === 0) return;
  body.Nom_Prenom_medecin = `Dr ${medecins[0].Prenom} ${medecins[0].Nom}`;
  body.Telephone = medecins[0].Tel ?? '';
}

// ---------- LIRE : GET /api/consultations (?Id_Patient=1) ----------
router.get('/', async (req, res) => {
  const { Id_Patient } = req.query;  // filtre optionnel dans l'URL
  const [consultations] = Id_Patient
    ? await db.query(`${SELECT_CONSULTATIONS} WHERE c.Id_Patient = ?`, [Id_Patient])
    : await db.query(SELECT_CONSULTATIONS);
  res.json(consultations);
});

// ---------- AJOUTER : POST /api/consultations ----------
router.post('/', async (req, res) => {
  await completerMedecin(req.body);
  // Destructuration : on extrait 3 champs de req.body en une seule ligne
  const { Id_Patient, Nom_Prenom_medecin, Telephone } = req.body;
  if (!Id_Patient || !Nom_Prenom_medecin || !Telephone) {
    return res.status(400).json({ error: 'Id_Patient, Nom_Prenom_medecin et Telephone sont obligatoires' });
  }
  const [resultat] = await db.query(
    `INSERT INTO consultation
     (Id_Patient, Id_Medecin, Nom_Prenom_medecin, Telephone, Poids, Taille_cm, Diagnostique, Date_Consultation)
     VALUES (?, ?, ?, ?, ?, ?, ?, COALESCE(?, CURDATE()))`,
    valeurs(req.body, CHAMPS)
  );
  res.status(201).json({ message: 'Consultation ajoutée', no_Consultation: resultat.insertId });
});

// ---------- MODIFIER : PUT /api/consultations/:no ----------
router.put('/:no', async (req, res) => {
  await completerMedecin(req.body);
  const resultat = await modifier('consultation', 'no_Consultation', req.params.no, req.body, CHAMPS);
  if (resultat.affectedRows === 0) return res.status(404).json({ error: 'Consultation introuvable' });
  res.json({ message: 'Consultation modifiée' });
});

// ---------- SUPPRIMER : DELETE /api/consultations/:no ----------
router.delete('/:no', async (req, res) => {
  // D'abord les prescriptions liées, puis la consultation : en une seule transaction (tout ou rien)
  const resultat = await transaction(async (connexion) => {
    await connexion.query('DELETE FROM prescription WHERE no_consultation = ?', [req.params.no]);
    const [suppression] = await connexion.query('DELETE FROM consultation WHERE no_Consultation = ?', [req.params.no]);
    return suppression;
  });
  if (resultat.affectedRows === 0) return res.status(404).json({ error: 'Consultation introuvable' });
  res.json({ message: 'Consultation supprimée' });
});

module.exports = router;  // exporte le routeur vers server.js
