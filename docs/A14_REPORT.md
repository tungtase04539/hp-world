# A14 — checkpoint

Base importé : `478adb0` (snapshot noibo ; la branche locale est main).

Migration des champs autorisés, délégation port-kit au helper UI3, références HTML/galeries et nettoyage Pages réalisés. 66 SVG individuels et le sprite historique supprimés. Les tests et captures avant/après sont en cours ; preuves `/work/evidence/a14/`.

Conflits avec l’allowlist : `js/phone/routes.js` force l’icône shop du portefeuille ; `js/tour/stamps.js` conserve une URL SVG ; tests uikit/hud exigent les fichiers supprimés ; les générateurs, scripts QA et sources historiques hors périmètre contiennent encore des références. Aucun de ces fichiers hors périmètre n’a été modifié. Le test A14 garde les assertions demandées, même en échec.

STATUS: NO-GO: validation en cours et conflits de périmètre non résolus
