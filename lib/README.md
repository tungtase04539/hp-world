# Three.js vendor

Pinned release: **three 0.186.1**, `REVISION = '186'`, MIT. The supplied
release's `build/three.module.js` / `build/three.core.js` and `examples/jsm/`
are the source for the vendored modules. The import map still resolves `three`
to `lib/three.module.js`. Basis transcoder files carry their Apache-2.0 license
in `jsm/libs/basis/LICENSE`; KTX2 is shipped as a dependency, not enabled by the game.

`jsm/utils/SkeletonUtils.js` remains a transitive GLTFLoader dependency. Game
code must not add a direct use of it as part of X0a/X0aF.

Three compatibility edits in `three.core.js` retain the r160 geometry pins:

- `SphereGeometry`: calculate the ring radius with `Math.sin(theta)`, preserving
  the original Float32 positions and normals instead of deriving it from cosine.
- `ExtrudeGeometry`: remove duplicate closing vertices from the outer contour
  and holes before triangulation (`removeDupEndPts`), as r160 did. A repeated
  endpoint must not change index order, vertex count or material groups.
- Earcut: keep the inclusive `pointInTriangle` predicate in ear tests, preserving
  treatment of vertices on triangle edges and the pinned triangulation order.

These are the only X0a vendor compatibility patches. Exact before/after hunks
are recorded as `X0a-lib-sphere`, `X0a-lib-extrude-endpoint`, `X0a-lib-earcut` in `docs/gfx/X0a_migration.json` (use the manifest
IDs as the authority). Geometry tests retain their byte-level assertions.
The old r160 `compileAsync` disposal guard is already present upstream in r186;
it is not a fourth patch. Lighting compatibility belongs in game code (`js/post.js`).

Fourth vendor edit, GBDCpinR: `three.module.js` `copyTextureToTexture` treats
compressed arrays as 3D destinations and converts the destination format with
its colour space, matching sRGB storage. The existing compressed 3D upload
branch and all other copy branches are unchanged. Marker: `HPW r186 backport (GBDCpinR)`.
