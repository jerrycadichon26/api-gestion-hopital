-- ============================================================
-- Extension n°2 (à importer APRÈS extension.sql, UNE SEULE FOIS)
--  1. Le patient reçoit une maladie et un médecin
--  2. "Secrétaire" est remplacé par "Infirmière"
-- ============================================================
SET NAMES utf8mb4;
USE `gestion_hopital`;

-- Maladie du patient + médecin choisi selon la maladie
ALTER TABLE `patient`
  ADD COLUMN IF NOT EXISTS `Maladie` varchar(150) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `Id_Medecin` int(11) DEFAULT NULL;

-- La table secretaire devient infirmiere (les données sont conservées)
RENAME TABLE `secretaire` TO `infirmiere`;
ALTER TABLE `infirmiere` CHANGE COLUMN `Id_Secretaire` `Id_Infirmiere` int(11) NOT NULL AUTO_INCREMENT;
