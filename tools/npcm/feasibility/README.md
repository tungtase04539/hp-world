# NPCM0 offline feasibility

Run the four packet A3 commands in order from the repository root. All inputs
must come from the verified packet. Large assets, blend files, renders and sheets
stay in the explicit output directory. No service, account or network is used.

`glb.mjs` reads JSON and BIN chunks, including strided, normalized and sparse
accessors. It never decodes images. Rest fixtures keep original local TRS plus
world matrices, quaternions and positions in metres. `rootTransform` retains the
non-joint ancestors, including the Armature scale of 0.01. Clip fixtures retain
only joints, ancestors and the original Walk samplers, with no mesh or image.

`retarget.mjs` is pure. Quaternions are XYZW and matrices are column-major.
Sampling uses an exact 30 Hz clock, shortest-path quaternion interpolation and
glTF STEP/LINEAR/CUBICSPLINE semantics. Compensation is
`Ws * inverse(Ws_rest) * align(target_rest_direction, source_rest_direction) * Wt_rest`.
The local rotation is `inverse(parentWt) * Wt`. Hips world translation is scaled
by target/source rest Hips height, then converted into the target ancestor frame.
Walk and Run have the least-squares XZ Hips velocity removed before retargeting.

The naive control copies absolute local quaternions by name. Its definition is
kept explicit: these inputs use almost identical primary child axes, so this
control also has very small primary-direction error. The packet's demand that
N1 female Walk produce a naive error greater than 3 degrees conflicts with this
measurement. The regression retains that assertion and reports its failure;
the pipeline does not substitute a different control to make the gate pass.
Primary directions do not measure bone roll or mesh twisting.

Primary children are Hips/Spine02, Spine/neck and Head/head_end, or the only
child. Leaves have no bone direction and use null in rest direction tables.
Secondary hip, shoulder and headfront offsets are reported separately and do
not affect the primary-direction gate. Foot slide is the largest XZ residual
from a constant-velocity least-squares fit in each contiguous stance window:
at least three frames within 20 mm of each ToeBase's own clip minimum.

Blender collapse retains UVs and images. A position-only weld joins duplicate
UV wedges while an audit checks every corner UV is retained. On skinned inputs,
source edges with more than two faces are split before collapse, retaining all
faces and deform groups. The collapsed mesh is validated before measurements
and export, then its largest four weights are normalized. Each level starts
from the original rigged input. Source and candidate deformations are compared
at rest and the body's own Walk 25%/75%, with world-origin checks on every bone.
Distance uses 20,000 seeded area-weighted samples in each direction, exact
triangle BVH queries, and the maximum of the two directed 99th percentiles in
millimetres.

Renders use Cycles CPU, eight threads, a fixed camera/light/seed, and at most 16
samples. Remesh colour comparisons use 1024-square views and CIE76 D65 colour
distance on the union silhouette, with a neutral linear 0.94 background.
Silhouette IoU uses 1024-square front, quarter and back views; every view and
pose must meet the level's threshold. Contact sheets contain only numeric
labels; their mapping is written to the output sheets/index.json.

`decide.mjs` evaluates the packet thresholds without rounding, validates the
published skin fixtures, joins provenance and writes sorted finite JSON. A
negative feasibility finding is an ordinary output; acceptance failures remain
visible in the test and report.
