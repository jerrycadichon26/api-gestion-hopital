-- ============================================================
-- Extension de la base gestion_hopital
-- Ajoute : médecins, secrétaires, rendez-vous, hospitalisations
-- À IMPORTER UNE SEULE FOIS (phpMyAdmin > Importer)
-- ============================================================
SET NAMES utf8mb4;
USE `gestion_hopital`;

-- Médecins (avec leur spécialité)
CREATE TABLE IF NOT EXISTS `medecin` (
  `Id_Medecin` int(11) NOT NULL AUTO_INCREMENT,
  `Nom` varchar(50) NOT NULL,
  `Prenom` varchar(50) NOT NULL,
  `Specialite` varchar(60) DEFAULT NULL,
  `Tel` varchar(15) DEFAULT NULL,
  `Email` varchar(50) DEFAULT NULL,
  PRIMARY KEY (`Id_Medecin`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Secrétaires
CREATE TABLE IF NOT EXISTS `secretaire` (
  `Id_Secretaire` int(11) NOT NULL AUTO_INCREMENT,
  `Nom` varchar(50) NOT NULL,
  `Prenom` varchar(50) NOT NULL,
  `Tel` varchar(20) DEFAULT NULL,
  `Email` varchar(50) DEFAULT NULL,
  PRIMARY KEY (`Id_Secretaire`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Rendez-vous (liés à un patient et, si possible, à un médecin)
CREATE TABLE IF NOT EXISTS `rendezvous` (
  `Id_RendezVous` int(11) NOT NULL AUTO_INCREMENT,
  `Id_Patient` int(11) NOT NULL,
  `Id_Medecin` int(11) DEFAULT NULL,
  `Date_RDV` date NOT NULL,
  `Heure_RDV` time DEFAULT NULL,
  `Motif` varchar(200) DEFAULT NULL,
  `Statut` varchar(20) DEFAULT 'Prévu',
  PRIMARY KEY (`Id_RendezVous`),
  KEY `Id_Patient` (`Id_Patient`),
  CONSTRAINT `rendezvous_ibfk_1` FOREIGN KEY (`Id_Patient`) REFERENCES `patient` (`Id_Patient`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Hospitalisations (Date_Sortie vide = patient encore hospitalisé)
CREATE TABLE IF NOT EXISTS `hospitalisation` (
  `Id_Hospitalisation` int(11) NOT NULL AUTO_INCREMENT,
  `Id_Patient` int(11) NOT NULL,
  `Date_Entree` date NOT NULL,
  `Date_Sortie` date DEFAULT NULL,
  `Motif` varchar(200) DEFAULT NULL,
  `Chambre` varchar(20) DEFAULT NULL,
  PRIMARY KEY (`Id_Hospitalisation`),
  KEY `Id_Patient` (`Id_Patient`),
  CONSTRAINT `hospitalisation_ibfk_1` FOREIGN KEY (`Id_Patient`) REFERENCES `patient` (`Id_Patient`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Une consultation peut maintenant être liée à un médecin
ALTER TABLE `consultation` ADD COLUMN IF NOT EXISTS `Id_Medecin` int(11) DEFAULT NULL;

-- Données de départ
INSERT INTO `medecin` (`Nom`, `Prenom`, `Specialite`, `Tel`, `Email`) VALUES
('Pierre', 'Claire', 'Cardiologie', '+509 3845-6789', 'claire.pierre@hopital.ht'),
('Joseph', 'Michel', 'Pédiatrie', '+509 3712-1100', 'michel.joseph@hopital.ht'),
('Charles', 'Anne', 'Médecine générale', '+509 3654-2200', 'anne.charles@hopital.ht'),
('Louis', 'Paul', 'Gynécologie', '+509 3498-3300', 'paul.louis@hopital.ht');

INSERT INTO `secretaire` (`Nom`, `Prenom`, `Tel`, `Email`) VALUES
('Baptiste', 'Marie', '+509 3611-4400', 'marie.baptiste@hopital.ht'),
('Noël', 'Sandra', '+509 3522-5500', 'sandra.noel@hopital.ht');

-- Lie la consultation de test (Dr Claire Pierre) au médecin n°1
UPDATE `consultation` SET `Id_Medecin` = 1 WHERE `no_Consultation` = 1 AND `Id_Medecin` IS NULL;
