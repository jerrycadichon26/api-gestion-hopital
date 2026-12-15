const express = require('express');   // framework web
const db = require('../db');           // connexion MySQL

const router = express.Router();       // groupe de routes /api/stats

// ---------- GET /api/stats : les chiffres du tableau de bord ----------
router.get('/', async (req, res) => {
  // Chaque (SELECT COUNT(*) ...) compte les lignes d'une table ; tout revient en une seule ligne
  const [lignes] = await db.query(`
    SELECT
      (SELECT COUNT(*) FROM patient) AS patients,
      (SELECT COUNT(*) FROM medecin) AS medecins,
      (SELECT COUNT(*) FROM infirmiere) AS infirmieres,
      (SELECT COUNT(*) FROM consultation) AS consultations,
      (SELECT COUNT(*) FROM rendezvous WHERE Date_RDV >= CURDATE()) AS rendezvous,
      (SELECT COUNT(*) FROM hospitalisation WHERE Date_Sortie IS NULL) AS hospitalises`);
  res.json(lignes[0]);  // lignes[0] = l'unique ligne de résultat
});

module.exports = router;  // exporte le routeur vers server.js
