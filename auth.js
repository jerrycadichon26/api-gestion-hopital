// Gestion de la connexion : à la connexion, le serveur crée un "jeton" (token) aléatoire
// et se souvient de l'utilisateur qui lui correspond. Le client le renvoie ensuite dans
// l'en-tête  Authorization: Bearer <token>  à chaque requête.
const crypto = require('crypto');

// Jeton -> { utilisateur, expire }   (en mémoire : vidé quand le serveur redémarre)
const sessions = new Map();
const DUREE = 8 * 60 * 60 * 1000;  // une session dure 8 heures

// Crée une session pour l'utilisateur et retourne son jeton
function creerSession(utilisateur) {
  const token = crypto.randomUUID();
  sessions.set(token, { utilisateur, expire: Date.now() + DUREE });
  return token;
}

// Lit le jeton dans l'en-tête Authorization (ou null s'il est absent)
function lireToken(req) {
  const entete = req.headers.authorization || '';
  return entete.startsWith('Bearer ') ? entete.slice(7) : null;
}

// Supprime la session de la requête (déconnexion)
function fermerSession(req) {
  const token = lireToken(req);
  if (token) sessions.delete(token);
}

// Middleware : refuse (401) toute requête sans jeton valide
function exigerConnexion(req, res, next) {
  const token = lireToken(req);
  const session = token && sessions.get(token);
  if (!session || session.expire < Date.now()) {
    if (token) sessions.delete(token);
    return res.status(401).json({ error: 'Connexion requise' });
  }
  req.utilisateur = session.utilisateur;  // les routes savent ainsi qui fait la requête
  next();
}

// Middleware : refuse (403) si le rôle de l'utilisateur n'est pas dans la liste
function exigerRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.utilisateur.role)) {
      return res.status(403).json({ error: 'Accès refusé pour votre rôle' });
    }
    next();
  };
}

// Même chose, mais seulement pour les écritures (POST, PUT, DELETE) : la lecture reste libre
function ecritureReservee(...roles) {
  return (req, res, next) =>
    req.method === 'GET' ? next() : exigerRole(...roles)(req, res, next);
}

module.exports = { creerSession, fermerSession, exigerConnexion, exigerRole, ecritureReservee };