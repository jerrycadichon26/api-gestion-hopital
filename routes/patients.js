const express = require('express');             // framework web
const db = require('../db');                     // connexion MySQL (db.js)
const { valeurs, modifier, transaction } = require('../utils');         // fonctions utilitaires (utils.js)

// Router() crée un mini-groupe de routes, branché dans server.js sur /api/patients
const router = express.Router();

// Colonnes de la table patient, dans l'ordre utilisé par les requêtes INSERT et UPDATE
const CHAMPS = ['Nom', 'Prenom', 'Sexe', 'Tel', 'Adresse', 'Email', 'Date_enregistrement', 'Maladie', 'Id_Medecin'];

// Requête de base : chaque patient + son médecin (et sa spécialité)
// + son nombre d'hospitalisations (total et en cours)
// Une hospitalisation est "en cours" tant que Date_Sortie est vide (IS NULL)
const SELECT_PATIENTS = `
  SELECT p.*, m.Nom AS nom_medecin, m.Prenom AS prenom_medecin, m.Specialite,
    (SELECT COUNT(*) FROM hospitalisation h WHERE h.Id_Patient = p.Id_Patient) AS nb_hospitalisations,
    (SELECT COUNT(*) FROM hospitalisation h WHERE h.Id_Patient = p.Id_Patient AND h.Date_Sortie IS NULL) AS en_cours
  FROM patient p
  LEFT JOIN medecin m ON m.Id_Medecin = p.Id_Medecin`;

// ---------- LIRE : GET /api/patients (?q=code, nom ou maladie) (?sexe=Masculin) ----------
router.get('/', async (req, res) => {
  const { q, sexe } = req.query;  // req.query = paramètres après le "?" dans l'URL
  let patients;
  if (q) {
    // Recherche par code exact OU par nom, prénom ou maladie contenant le texte (LIKE '%texte%')
    [patients] = await db.query(
      `${SELECT_PATIENTS} WHERE p.Id_Patient = ? OR p.Nom LIKE ? OR p.Prenom LIKE ? OR p.Maladie LIKE ?`,
      [q, `%${q}%`, `%${q}%`, `%${q}%`]
    );
  } else if (sexe) {
    [patients] = await db.query(`${SELECT_PATIENTS} WHERE p.Sexe = ?`, [sexe]);
  } else {
    [patients] = await db.query(SELECT_PATIENTS);
  }
  res.json(patients);  // on renvoie la liste en JSON (code 200 par défaut)
});

// ---------- DOSSIER COMPLET : GET /api/patients/:id/dossier ----------
// Retourne le patient + ses consultations, prescriptions, rendez-vous et hospitalisations
router.get('/:id/dossier', async (req, res) => {
  const id = req.params.id;  // req.params.id = la valeur de ":id" dans l'URL

  const [patients] = await db.query(`${SELECT_PATIENTS} WHERE p.Id_Patient = ?`, [id]);
  if (patients.length === 0) return res.status(404).json({ error: 'Patient introuvable' });

  // Consultations avec le médecin et sa spécialité (LEFT JOIN : garde la ligne même sans médecin)
  const [consultations] = await db.query(
    `SELECT c.*, m.Nom AS nom_medecin, m.Prenom AS prenom_medecin, m.Specialite
     FROM consultation c
     LEFT JOIN medecin m ON m.Id_Medecin = c.Id_Medecin
     WHERE c.Id_Patient = ?
     ORDER BY c.Date_Consultation DESC`,
    [id]
  );

  // Prescriptions de toutes les consultations de ce patient
  const [prescriptions] = await db.query(
    `SELECT p.* FROM prescription p
     INNER JOIN consultation c ON c.no_Consultation = p.no_consultation
     WHERE c.Id_Patient = ?`,
    [id]
  );

  // Rendez-vous avec le médecin et sa spécialité
  const [rendezvous] = await db.query(
    `SELECT r.*, m.Nom AS nom_medecin, m.Prenom AS prenom_medecin, m.Specialite
     FROM rendezvous r
     LEFT JOIN medecin m ON m.Id_Medecin = r.Id_Medecin
     WHERE r.Id_Patient = ?
     ORDER BY r.Date_RDV DESC`,
    [id]
  );

  const [hospitalisations] = await db.query(
    'SELECT * FROM hospitalisation WHERE Id_Patient = ? ORDER BY Date_Entree DESC',
    [id]
  );

  res.json({
    patient: patients[0],
    consultations,
    prescriptions,
    rendezvous,
    hospitalisations,
    deja_hospitalise: hospitalisations.length > 0,
    // .some() retourne true si au moins une hospitalisation n'a pas de date de sortie
    hospitalise_actuellement: hospitalisations.some((h) => h.Date_Sortie === null)
  });
});

// ---------- LIRE un patient : GET /api/patients/:id ----------
router.get('/:id', async (req, res) => {
  const [patients] = await db.query('SELECT * FROM patient WHERE Id_Patient = ?', [req.params.id]);
  // Tableau vide = aucun patient trouvé -> 404. "return" arrête la fonction ici.
  if (patients.length === 0) return res.status(404).json({ error: 'Patient introuvable' });
  res.json(patients[0]);  // on renvoie seulement le premier (et unique) résultat
});

