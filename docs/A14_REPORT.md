# A14 — checkpoint

Base importé : `478adb0` (snapshot noibo ; la branche locale est main).

Migration des champs autorisés, délégation port-kit au helper UI3, références HTML/galeries et nettoyage Pages réalisés. 66 SVG individuels et le sprite historique supprimés. Les tests et captures avant/après sont en cours ; preuves `/work/evidence/a14/`.


## A14F — résultat final

Conflits de périmètre résolus : routes.js (wallet), stamps.js (sprite), tests uikit/hud/a14 re-pointés sur `assets/ui3/icons.svg`, gen_uikit*.py réduits à l’historique, sondes QA et icons.json mis à jour.

| app | symbole |
|---|---|
| contacts | user |
| community | chat-pair |
| resident-social | friend-add |
| thu-vui | kite |
| story-messages | chat-smile |
| groups | group-route |
| resident-guide | lightbulb |
| port-kit applause / seat | clap / chair |

Requêtes : le sprite UI3 = 1 requête (les 66 SVG individuels et l’ancien sprite sont supprimés).

Revue : clap redessiné (2 paumes + 3 traits) et group-route (mât relié au tracé, fanion fermé) après revue visuelle ; preuves dans jobs-out/A14F/owner/.

Auto-critique : captures avant/après de la boîte non rejouées ; vérification faite sur noibo fusionné.

STATUS: GO
