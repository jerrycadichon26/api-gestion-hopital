const db = require('./db');

// valeurs(body, champs) : prépare les valeurs à envoyer à MySQL.
//   body   = le corps JSON reçu (ex. { Nom: 'Jean', Prenom: 'Marc' })
//   champs = la liste des noms de champs voulus, dans l'ordre des "?" de la requête SQL
function valeurs(body, champs) {
  // ?? null : si le champ est absent (undefined), on met null (MySQL refuse undefined)
  return champs.map((champ) => body[champ] ?? null);
}

// modifier(table, colonneId, id, body, champs) : UPDATE qui ne touche QUE les champs envoyés.
//   Un champ absent du JSON garde son ancienne valeur (il n'est plus effacé).
//   Un champ envoyé avec null est volontairement vidé.
//   Les noms de table et de colonnes viennent du code (jamais du client) : pas de risque d'injection.
async function modifier(table, colonneId, id, body, champs) {
  const presents = champs.filter((champ) => body[champ] !== undefined);
  if (presents.length === 0) {
    throw Object.assign(new Error('Aucun champ à modifier'), { status: 400 });
  }
  const affectations = presents.map((champ) => `${champ} = ?`).join(', ');
  const [resultat] = await db.query(
    `UPDATE ${table} SET ${affectations} WHERE ${colonneId} = ?`,
    [...presents.map((champ) => body[champ]), id]
  );
  return resultat;  // resultat.affectedRows = 0 : la ligne n'existe pas
}

// transaction(travail) : exécute plusieurs requêtes "tout ou rien".
//   Si une requête échoue, TOUT est annulé (rollback) : rien n'est supprimé à moitié.
async function transaction(travail) {
  const connexion = await db.getConnection();  // une connexion réservée à cette transaction
  try {
    await connexion.beginTransaction();
    const resultat = await travail(connexion);
    await connexion.commit();                   // tout s'est bien passé : on valide
    return resultat;
  } catch (erreur) {
    await connexion.rollback();                 // une erreur : on annule tout
    throw erreur;
  } finally {
    connexion.release();                        // on rend la connexion au pool
  }
}

module.exports = { valeurs, modifier, transaction };