/** XB8a packed HLOD colour remap. The worker owns the packed ArrayBuffer. */
function rgbToken(token) {
  if (Array.isArray(token)) return token;
  if (token?.rgb) return token.rgb;
  if (token?.srgb) return token.srgb;
  const hexValue = typeof token === 'string' ? token : token?.hex;
  const hex = typeof hexValue?.replace === 'function' ? hexValue.replace(/^#/, '') : '';
  return /^[0-9a-f]{6}$/i.test(hex || '') ? [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)] : null;
}
function tokenTable(data, kind) {
  const values = data?.[`${kind}Tokens`] ?? data?.[`${kind}s`] ?? data?.[kind] ?? [];
  return Array.from(values, (token, index) => {
    const rgb = rgbToken(token);
    if (!rgb || !(rgb.length >= 3)) throw new TypeError(`HLOD ${kind} token at index ${index} needs at least three RGB components`);
    for (let component = 0; component < 3; component++) {
      const value = rgb[component];
      if (!Number.isFinite(value) || value < 0 || value > 255) throw new TypeError(`HLOD ${kind} token at index ${index} component ${component} must be a finite number in [0,255]`);
    }
    return rgb;
  });
}

/**
 * Replaces packed Uint8 sRGB colours in place. Roofs are selected from the
 * authored roof table by the packed Int8 normal's Y component; every other
 * face uses the wall table. Strictly-less comparison makes equal-distance
 * matches deterministic and keeps the lower authored token index.
 * Both selected token tables are validated before any packed colour write.
 */
export function remapHorizonColours(pos, nrm, col, HLOD_DATA) {
  if (!ArrayBuffer.isView(pos) || !ArrayBuffer.isView(nrm) || !ArrayBuffer.isView(col)) throw new TypeError('HLOD colour remap needs typed arrays');
  if (pos.length % 3 || nrm.length % 3 || col.length % 3 || pos.length !== nrm.length || pos.length !== col.length) throw new RangeError('HLOD attribute lengths differ');
  if (!(col instanceof Uint8Array)) throw new TypeError('HLOD colours must be Uint8Array');
  const roofs = tokenTable(HLOD_DATA, 'roof'), walls = tokenTable(HLOD_DATA, 'wall');
  if (!roofs.length || !walls.length) throw new Error('HLOD palette has no roof/wall tokens');
  for (let i = 0; i < col.length; i += 3) {
    const tokens = nrm[i + 1] >= 89 ? roofs : walls, r = col[i], g = col[i + 1], b = col[i + 2];
    let best = 0, distance = Infinity;
    for (let j = 0; j < tokens.length; j++) {
      const t = tokens[j], dr = r - t[0], dg = g - t[1], db = b - t[2], d = dr * dr + dg * dg + db * db;
      if (d < distance) { distance = d; best = j; }
    }
    const t = tokens[best]; col[i] = t[0]; col[i + 1] = t[1]; col[i + 2] = t[2];
  }
  return col;
}
