# NPC5 CPU build and rig foundation

`tools/npc5/build_host.mjs` builds the NPC-only N1 v2 body family outside the
checkout. The four production files in NK1b supply a source receipt, a host
launcher, a common Blender export kernel, and the body builder. The source
receipt is not an asset-completion attestation. Read `docs/NK1b_REPORT.md` for
the measured result and remaining acceptance work.

## Run

```bash
E=/path/to/job-output
timeout 10800s node tools/npc5/build_host.mjs --family body \
  --sources "$E/source/n1" --d4 "$E/source/D4" --out "$E/out"
```

Accepted families are `body|pilot|garments|hair|overlays|headwear|props_a|props_b`.
`--upstream <job-output-root>` verifies that root's `MANIFEST.json` and every
referenced part/texture hash. NK1b implements `body`. An unregistered family
fails with `FAMILY_BUILDER_MISSING`; it never emits a substitute design. Later
owners register their builders with `export_family`.

`--out` must be new or empty and disjoint from the code checkout and both input
trees. Successful binary files are immutable. `--resume` reuses a **complete**
checkpoint only after checking the source, design, tool and executable hashes,
the manifest hash, every recorded output (including the blend files), and the
decoded body invariants. It also checks the manifest's family/build key, an
exact complete set of expected output paths, duplicate/unsafe paths and
agreement between manifest references and checkpoint hashes. A truncated
checkpoint cannot turn missing files into a successful resume.
An interrupted or changed build requires a fresh
output root. There is no unchecked partial-stage cache.

The launcher uses the installed Blender 5.2 executable, `--background --threads
4 --python`, CPU Cycles settings, hidden Windows children and a Python error
exit code. Its default child limit is 55 minutes. `NPC5_CHILD_TIMEOUT_MS` can
lower that limit; `NPC5_DEADLINE_MS` supplies an absolute Unix-millisecond job
deadline. The child limit is the smaller of the configured limit and remaining
time minus a 20-minute report reserve. `buildHost(options, adapters)` also
accepts `timeoutMs`, `deadlineMs`, `signal`, `blender`, and an explicit `repo`.
Tests inject `fs`, `path`, `read`, `version`, `blenderSha256`, and `launch`.
Importing either host module performs no filesystem access or process launch.

The output includes the source-ingestion text needed by the existing checker.
Its CLI resolves all manifest paths at its working directory, so validate from
the output root:

```bash
REPO=$(pwd)
(cd "$E/out" && timeout 120s node "$REPO/tools/npc5/check_kit.mjs" \
  --mode family --input "$E/out/MANIFEST.json" --out "$E/body-check.json")
```

This gives `family-subset`, never full-kit, tier-budget or GPU certification.

## Common Blender API

```python
export_family(family, sources, d4, upstream, out, context=None, builders=None)
build_body(sources, d4, upstream, out, context)
```

`core.py::export_family` dispatches an explicitly registered callable, which
returns `{parts, textures, evidence}`. The kernel writes a deterministic
`FAMILY.json`. The Node host wraps this as `npc5-bundle/1` in `MANIFEST.json`.
Body context contains the parsed `bodyContract`, `sourceContract`, and build
provenance. It uses the four hash-pinned N1/A12 copies and the frozen D4 tree.
The legacy prototype rig, recoloured n2 actors and NPC4 meshes are not inputs.

Builders use `GLB(document, binary)` for append-only GLB assembly,
`array(rows, type, component, bounds)`, `view(bytes)` and `finish()`.
`write_immutable(root, relative, bytes)` refuses a different existing payload.
`png_bytes(uint8_pixels)` has fixed row filtering/compression and no ancillary
time, host or object-identity metadata. Array order, seed 0 and nine-decimal
receipt rounding are fixed. Blender/Python/NumPy/zlib versions are recorded.

Each part record carries:

| Field | Meaning |
|---|---|
| `id`, `designId`, `kind`, `sex`, `lod`, `variant` | Stable D4 identity; sex `M/F/MF`; `hero/l0/l1`; `full/lite` |
| `file` | Relative `.glb` path, exact byte count and SHA-256 |
| `twinId`, `triangles` | Reciprocal full/lite identity and measured index count / 3 |
| `skin.jointNames`, `skin.inverseBindSha256` | Original 24-entry palette order and exact inverse-bind bytes |
| `morphNames`, `morphs` | Names in accessor order and validated default weights |
| `materialClass`, `aSlot`, `textureIds` | D4 class, four slot indices, explicit texture allocations |
| `anchors`, `sockets` | Bone-local socket transforms and required binding IDs |
| `audit`, `sourceSha256`, `blend` | Relative audit receipt, pinned source identity and editable twin |

