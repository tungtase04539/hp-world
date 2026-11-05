/** Owns sizing of SceneAOPass attachments, never renderer/composer output buffers.
 * Targets are created by the pass. A scale move changes rectangles and uniforms only.
 */
export function createRTPool({ maxRenderMP }) {
  let targets = null, materials = null, scale = 1, maxW = 1, maxH = 1, internalW = 1, internalH = 1, outputW = 1, outputH = 1;
  let allocationKey = '', allocations = 0;
  const setVector = (mat, key, x, y) => mat?.uniforms?.[key]?.value.set(x, y);
  function rect(rt, w, h) { if (!rt) return; rt.viewport.set(0, 0, w, h); rt.scissor.set(0, 0, w, h); rt.scissorTest = true; }
  function update() {
    internalW = Math.max(1, Math.floor(maxW * scale)); internalH = Math.max(1, Math.floor(maxH * scale));
    const hw = Math.max(1, Math.ceil(maxW / 2)), hh = Math.max(1, Math.ceil(maxH / 2));
    const iw = Math.max(1, Math.ceil(internalW / 2)), ih = Math.max(1, Math.ceil(internalH / 2));
    if (targets) { rect(targets.sceneRT, internalW, internalH); rect(targets.aoRT, iw, ih); rect(targets.blurRT, iw, ih); }
    if (!materials) return;
    const { aoMat, blurMat, compMat, copyMat } = materials;
    for (const mat of [aoMat, compMat, copyMat]) {
      setVector(mat, 'uUvScale', internalW / maxW, internalH / maxH);
      setVector(mat, 'uSourceTexel', 1 / maxW, 1 / maxH);
    }
    setVector(blurMat, 'uUvScale', iw / hw, ih / hh); setVector(blurMat, 'uSourceTexel', 1 / hw, 1 / hh);
    setVector(compMat, 'uAoUvScale', iw / hw, ih / hh); setVector(compMat, 'uAoSourceTexel', 1 / hw, 1 / hh);
    setVector(aoMat, 'uFullTexel', 1 / internalW, 1 / internalH); setVector(blurMat, 'uTexel', 1 / iw, 1 / ih);
    setVector(compMat, 'uHalfTexel', 1 / iw, 1 / ih); setVector(compMat, 'uFullTexel', 1 / internalW, 1 / internalH);
  }
  return {
    get scale() { return scale; }, get maxW() { return maxW; }, get maxH() { return maxH; },
    get internalW() { return internalW; }, get internalH() { return internalH; },
    get outputW() { return outputW; }, get outputH() { return outputH; },
    get targets() { return targets; }, get allocations() { return allocations; },
    attach(value, mats) { targets = value; materials = mats; allocationKey = ''; },
    setScale(value) { scale = Math.max(.5, Math.min(1, value)); update(); return scale; },
    resize(w, h, cap = maxRenderMP) {
      outputW = Math.max(1, Math.floor(w)); outputH = Math.max(1, Math.floor(h)); maxRenderMP = cap;
      const factor = Math.min(1, Math.sqrt(cap * 1e6 / (outputW * outputH)));
      maxW = Math.max(1, Math.floor(outputW * factor)); maxH = Math.max(1, Math.floor(outputH * factor));
      const key = `${maxW}x${maxH}`;
      if (targets && key !== allocationKey) {
        targets.sceneRT.setSize(maxW, maxH);
        targets.aoRT?.setSize(Math.ceil(maxW / 2), Math.ceil(maxH / 2)); targets.blurRT?.setSize(Math.ceil(maxW / 2), Math.ceil(maxH / 2));
        allocations++; allocationKey = key;
      }
      update();
    },
  };
}
