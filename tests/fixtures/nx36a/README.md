# A9 historical proof and reviewed replacement

`history.json` contains only the original ordered sites (`x,z,r`) and retained
record identities (`x,z,sp,kit`) needed by the A9 proof. The source is the
`a9_history.json` attachment, regenerated from A9 `baabfb66e` with its original
CPU fixture. Unused historical render costs/attributes are omitted. A9 keeps
its two original SHA-256 pins, 7474/7440 counts, `BASE_TRIS`, and 3905718 total;
changing this fixture cannot silently replace that historical proof.

`approved-change.json` contains the complete single replacement, including its
unrounded coordinates, radius, species, kit and reported fullness, plus E3bF
source/merge references and the attached manifest checksums. The building
counterfactual attribution is supplied provenance; those ancestors are absent
from this box's flattened history. No live whole-list hash is a golden.

The live checker compares exact multisets, including multiplicity, against the
historical proof with this one replacement applied. Its cost baseline is the
sum of original kit costs on the actual retained live records. Only live
indexed geometry supplies the measured cost; the cap remains 1.05.