Skinned geometry has exactly four finite, nonnegative influences with sum
within `1e-4` of one. The palette contains 24 joints even if a part uses only
Head. `_ASLOT` is the GLB custom attribute corresponding to runtime `aSlot`;
the body/scalp uses `[10,4,11,3]`. Body, class A/B garment and overlay exports
carry `build_slim`, `build_heavy`, `build_athletic`. Body head/scalp additionally
carry the eleven face keys below. An optional rigid `grip_L` node is in the
part's metre-space transform and does not add a skin joint. Hair owners may
carry an optional compressed-hair POSITION accessor in mesh extras, with the
same vertex count and finite values; it is separate from D4's fourteen named
face/build keys. These optional attachments require their family owner's
behavior validation; NK1b emits neither hand props nor a hair design.

`save_blend` imports the finished GLB into an empty CPU scene and sets shape-key
slider ranges and the armature to rest. The GLB retains original rig/clip bytes;
the editable armature is never exported back over those bytes. Blend container
metadata is excluded from cross-build byte equality. The host fixture compares
decoded mesh/shape-key/bone-rest content across both saved blends.
The final fixture additionally compares decoded topology, UVs, normals, skin
weights and object transforms.

## Units, rig and sockets

POSITION is already in metres. The original armature has approximately 0.01
root scale and centimetre-scale local bone translations. Keep its normalization,
bone order, parent hierarchy, rest transforms, inverse binds and all animation
samples. Applying another 0.01 skeleton scale is an error.

`socket_anchors(document, sockets)` takes the source bone world matrix, rotates
the D4 local-axis metre displacement by the bone orientation, then maps that
world displacement through the inverse linear bone transform. A 0.115 m offset
on a bone under uniform 0.01 normalization therefore becomes approximately
11.5 local units. Null hand offsets retain `setHold` and its 0.023 m grip diameter;
they do not invent a fishing/kite attachment transform.

`heightScale(targetMetres, bindCrownMetres)` returns
`clamp(targetMetres / bindCrownMetres, .90, 1.06)`. Apply it to the actor root.
The pinned male/female source crowns are 1.75 m and 1.630000114 m; the 1.70 m
illustration in the prose is not the rig reference. No runtime/player code is
changed by this offline builder.

## Scalp, morphs and class A transfer

The builder samples source albedo in UV space with fixed anatomical eye/mouth,
ear and neck guards. Four samples per triangle and aggregate UV-island
classification identify dark hair and pale edges of hair cards. Source bone
weights constrain the region; posterior strands can extend below the head
palette's mask. An anatomical crown/side/back hairline supplies an additional
guard. Hair triangle
indices are removed, original vertex/UV/normal/weight arrays stay byte-identical,
and a new skin cap has fresh UVs, procedural skin pixels and a G-channel stubble
mask. Its skin surface has zero shell offset. The scalp uses a closed skull
surface and source-boundary stitches selected from the original skin pixels
before rebaking; source cards are not assumed manifold. The closed skull's
core edge incidence is audited independently of the source stitches.
Source hair vertices that lose all indices remain unused in the original array
so the class A source-index mapping stays exact. They are not rendered geometry.
The measured scalp quality gate in the report remains authoritative.

Retained head UV triangles are rasterized to replace photo-baked fringe pixels
using the pinned cheek skin sample. Eye, brow, nostril, lip and ear windows are
protected. The rasterizer restores the union of protected pixels after all
triangles, including overlapping UV islands. The audit records that union's
original/rebaked hashes as well as the changed-pixel count and full image/mask
hashes. This operation writes new NPC textures; it never writes a player source.

The current scalp is **not accepted for asset ingestion**. CPU inspection of
the final outputs shows retained fringe/card fragments, exposed joins and an
oversized cap silhouette, particularly on the female source. There are only
two copied source-boundary vertices per cap; the closed skull core is not a
manifold union with every source boundary. Attribute-byte preservation proves
that source vertices were not edited; it does not prove that every biological
face/neck triangle remains rendered. The structural validator's success and
`family-subset` checker result must not be interpreted as complete hair removal
or appearance acceptance. See the report's FAIL gates and final CPU images.

Every retained original primitive carries `_NPC5_SOURCE`, preserving original
vertex numbering. Class A consumers inherit the three body deltas by this
mapping, without moving garment seams. `body.py::morph_field(points, sex, crown,
head_weight, protected)` is also available for shared spatial transfer. It is
independent of mesh/component IDs, so coincident eye/teeth/mouth points receive
the same field. All original A12 identity-mask boundary deltas are zero; body
builds also freeze head/neck/hand identity vertices. The source mask crosses
the female ponytail: those removed hair indices are recorded separately from
the retained neck/hand garment boundary. All original attribute bytes remain
available for audit, including unused hair vertices.
The Node audit checks the source-index mapping and material slots from actual
accessors, counts morph support on rendered original vertices, and rejects
additional influence sets even when their accessor index is zero.

