// On importe la bibliothèque mysql2 (version "promise" pour utiliser async/await)
const mysql = require('mysql2/promise');

// createPool() crée un "pool" : un groupe de connexions MySQL réutilisables
const db = mysql.createPool({
  host: 'localhost',           // adresse du serveur MySQL (notre propre ordinateur)
  user: 'root',                // nom d'utilisateur MySQL (XAMPP/WAMP : root)
  password: '',                // mot de passe (vide par défaut sous XAMPP/WAMP)
  database: 'gestion_hopital', // nom de la base créée par le script SQL
  dateStrings: true            // renvoie les dates en texte simple (2026-12-08)
});

// module.exports rend "db" disponible dans les autres fichiers via require('../db')
module.exports = db;
