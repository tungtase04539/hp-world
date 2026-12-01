import { BufferGeometry, Float32BufferAttribute, Color, Vector4 } from 'three';

/** Yaw in radians, seconds in a one-second two-pose cycle. Front is +Z. */
export function npcmImpostorFrame(cameraYaw, npcYaw, t) {
  if (![cameraYaw, npcYaw, t].every(Number.isFinite)) throw Error('NPCM impostor frame inputs');
  const turns = (cameraYaw - npcYaw) / (Math.PI / 4);
  const turn = (((turns + 4) % 8) + 8) % 8 - 4;
  // At exact half sectors, round away from the front in both directions.
  const sector = Math.sign(turn) * Math.floor(Math.abs(turn) + .5 + 1e-10);
  const dir = ((sector % 8) + 8) % 8;
  const frame = Math.floor((((t % 1) + 1) % 1) * 2);
  return { dir, frame };
}

/** Unit-height body and head-silhouette cards; one material, one draw group.
 * card=0/1 selects the corresponding UV rect in a future renderer shader.
 */
export function npcmImpostorGeometry() {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute([
    -.35, 0, 0, .35, 0, 0, .35, 1, 0, -.35, 1, 0,
    -.18, .78, .001, .18, .78, .001, .18, 1.08, .001, -.18, 1.08, .001,
  ], 3));
  geometry.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1], 2));
  geometry.setAttribute('card', new Float32BufferAttribute([0, 0, 0, 0, 1, 1, 1, 1], 1));
  geometry.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  geometry.addGroup(0, 12, 0); geometry.computeVertexNormals(); geometry.computeBoundingSphere();
  return geometry;
}

/** Only uniform values: caller owns texture decoding, material and scene. */
export function npcmImpostorUniforms(page, entry, tint = {}) {
  const width = page?.w ?? page?.width ?? page?.image?.width ?? page?.source?.data?.width;
  // T1..T3 share the same impostor layout; T0 uses the half-size page.
  const tier = entry?.tier ?? page?.tier ?? (width === 512 ? 0 : width === 1024 ? 1 : undefined);
  if (!Number.isInteger(tier) || tier < 0 || tier > 3) throw Error('NPCM impostor page tier/dimensions');
  const rects = entry?.impostorRects?.[tier];
  if (!rects || rects.body?.length !== 16 || rects.head?.none?.length !== 8 || rects.head?.helmet?.length !== 8)
    throw Error('NPCM impostor rectangles');
  const vector = rect => {
    if (!Array.isArray(rect) || rect.length !== 4 || !rect.every(Number.isFinite)) throw Error('NPCM UV rect');
    return new Vector4(...rect);
  };
  const colour = key => {
    const value = tint[key] ?? entry.impostorTint?.[key];
    // Stored tints are linear RGB; external CSS colours use three's sRGB conversion.
    if (Array.isArray(value) && value.length === 3 && value.every(x => Number.isFinite(x) && x >= 0 && x <= 1))
      return new Color().setRGB(...value);
    if (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)) return new Color(value);
    throw Error('NPCM impostor tint ' + key);
  };
  return { page: { value: page }, bodyRects: { value: rects.body.map(vector) },
    headNoneRects: { value: rects.head.none.map(vector) }, headHelmetRects: { value: rects.head.helmet.map(vector) },
    uvRect: { value: vector(rects.body[0]) }, headRect: { value: vector(rects.head.none[0]) },
    tintTop: { value: colour('top') }, tintBottom: { value: colour('bottom') }, tintSkin: { value: colour('skin') },
    direction: { value: 0 }, frame: { value: 0 }, helmet: { value: false } };
}