| Face key | Sculpt limit at unit target, mm | Weight range |
|---|---:|---|
| jawW | 8 | -0.8..0.8 |
| faceL | 6 | -0.8..0.8 |
| cheek | 5 | -0.8..0.8 |
| noseW | 4 | -0.8..0.8 |
| noseB | 3 | -0.8..0.8 |
| browR | 3 | -0.8..0.8 |
| eyeH | 2.5 | 0..0.8 |
| eyeS | 1.5 | -0.8..0.8 |
| lipF | 2 | -0.8..0.8 |
| chin | 4 | -0.8..0.8 |
| sag | 5 | 0..0.8 |

All three build weights are `0..0.7`. At 0.7, chest/waist/hip girth multipliers
are 0.94 / 1.10 / 1.02 and shoulder widths are 0.97 / 1.03 / 1.05 for
slim/heavy/athletic respectively. Girth measurements intersect actual torso
triangles with planes at 0.69/0.58/0.51 of source crown height, excluding arm
skin by bone weights. The circumference measure is the convex section hull;
the shoulder band is 0.76..0.79 crown height. These are reproducible authoring
landmarks, not GPU or garment-fit claims.

Raw full/lite bodies both retain the hero source topology outside the hair
operation. Their LOD is `hero`. They are not 2,000-triangle L0 bodies. NK1k owns
unused-vertex cleanup, decimation and tier representations; NK1c owns full
PackedTint/face baking, and NK1d owns the pilot look.

## Verification split

The new test always executes its hermetic feature assertion, text/JSON fixture,
in-memory GLB/KTX validation, mutation tests and injected host/resume flow.
Exactly one declared host-evidence test skips with
`NPC5_HOST unset: host-only evidence`. Host filesystem/tool access starts only
after that guard. With `NPC5_HOST=1`, it audits both sexes and both twins in two
fresh output roots, checks unchanged v1 hashes, and runs a small CPU Blender
fixture through the public kernel. A pinned source-triangle witness also rejects
a known visible female fringe card in any run/twin. That witness is a minimum
regression guard, not exhaustive hair/skin segmentation. The final host run
currently fails this assertion; see `scalp-quality.json` and the report.
Binary outputs, QA images and logs stay outside the code branch.


## NK1bFU source review and scalp audit (2026-11-10)

The host builder reads `tests/npc5/fixtures/nk1b/scalp_annotations.json` lazily as a pinned production input for this follow-up. Keep this text fixture with the tools when replaying a build. Its hash participates in build provenance and invalidates resume after an annotation change. The supplied annotation is explicitly incomplete; it contains reviewed witnesses, not a full semantic segmentation.

`audits/N1_body_<sex>.json` includes `sourceTriangleAudit.triangles` with one row per original source ordinal. Region codes are `0=unreviewed`, `1=biological`, `2=hair`, `3=other`; the last column is actual indexed status. The optional `verifiedOther` annotation preserves reviewed non-hair parts such as clothing. The Node audit checks the complete row sequence, source/index pins and emitted index, and independently recomputes the region counts. Neither a deleted index nor its retained complement establishes a semantic label. `a12Boundary.vertices` records original source IDs, usage and incident region bits; the female original boundary remains 304/790 indexed and is not repaired.

`auditBody({source,body,audit,requireScalpQuality:true})` enforces the welded full-union topology/correspondence checks and complete reviewed source coverage. The default call retains structural-export compatibility and returns `scalpQuality.accepted=false` with explicit reasons for current production outputs. The legacy `removedHairTriangles` count describes removed candidate indices; use the reviewed region audit for semantic claims. A standalone `closedSkull` header and a few matching positions cannot certify a sewn scalp. New patch implementations can declare `sourceBoundaryPatch:true`; the union, not that declaration, determines the topology result.

Forehead sampling is shared by the scalp PNG and retained-skin rebake. The receipt records the RGB8 sample hash/count and tone, the expanded protected pixel union, and the exact legacy protected set before/after. Source arrays and all rig/clip bytes remain unchanged. `BLENDER_PATH` is supported after `NPC5_BLENDER`; Blender still runs CPU-only with four threads and bounded subprocesses.

The current host quality gate fails. The remaining work is an independently reviewed complete source partition, resolution of the ponytail/biological boundary, and replacement of the legacy ellipsoid with a valid head-derived surface. The mathematical checks and tiny fixtures are prerequisites; they do not certify appearance or rule out every spatial self-intersection. See the NK1bFU section of `docs/NK1b_REPORT.md` and the external Mac report for actual captures and limits. No generated GLB/PNG/blend is committed to code.