// ---------- AJOUTER : POST /api/patients ----------
// Le corps JSON contient les champs du patient, plus (facultatif) :
//   consultation: "Oui"/"Non", rendezvous: "Oui"/"Non" + Date_RDV (+ Heure_RDV),
//   hospitalise: "Oui"/"Non" + Date_Entree
// Si la réponse est "Oui", la consultation / le rendez-vous / l'hospitalisation est créé(e) aussi
router.post('/', async (req, res) => {
  const b = req.body;  // raccourci pour req.body

  // Un patient doit avoir un nom, un prénom et une maladie
  if (!b.Nom || !b.Prenom || !b.Maladie) {
    return res.status(400).json({ error: 'Nom, Prenom et Maladie sont obligatoires' });  // 400 = mauvaise requête
  }

  const veutConsultation = b.consultation === 'Oui';
  const veutRendezvous = b.rendezvous === 'Oui';
  const veutHospitalisation = b.hospitalise === 'Oui';

  // On cherche le médecin choisi (il est nécessaire pour une consultation ou un rendez-vous)
  let medecin = null;
  if (b.Id_Medecin) {
    const [medecins] = await db.query('SELECT * FROM medecin WHERE Id_Medecin = ?', [b.Id_Medecin]);
    medecin = medecins[0];  // undefined si le médecin n'existe pas
  }
  if ((veutConsultation || veutRendezvous) && !medecin) {
    return res.status(400).json({ error: 'Choisissez un médecin' });
  }
  if (veutRendezvous && !b.Date_RDV) {
    return res.status(400).json({ error: 'Choisissez la date du rendez-vous' });
  }
  if (veutHospitalisation && !b.Date_Entree) {
    return res.status(400).json({ error: "Choisissez la date d'entrée de l'hospitalisation" });
  }

  // 1) On enregistre le patient. COALESCE(?, CURDATE()) = date envoyée, sinon la date du jour
  const [resultat] = await db.query(
    `INSERT INTO patient (Nom, Prenom, Sexe, Tel, Adresse, Email, Date_enregistrement, Maladie, Id_Medecin)
     VALUES (?, ?, ?, ?, ?, ?, COALESCE(?, CURDATE()), ?, ?)`,
    valeurs(b, CHAMPS)
  );
  const idPatient = resultat.insertId;  // l'Id_Patient auto-incrémenté qui vient d'être créé

  // 2) Consultation = Oui : on crée la consultation (le diagnostic est la maladie)
  if (veutConsultation) {
    await db.query(
      `INSERT INTO consultation
       (Id_Patient, Id_Medecin, Nom_Prenom_medecin, Telephone, Diagnostique, Date_Consultation)
       VALUES (?, ?, ?, ?, ?, CURDATE())`,
      [idPatient, medecin.Id_Medecin, `Dr ${medecin.Prenom} ${medecin.Nom}`, medecin.Tel ?? '', b.Maladie]
    );
  }

  // 3) Rendez-vous = Oui : on crée le rendez-vous à la date choisie
  if (veutRendezvous) {
    await db.query(
      'INSERT INTO rendezvous (Id_Patient, Id_Medecin, Date_RDV, Heure_RDV, Motif) VALUES (?, ?, ?, ?, ?)',
      [idPatient, medecin.Id_Medecin, b.Date_RDV, b.Heure_RDV ?? null, b.Maladie]
    );
  }

  // 4) Hospitalisé = Oui : on crée l'hospitalisation (sans date de sortie = patient encore hospitalisé)
  if (veutHospitalisation) {
    await db.query('INSERT INTO hospitalisation (Id_Patient, Date_Entree, Motif) VALUES (?, ?, ?)', [
      idPatient,
      b.Date_Entree,
      b.Maladie
    ]);
  }

  // 201 = créé
  res.status(201).json({ message: 'Patient ajouté', Id_Patient: idPatient });
});

// ---------- MODIFIER : PUT /api/patients/:id ----------
router.put('/:id', async (req, res) => {
  const resultat = await modifier('patient', 'Id_Patient', req.params.id, req.body, CHAMPS);
  if (resultat.affectedRows === 0) return res.status(404).json({ error: 'Patient introuvable' });
  res.json({ message: 'Patient modifié' });
});

// ---------- SUPPRIMER : DELETE /api/patients/:id (?dossier=oui) ----------
// Sans ?dossier=oui : refusé (409) si le patient a des consultations, rendez-vous, etc.
// Avec ?dossier=oui : on supprime d'abord tout son dossier, puis le patient
router.delete('/:id', async (req, res) => {
  const id = req.params.id;
  const dossier = req.query.dossier === 'oui';
  // Supprimer tout un dossier est une action lourde : réservée à l'administrateur
  if (dossier && req.utilisateur.role !== 'Administrateur') {
    return res.status(403).json({ error: 'Seul un administrateur peut supprimer un dossier complet' });
  }
  // transaction : si une suppression échoue, TOUT est annulé (rien n'est supprimé à moitié)
  const resultat = await transaction(async (connexion) => {
    if (dossier) {
      await connexion.query(
        'DELETE FROM prescription WHERE no_consultation IN (SELECT no_Consultation FROM consultation WHERE Id_Patient = ?)',
        [id]
      );
      await connexion.query('DELETE FROM consultation WHERE Id_Patient = ?', [id]);
      await connexion.query('DELETE FROM rendezvous WHERE Id_Patient = ?', [id]);
      await connexion.query('DELETE FROM hospitalisation WHERE Id_Patient = ?', [id]);
    }
    const [suppression] = await connexion.query('DELETE FROM patient WHERE Id_Patient = ?', [id]);
    return suppression;
  });
  if (resultat.affectedRows === 0) return res.status(404).json({ error: 'Patient introuvable' });
  res.json({ message: 'Patient supprimé' });
});

// On exporte le routeur pour que server.js puisse l'utiliser
module.exports = router;
