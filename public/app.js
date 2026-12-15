// =====================================================
//  Tableau de bord Gestion Hôpital (JavaScript du navigateur)
//  Il communique avec l'API REST du serveur avec fetch()
// =====================================================

const API = '/api';
let dossier = null;      // données du dossier patient actuellement ouvert
let listeMedecins = [];  // médecins, pour les listes déroulantes

// ---------- Outils ----------

// Protège contre l'injection de HTML : remplace < > & " ' par leur code
function esc(texte) {
  const codes = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(texte ?? '').replace(/[&<>"']/g, (c) => codes[c]);
}

// Date du jour au format AAAA-MM-JJ
function aujourdhui() {
  return new Date().toLocaleDateString('en-CA');
}

// Envoie une requête à l'API et retourne { ok, status, data }
async function appel(url, methode = 'GET', corps) {
  try {
    const reponse = await fetch(API + url, {
      method: methode,
      headers: {
        'Content-Type': 'application/json',
        // le jeton reçu à la connexion prouve à l'API que nous sommes connecté
        Authorization: 'Bearer ' + sessionStorage.getItem('token')
      },
      body: corps ? JSON.stringify(corps) : undefined
    });
    // 401 = session expirée (ou serveur redémarré) : retour à l'écran de connexion
    if (reponse.status === 401) {
      sessionStorage.clear();
      location.reload();
    }
    return { ok: reponse.ok, status: reponse.status, data: await reponse.json() };
  } catch {
    return { ok: false, status: 0, data: { error: 'Serveur inaccessible' } };
  }
}

// Affiche un petit message pendant 3 secondes
function message(texte, erreur = false) {
  const zone = document.getElementById('message');
  zone.textContent = texte;
  zone.className = 'visible ' + (erreur ? 'erreur' : 'succes');
  setTimeout(() => (zone.className = ''), 3000);
}

// Ouvre / ferme une fenêtre (modale)
function ouvrir(id, html) {
  const fenetre = document.getElementById(id);
  fenetre.querySelector('.contenu').innerHTML = html;
  fenetre.classList.add('ouverte');
}

function fermer(id) {
  document.getElementById(id).classList.remove('ouverte');
}

// Construit un tableau HTML.
//   colonnes = [['Titre', 'champ' ou fonction(ligne)]]  (une fonction retourne du HTML)
//   actions  = fonction(ligne) qui retourne les boutons de la ligne (facultatif)
function tableHtml(colonnes, lignes, actions) {
  if (lignes.length === 0) return '<p class="vide">Aucun résultat.</p>';
  const entetes = colonnes.map((c) => `<th>${c[0]}</th>`).join('') + (actions ? '<th></th>' : '');
  const corps = lignes
    .map((ligne) => {
      const cellules = colonnes
        .map((c) => `<td>${typeof c[1] === 'function' ? c[1](ligne) : esc(ligne[c[1]])}</td>`)
        .join('');
      return `<tr>${cellules}${actions ? `<td class="actions">${actions(ligne)}</td>` : ''}</tr>`;
    })
    .join('');
  return `<div class="table-wrap"><table><thead><tr>${entetes}</tr></thead><tbody>${corps}</tbody></table></div>`;
}

// Étiquette de statut d'hospitalisation d'un patient
function badge(patient) {
  if (patient.en_cours > 0) return '<span class="badge rouge">Hospitalisé actuellement</span>';
  if (patient.nb_hospitalisations > 0) return '<span class="badge orange">Déjà hospitalisé</span>';
  return '<span class="badge gris">Jamais hospitalisé</span>';
}

// Nom complet du médecin d'une ligne (patient, consultation ou rendez-vous)
function nomMedecin(ligne) {
  if (ligne.nom_medecin) return `Dr ${ligne.prenom_medecin} ${ligne.nom_medecin}`;
  return ligne.Nom_Prenom_medecin ?? '';
}

// Charge la liste des médecins (pour les listes déroulantes)
async function chargerMedecins() {
  const { data } = await appel('/medecins');
  listeMedecins = Array.isArray(data) ? data : [];
}

// Options de la liste déroulante des médecins ("vide" = texte de la première option, facultatif)
function optionsMedecins(vide) {
  const options = listeMedecins.map((m) => [m.Id_Medecin, `Dr ${m.Prenom} ${m.Nom} (${m.Specialite ?? '-'})`]);
  return vide ? [['', vide], ...options] : options;
}

// Colonne "sortie" d'une hospitalisation : date de sortie ou "En cours"
function colonneSortie(h) {
  return h.Date_Sortie ? esc(h.Date_Sortie) : '<span class="badge rouge">En cours</span>';
}

// Colonnes du tableau des rendez-vous (avecPatient = ajoute le nom du patient)
function colonnesRendezvous(avecPatient) {
  const colonnes = [
    ['Date', 'Date_RDV'],
    ['Heure', (r) => esc((r.Heure_RDV ?? '').slice(0, 5))],
    ['Médecin', (r) => esc(nomMedecin(r))],
    ['Spécialité', 'Specialite'],
    ['Motif', 'Motif'],
    ['Statut', 'Statut']
  ];
  if (avecPatient) colonnes.splice(2, 0, ['Patient', (r) => esc(`${r.prenom_patient} ${r.nom_patient}`)]);
  return colonnes;
}

// ---------- Description des 3 listes avec recherche et Ajouter / Modifier / Supprimer ----------
const entites = {
  patients: {
    titre: 'Patient',
    pluriel: 'Patients',
    cle: 'Id_Patient',
    recherche: 'Chercher un patient par code, nom ou maladie...',
    colonnes: [
      ['Code', 'Id_Patient'], ['Nom', 'Nom'], ['Prénom', 'Prenom'], ['Sexe', 'Sexe'],
      ['Maladie', 'Maladie'],
      ['Médecin', (p) => (p.nom_medecin ? `${esc(nomMedecin(p))}<br><small class="gris">${esc(p.Specialite)}</small>` : '')],
      ['Téléphone', 'Tel'], ['Hospitalisation', badge]
    ],
    defaut: () => ({ consultation: 'Non', rendezvous: 'Non', hospitalise: 'Non', Date_RDV: aujourdhui(), Date_Entree: aujourdhui() }),
    // ajout = true pour le formulaire d'ajout (il contient en plus les questions Oui / Non)
    champs: (ajout) => {
      const champs = [
        { nom: 'Nom', label: 'Nom', requis: true },
        { nom: 'Prenom', label: 'Prénom', requis: true },
        { nom: 'Sexe', label: 'Sexe', type: 'select', options: ['Masculin', 'Féminin'] },
        { nom: 'Tel', label: 'Téléphone', max: 20 },
        { nom: 'Adresse', label: 'Adresse' },
        { nom: 'Email', label: 'Email', type: 'email' },
        { nom: 'Maladie', label: 'Maladie', requis: true },
        {
          nom: 'Id_Medecin', label: 'Médecin (selon la maladie)', type: 'select', requis: ajout,
          options: optionsMedecins(ajout ? '— Choisir un médecin —' : '— Aucun —')
        }
      ];
      if (!ajout) {
        champs.push({ nom: 'Date_enregistrement', label: "Date d'enregistrement", type: 'date' });
        return champs;
      }
      // "si: ['rendezvous', 'Oui']" = le champ n'apparaît que si rendezvous = Oui
      return champs.concat([
        { nom: 'consultation', label: 'Consultation', type: 'select', options: ['Non', 'Oui'] },
        { nom: 'rendezvous', label: 'Rendez-vous', type: 'select', options: ['Non', 'Oui'] },
        { nom: 'Date_RDV', label: 'Date du rendez-vous', type: 'date', requis: true, si: ['rendezvous', 'Oui'] },
        { nom: 'Heure_RDV', label: 'Heure du rendez-vous', type: 'time', si: ['rendezvous', 'Oui'] },
        { nom: 'hospitalise', label: 'Hospitalisé', type: 'select', options: ['Non', 'Oui'] },
        { nom: 'Date_Entree', label: "Date d'entrée à l'hôpital", type: 'date', requis: true, si: ['hospitalise', 'Oui'] }
      ]);
    }
  },
  medecins: {
    titre: 'Médecin',
    pluriel: 'Médecins',
    cle: 'Id_Medecin',
    recherche: 'Chercher un médecin par code, nom ou spécialité...',
    colonnes: [
      ['Code', 'Id_Medecin'], ['Nom', 'Nom'], ['Prénom', 'Prenom'],
      ['Spécialité', 'Specialite'], ['Téléphone', 'Tel'], ['Email', 'Email']
    ],
    champs: () => [
      { nom: 'Nom', label: 'Nom', requis: true },
      { nom: 'Prenom', label: 'Prénom', requis: true },
      { nom: 'Specialite', label: 'Spécialité' },
      { nom: 'Tel', label: 'Téléphone', max: 15 },
      { nom: 'Email', label: 'Email', type: 'email' }
    ]
  },
  infirmieres: {
    titre: 'Infirmière',
    pluriel: 'Infirmières',
    cle: 'Id_Infirmiere',
    recherche: 'Chercher une infirmière par code ou par nom...',
    colonnes: [
      ['Code', 'Id_Infirmiere'], ['Nom', 'Nom'], ['Prénom', 'Prenom'],
      ['Téléphone', 'Tel'], ['Email', 'Email']
    ],
    champs: () => [
      { nom: 'Nom', label: 'Nom', requis: true },
      { nom: 'Prenom', label: 'Prénom', requis: true },
      { nom: 'Tel', label: 'Téléphone', max: 20 },
      { nom: 'Email', label: 'Email', type: 'email' }
    ]
  }
};

// ---------- Description des 3 listes en lecture seule (toutes les consultations, etc.) ----------
const listes = {
  consultations: {
    pluriel: 'Consultations',
    colonnes: [
      ['N°', 'no_Consultation'], ['Date', 'Date_Consultation'],
      ['Patient', (c) => esc(`${c.prenom_patient} ${c.nom_patient}`)],
      ['Médecin', (c) => esc(nomMedecin(c))], ['Spécialité', 'Specialite'], ['Diagnostic', 'Diagnostique']
    ]
  },
  rendezvous: {
    pluriel: 'Rendez-vous',
    colonnes: colonnesRendezvous(true)
  },
  hospitalisations: {
    pluriel: 'Hospitalisations',
    colonnes: [
      ['Patient', (h) => esc(`${h.prenom_patient} ${h.nom_patient}`)],
      ['Entrée', 'Date_Entree'], ['Sortie', colonneSortie], ['Chambre', 'Chambre'], ['Motif', 'Motif']
    ]
  }
};

// Crée tous les onglets (sauf l'accueil) à partir des descriptions ci-dessus
function construireOnglets() {
  let html = '';
  for (const nom in entites) {
    const e = entites[nom];
    html += `
      <section id="${nom}" class="onglet">
        <div class="entete">
          <h2>${e.pluriel}</h2>
          <button class="btn" onclick="ajouter('${nom}')">+ Ajouter ${e.titre.toLowerCase()}</button>
        </div>
        <input id="recherche-${nom}" class="recherche" type="search"
               placeholder="${e.recherche}" oninput="chargerListe('${nom}')">
        <div id="liste-${nom}"></div>
      </section>`;
  }
  for (const nom in listes) {
    html += `
      <section id="${nom}" class="onglet">
        <div class="entete"><h2>${listes[nom].pluriel}</h2></div>
        <div id="liste-${nom}" class="espace"></div>
      </section>`;
  }
  document.getElementById('onglets').insertAdjacentHTML('beforeend', html);
}

// ---------- Navigation ----------
function afficherOnglet(nom) {
  document.querySelectorAll('.onglet').forEach((s) => s.classList.toggle('actif', s.id === nom));
  document.querySelectorAll('.menu button').forEach((b) => b.classList.toggle('actif', b.dataset.onglet === nom));
  if (nom === 'accueil') chargerAccueil();
  else if (entites[nom]) chargerListe(nom);
  else chargerListeSimple(nom);
}

// ---------- Tableau de bord (accueil) ----------
async function chargerAccueil() {
  const { data: stats } = await appel('/stats');
  const cartes = [
    ['Patients', stats.patients], ['Médecins', stats.medecins], ['Infirmières', stats.infirmieres],
    ['Consultations', stats.consultations], ['Rendez-vous à venir', stats.rendezvous],
    ['Hospitalisés', stats.hospitalises]
  ];
  document.getElementById('stats').innerHTML = cartes
    .map((c) => `<div class="carte"><div class="nombre">${esc(c[1])}</div><div class="nom">${c[0]}</div></div>`)
    .join('');

  const { data: hospitalises } = await appel('/hospitalisations?en_cours=1');
  document.getElementById('accueil-hospitalises').innerHTML = tableHtml(
    [
      ['Patient', (h) => esc(`${h.prenom_patient} ${h.nom_patient}`)],
      ['Entrée', 'Date_Entree'], ['Chambre', 'Chambre'], ['Motif', 'Motif']
    ],
    hospitalises
  );

  const { data: rendezvous } = await appel('/rendezvous?prochains=1');
  document.getElementById('accueil-rendezvous').innerHTML = tableHtml(colonnesRendezvous(true), rendezvous);
}

// ---------- Listes ----------

// Liste avec recherche et boutons (patients, médecins, infirmières)
async function chargerListe(nom) {
  const e = entites[nom];
  const q = document.getElementById('recherche-' + nom).value.trim();
  const { ok, data } = await appel(`/${nom}` + (q ? `?q=${encodeURIComponent(q)}` : ''));
  if (!ok) return message(data.error, true);

  const actions = (ligne) => {
    const id = ligne[e.cle];
    const dossierBtn = nom === 'patients' ? `<button class="btn petit" onclick="voirDossier(${id})">Dossier</button>` : '';
    return `${dossierBtn}
      <button class="btn petit sec" onclick="modifier('${nom}', ${id})">Modifier</button>
      <button class="btn petit danger" onclick="supprimer('${nom}', ${id})">Supprimer</button>`;
  };
  document.getElementById('liste-' + nom).innerHTML = tableHtml(e.colonnes, data, actions);
}

// Liste en lecture seule (consultations, rendez-vous, hospitalisations)
async function chargerListeSimple(nom) {
  const { ok, data } = await appel(`/${nom}`);
  if (!ok) return message(data.error, true);
  document.getElementById('liste-' + nom).innerHTML = tableHtml(listes[nom].colonnes, data);
}

// ---------- Formulaire générique ----------
//   champs  = liste de { nom, label, type, options, requis, max, si }
//   valeurs = valeurs de départ (vide pour un ajout)
//   enregistrer = fonction(corps) appelée à l'envoi du formulaire
function ouvrirFormulaire(titre, champs, valeurs, enregistrer) {
  const lignes = champs
    .map((c) => {
      const valeur = valeurs[c.nom] ?? '';
      let saisie;
      if (c.type === 'select') {
        const options = c.options
          .map((o) => {
            const [v, t] = Array.isArray(o) ? o : [o, o];  // "texte" ou [valeur, texte]
            return `<option value="${esc(v)}" ${String(v) === String(valeur) ? 'selected' : ''}>${esc(t)}</option>`;
          })
          .join('');
        saisie = `<select name="${c.nom}" ${c.requis ? 'required' : ''}>${options}</select>`;
      } else if (c.type === 'textarea') {
        saisie = `<textarea name="${c.nom}">${esc(valeur)}</textarea>`;
      } else {
        saisie = `<input type="${c.type || 'text'}" name="${c.nom}" value="${esc(valeur)}"
                   ${c.type === 'number' ? 'step="any"' : ''} ${c.max ? `maxlength="${c.max}"` : ''}
                   ${c.requis ? 'required' : ''}>`;
      }
      // data-si / data-valeur : le champ n'est visible que si le champ "si" a cette valeur
      const condition = c.si ? `data-si="${c.si[0]}" data-valeur="${c.si[1]}"` : '';
      return `<label ${condition}>${c.label}${saisie}</label>`;
    })
    .join('');

  ouvrir('fenetre2', `
    <h3>${titre}</h3>
    <form id="formulaire">
      ${lignes}
      <div class="boutons">
        <button class="btn" type="submit">Enregistrer</button>
        <button class="btn sec" type="button" onclick="fermer('fenetre2')">Annuler</button>
      </div>
    </form>`);

  const formulaire = document.getElementById('formulaire');

  // Affiche ou cache les champs conditionnels (ex. la date du rendez-vous si rendezvous = Oui)
  // Un champ caché est aussi désactivé : il n'est donc ni vérifié ni envoyé
  const majChampsConditionnels = () => {
    formulaire.querySelectorAll('label[data-si]').forEach((label) => {
      const visible = formulaire.elements[label.dataset.si].value === label.dataset.valeur;
      label.hidden = !visible;
      label.querySelectorAll('input, select, textarea').forEach((champ) => (champ.disabled = !visible));
    });
  };
  formulaire.onchange = majChampsConditionnels;  // à chaque changement de choix
  majChampsConditionnels();                      // et une fois au départ

  formulaire.onsubmit = async (evenement) => {
    evenement.preventDefault();                                        // évite de recharger la page
    const corps = Object.fromEntries(new FormData(evenement.target));  // formulaire -> objet
    for (const cle in corps) if (corps[cle] === '') corps[cle] = null; // champ vide -> null
    await enregistrer(corps);
  };
}

// Envoie les données à l'API, affiche le résultat, ferme le formulaire puis rafraîchit
async function sauver(url, methode, corps, apres) {
  const { ok, data } = await appel(url, methode, corps);
  if (!ok) return message(data.error || 'Erreur', true);
  message(data.message || 'Enregistré');
  fermer('fenetre2');
  apres();
}

// ---------- Ajouter / Modifier / Supprimer (patients, médecins, infirmières) ----------
async function ajouter(nom) {
  const e = entites[nom];
  if (nom === 'patients') await chargerMedecins();  // pour la liste déroulante des médecins
  ouvrirFormulaire(`Ajouter ${e.titre.toLowerCase()}`, e.champs(true), e.defaut ? e.defaut() : {}, (corps) =>
    sauver(`/${nom}`, 'POST', corps, () => chargerListe(nom))
  );
}

async function modifier(nom, id) {
  const e = entites[nom];
  if (nom === 'patients') await chargerMedecins();
  const { ok, data } = await appel(`/${nom}/${id}`);  // on charge les valeurs actuelles
  if (!ok) return message(data.error, true);
  ouvrirFormulaire(`Modifier ${e.titre.toLowerCase()}`, e.champs(false), data, (corps) =>
    sauver(`/${nom}/${id}`, 'PUT', corps, () => chargerListe(nom))
  );
}

async function supprimer(nom, id) {
  if (!confirm('Supprimer définitivement ?')) return;
  let reponse = await appel(`/${nom}/${id}`, 'DELETE');

  // Un patient qui a un dossier (code 409) : on propose de supprimer tout son dossier
  if (reponse.status === 409 && nom === 'patients') {
    if (!confirm('Ce patient a un dossier (consultations, rendez-vous...). Supprimer aussi tout son dossier ?')) return;
    reponse = await appel(`/${nom}/${id}?dossier=oui`, 'DELETE');
  }
  if (!reponse.ok) return message(reponse.data.error, true);
  message(reponse.data.message);
  chargerListe(nom);
}

// =====================================================
//  Dossier d'un patient
// =====================================================

// Description des sections du dossier qui ont ajout / modification / suppression
const sections = {
  consultations: {
    titre: 'Consultations',
    ressource: 'consultations',
    cle: 'no_Consultation',
    colonnes: [
      ['N°', 'no_Consultation'], ['Date', 'Date_Consultation'],
      ['Médecin', (c) => esc(nomMedecin(c))], ['Spécialité', 'Specialite'],
      ['Poids (kg)', 'Poids'], ['Taille (cm)', 'Taille_cm'], ['Diagnostic', 'Diagnostique']
    ],
    defaut: () => ({ Date_Consultation: aujourdhui() }),
    champs: () => [
      { nom: 'Id_Medecin', label: 'Médecin', type: 'select', options: optionsMedecins('— Choisir un médecin —'), requis: true },
      { nom: 'Date_Consultation', label: 'Date', type: 'date' },
      { nom: 'Poids', label: 'Poids (kg)', type: 'number' },
      { nom: 'Taille_cm', label: 'Taille (cm)', type: 'number' },
      { nom: 'Diagnostique', label: 'Diagnostic', type: 'textarea' }
    ]
  },
  rendezvous: {
    titre: 'Rendez-vous',
    ressource: 'rendezvous',
    cle: 'Id_RendezVous',
    colonnes: colonnesRendezvous(false),
    defaut: () => ({ Date_RDV: aujourdhui(), Statut: 'Prévu' }),
    champs: () => [
      { nom: 'Id_Medecin', label: 'Médecin', type: 'select', options: optionsMedecins('— Aucun —') },
      { nom: 'Date_RDV', label: 'Date', type: 'date', requis: true },
      { nom: 'Heure_RDV', label: 'Heure', type: 'time' },
      { nom: 'Motif', label: 'Motif' },
      { nom: 'Statut', label: 'Statut', type: 'select', options: ['Prévu', 'Terminé', 'Annulé'] }
    ]
  },
  hospitalisations: {
    titre: 'Hospitalisations',
    ressource: 'hospitalisations',
    cle: 'Id_Hospitalisation',
    colonnes: [['Entrée', 'Date_Entree'], ['Sortie', colonneSortie], ['Chambre', 'Chambre'], ['Motif', 'Motif']],
    defaut: () => ({ Date_Entree: aujourdhui() }),
    champs: () => [
      { nom: 'Date_Entree', label: "Date d'entrée", type: 'date', requis: true },
      { nom: 'Date_Sortie', label: 'Date de sortie (vide = encore hospitalisé)', type: 'date' },
      { nom: 'Chambre', label: 'Chambre' },
      { nom: 'Motif', label: 'Motif' }
    ]
  }
};

// Ouvre le dossier complet d'un patient
async function voirDossier(id) {
  await chargerMedecins();  // pour les listes déroulantes

  const { ok, data } = await appel(`/patients/${id}/dossier`);
  if (!ok) return message(data.error, true);
  dossier = data;
  afficherDossier();
}

// Recharge le dossier ouvert (après un ajout, une modification ou une suppression)
async function rechargerDossier() {
  const { ok, data } = await appel(`/patients/${dossier.patient.Id_Patient}/dossier`);
  if (ok) {
    dossier = data;
    afficherDossier();
  }
  chargerListe('patients');  // met à jour la liste des patients derrière la fenêtre
}

function afficherDossier() {
  const p = dossier.patient;
  let statut = '<span class="badge gris">Jamais hospitalisé</span>';
  if (dossier.hospitalise_actuellement) statut = '<span class="badge rouge">Hospitalisé actuellement</span>';
  else if (dossier.deja_hospitalise) statut = '<span class="badge orange">Déjà hospitalisé</span>';

  const medecin = p.nom_medecin ? `${nomMedecin(p)} (${p.Specialite ?? '-'})` : '';

  ouvrir('fenetre', `
    <h2 class="dossier-titre">${esc(p.Prenom)} ${esc(p.Nom)} <small>Code ${p.Id_Patient}</small></h2>
    <div class="infos">
      <span>Maladie : <strong>${esc(p.Maladie)}</strong></span>
      <span>Médecin : <strong>${esc(medecin)}</strong></span>
      <span>Sexe : ${esc(p.Sexe)}</span>
      <span>Téléphone : ${esc(p.Tel)}</span>
      <span>Adresse : ${esc(p.Adresse)}</span>
      <span>Email : ${esc(p.Email)}</span>
      <span>Enregistré le : ${esc(p.Date_enregistrement)}</span>
    </div>
    ${statut}
    ${sectionHtml('consultations')}
    ${prescriptionsHtml()}
    ${sectionHtml('rendezvous')}
    ${sectionHtml('hospitalisations')}`);
}

// HTML d'une section du dossier (titre + bouton Ajouter + tableau)
function sectionHtml(cle) {
  const s = sections[cle];
  const lignes = dossier[cle];
  const actions = (ligne) => `
    <button class="btn petit sec" onclick="modifierLigne('${cle}', ${ligne[s.cle]})">Modifier</button>
    <button class="btn petit danger" onclick="supprimerLigne('${cle}', ${ligne[s.cle]})">Supprimer</button>`;
  return `
    <div class="section">
      <div class="section-titre">
        <h4>${s.titre} (${lignes.length})</h4>
        <button class="btn petit" onclick="ajouterLigne('${cle}')">+ Ajouter</button>
      </div>
      ${tableHtml(s.colonnes, lignes, actions)}
    </div>`;
}

function ajouterLigne(cle) {
  const s = sections[cle];
  ouvrirFormulaire(`Ajouter - ${s.titre}`, s.champs(), s.defaut(), (corps) => {
    corps.Id_Patient = dossier.patient.Id_Patient;  // la ligne est rattachée à ce patient
    return sauver(`/${s.ressource}`, 'POST', corps, rechargerDossier);
  });
}

function modifierLigne(cle, id) {
  const s = sections[cle];
  const ligne = dossier[cle].find((l) => l[s.cle] === id);  // la ligne choisie
  ouvrirFormulaire(`Modifier - ${s.titre}`, s.champs(), ligne, (corps) =>
    sauver(`/${s.ressource}/${id}`, 'PUT', { ...ligne, ...corps }, rechargerDossier)  // anciennes valeurs + changements
  );
}

async function supprimerLigne(cle, id) {
  if (!confirm('Supprimer définitivement ?')) return;
  const { ok, data } = await appel(`/${sections[cle].ressource}/${id}`, 'DELETE');
  if (!ok) return message(data.error, true);
  message(data.message);
  rechargerDossier();
}

// ---------- Prescriptions (section à part : pas de clé primaire) ----------
function prescriptionsHtml() {
  const lignes = dossier.prescriptions
    .map((p, i) => `<tr>
        <td>${p.no_consultation}</td><td>${esc(p.prescription)}</td>
        <td class="actions"><button class="btn petit danger" onclick="supprimerPrescription(${i})">Supprimer</button></td>
      </tr>`)
    .join('');
  const tableau = dossier.prescriptions.length
    ? `<div class="table-wrap"><table><thead><tr><th>Consultation n°</th><th>Prescription</th><th></th></tr></thead><tbody>${lignes}</tbody></table></div>`
    : '<p class="vide">Aucun résultat.</p>';
  return `
    <div class="section">
      <div class="section-titre">
        <h4>Prescriptions (${dossier.prescriptions.length})</h4>
        <button class="btn petit" onclick="ajouterPrescription()">+ Ajouter</button>
      </div>
      ${tableau}
    </div>`;
}

function ajouterPrescription() {
  if (dossier.consultations.length === 0) return message("Ajoutez d'abord une consultation", true);
  const options = dossier.consultations.map((c) => [c.no_Consultation, `N° ${c.no_Consultation} - ${c.Date_Consultation}`]);
  const champs = [
    { nom: 'no_consultation', label: 'Consultation', type: 'select', options, requis: true },
    { nom: 'prescription', label: 'Prescription', type: 'textarea', requis: true }
  ];
  ouvrirFormulaire('Ajouter - Prescription', champs, {}, (corps) =>
    sauver('/prescriptions', 'POST', corps, rechargerDossier)
  );
}

async function supprimerPrescription(index) {
  if (!confirm('Supprimer cette prescription ?')) return;
  const p = dossier.prescriptions[index];
  const url = `/prescriptions/${p.no_consultation}?prescription=${encodeURIComponent(p.prescription)}`;
  const { ok, data } = await appel(url, 'DELETE');
  if (!ok) return message(data.error, true);
  message(data.message);
  rechargerDossier();
}

// ---------- Connexion ----------
// Envoie le nom et le mot de passe à l'API ; si c'est bon, on garde l'utilisateur
// dans sessionStorage (effacé à la fermeture de l'onglet) et on affiche le tableau de bord.
async function connecter(evenement) {
  evenement.preventDefault();                       // empêche le rechargement de la page
  const reponse = await fetch('/api/utilisateurs/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nomUtilisateur: document.getElementById('nomUtilisateur').value,
      motPasse: document.getElementById('motPasse').value
    })
  });
  const donnees = await reponse.json();
  if (!reponse.ok) {                                // 401 : identifiants faux
    document.getElementById('erreur-connexion').textContent = donnees.error;
    return;
  }
  sessionStorage.setItem('utilisateur', JSON.stringify(donnees.utilisateur));
  sessionStorage.setItem('token', donnees.token);   // gardé pour les appels suivants
  afficherApplication();
}

// Efface la session côté serveur puis revient à l'écran de connexion
async function deconnecter() {
  await appel('/utilisateurs/logout', 'POST');   // le serveur oublie le jeton
  sessionStorage.clear();
  location.reload();
}

// Cache l'écran de connexion et montre le tableau de bord
function afficherApplication() {
  const utilisateur = JSON.parse(sessionStorage.getItem('utilisateur'));
  document.getElementById('connexion').classList.remove('ouverte');
  document.getElementById('utilisateur-connecte').textContent = `${utilisateur.nomUtilisateur} (${utilisateur.role})`;
  afficherOnglet('accueil');
}

// ---------- Démarrage ----------
construireOnglets();
// Déjà connecté (même onglet) ? On saute l'écran de connexion.
if (sessionStorage.getItem('utilisateur')) afficherApplication();
