// Hotfix phát hành 1 (15/11/2026) — "viền/dải tối quanh mép màn hình" trên Chrome Mac (Apple GPU, ANGLE Metal, TIER 3).
// Gốc: pass AO chạy NỬA phân giải nên tâm pixel AO (vUv) rơi ĐÚNG GÓC 4 texel depth full-res; đọc NEAREST ở đó là
// "hoà" và mỗi GPU phá hoà một kiểu (Metal đổi theo luỹ thừa 2 của uv) ⇒ P và Pt/Pb đọc cùng 1 texel ⇒ pháp tuyến sai ⇒
// AO giả thành dải tối ngang ở đáy màn hình + sọc ở tán cây. Hợp đồng ở đây: MỌI lần đọc depth trong main() của shader AO
// (AO_FS mặc định + AO_DYN_FS gfx2) phải (1) cách biên texel ≥ 0,25 texel và (2) không đổi texel khi vUv lệch cỡ sai số
// float của GPU — tức không có phép đọc nào là "hoà", trên mọi GPU. Mô phỏng bằng chính nguồn shader + uniform/RT thật.
// Chạy độc lập: node --test tests/gfx_ao_texel_tie.test.mjs (tự nạp loader three của repo).
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./net/loader.mjs', import.meta.url);
const { SceneAOPass } = await import('../js/post.js');
const { createRTPool } = await import('../js/gfx/rtpool.js');
const { Scene, PerspectiveCamera } = await import('three');

// thân main() (bỏ chú thích) của một fragment shader
function mainBody(src) {
  const at = src.indexOf('void main()');
  assert.ok(at >= 0, 'shader AO phải có main()');
  const open = src.indexOf('{', at);
  for (let k = open, depth = 0; k < src.length; k++) {
    if (src[k] === '{') depth++;
    else if (src[k] === '}' && --depth === 0) return src.slice(open + 1, k).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  }
  assert.fail('main() không đóng ngoặc');
}
// các đối số của mọi lời gọi fn(...) (cân ngoặc)
function callArgs(body, fn) {
  const out = [], re = new RegExp(`\\b${fn}\\s*\\(`, 'g');
  for (let m; (m = re.exec(body));) {
    let k = re.lastIndex, depth = 1;
    for (; depth && k < body.length; k++) { if (body[k] === '(') depth++; else if (body[k] === ')') depth--; }
    out.push(body.slice(re.lastIndex, k - 1).trim());
  }
  return out;
}

// Rút ra từ nguồn: toạ độ tâm C dùng đọc depth + hàm 1 trục C(vUv, uFullTexel) + danh sách độ lệch (texel) các lần đọc.
function contract(src) {
  const body = mainBody(src);
  const centre = body.match(/\bfloat\s+d\s*=\s*texture2D\(\s*tDepth\s*,\s*(?:hpSceneUV\(\s*)?(\w+)\s*\)/);
  assert.ok(centre, 'không thấy lần đọc depth tâm `float d = texture2D(tDepth, …)` trong main()');
  const C = centre[1];
  // không đọc tDepth trực tiếp ở chỗ nào khác ngoài tâm C (mọi lần khác đi qua posAt)
  for (const fn of ['texture2D', 'textureLod', 'HP_TEX0']) {
    for (const a of callArgs(body, fn)) if (/^tDepth\b/.test(a)) assert.match(a, new RegExp(`^tDepth\\s*,\\s*(?:hpSceneUV\\(\\s*)?${C}\\s*\\)?$`), `đọc depth lạ trong main(): ${fn}(${a})`);
  }
  // vị trí P dựng từ CÙNG toạ độ với texel depth của nó
  const P = body.match(/\bvec3\s+P\s*=\s*viewPos\(\s*(\w+)\s*,\s*d\s*\)/);
  assert.ok(P, 'không thấy `vec3 P = viewPos(…, d)`');
  assert.equal(P[1], C, 'P phải dựng tại đúng toạ độ đã đọc depth');
  // hàm 1 trục của C (các phép vec2 ở đây đều theo từng thành phần)
  let axis = (u) => u;
  if (C !== 'vUv') {
    const def = body.match(new RegExp(`\\bvec2\\s+${C}\\s*=\\s*([^;]+);`));
    assert.ok(def, `không thấy định nghĩa vec2 ${C}`);
    const js = def[1].replace(/\bfloor\b/g, 'Math.floor').replace(/\bvUv\b/g, 'u').replace(/\buFullTexel\b/g, 't');
    assert.match(js.replace(/Math\.floor|\bu\b|\bt\b/g, ''), /^[\s\d.+\-*/()]*$/, `biểu thức ${C} ngoài phạm vi kiểm: ${def[1]}`);
    axis = new Function('u', 't', `return ${js};`);
    // ngoài định nghĩa của C, main() không dùng vUv thô nữa
    assert.equal(body.replace(def[0], '').match(/\bvUv\b/g), null, `main() còn dùng vUv thô ngoài định nghĩa ${C}`);
  }
  // mọi posAt(…) phải là C ± 1 texel theo 1 trục, hoặc C + o (mẫu xoắn ốc)
  const reads = [[0, 0]];
  let spiral = 0;
  for (const a of callArgs(body, 'posAt')) {
    const n = a.match(/^(\w+)\s*([+-])\s*vec2\(\s*(uFullTexel\.x|0\.0)\s*,\s*(uFullTexel\.y|0\.0)\s*\)$/);
    if (n) {
      assert.equal(n[1], C, `posAt(${a}) phải lệch từ ${C}`);
      const s = n[2] === '-' ? -1 : 1;
      reads.push([n[3] === '0.0' ? 0 : s, n[4] === '0.0' ? 0 : s]);
      continue;
    }
    const o = a.match(/^(\w+)\s*\+\s*o$/);
    assert.ok(o, `posAt(${a}): dạng đối số chưa được hợp đồng này kiểm`);
    assert.equal(o[1], C, `mẫu AO posAt(${a}) phải lấy quanh ${C}`);
    spiral++;
  }
  assert.equal(reads.length, 5, 'tâm + 4 lân cận dựng pháp tuyến');
  assert.equal(spiral, 1, 'đúng 1 lần đọc mẫu xoắn ốc');
  return { C, axis, reads };
}

const REL = 4e-6;   // lệch tương đối của vUv ~ vài ulp float32 (nội suy varying khác nhau giữa GPU)
// Kiểm 1 trục: n pixel AO (vUv = (i+0,5)/n), texel tại toạ độ logic s là floor(toTex(s)) trong texture N texel;
// raw(s) = toạ độ texel CHƯA kẹp (ngoài [0, N) ⇒ phép đọc bị kẹp ở mép, được phép trùng tâm).
// Với vUv đúng VÀ vUv lệch ±REL (GPU nào cũng có thể tính ra), mọi phép đọc phải cách biên texel ≥ 0,25 (GPU nào cũng
// chọn cùng texel cho toạ độ đó) và lân cận phải đúng texel kề của tâm (P/Pt/Pb… không bao giờ trùng texel ⇒ dz ≠ 0).
function checkAxis(name, { axis, reads }, k, { n, texel, toTex, raw = toTex, N }) {
  const bad = [], offs = [...new Set(reads.map((r) => r[k]))];   // độ lệch (texel) của các lần đọc trên trục này
  for (let i = 0; i < n && bad.length < 4; i++) {
    for (const u of [(i + 0.5) / n, (i + 0.5) / n * (1 - REL), (i + 0.5) / n * (1 + REL)]) {
      const c = Math.floor(toTex(axis(u, texel)));
      for (const o of offs) {
        const s = axis(u, texel) + o * texel, X = toTex(s), f = X - Math.floor(X), gap = Math.min(f, 1 - f);
        if (gap < 0.25) { bad.push(`pixel ${i} (vUv ${u}) lệch ${o}: texel ${X.toFixed(5)}, cách biên ${gap.toFixed(5)}`); continue; }
        const tr = Math.floor(raw(s));
        if (o && tr >= 0 && tr < N && Math.floor(X) - c !== o) bad.push(`pixel ${i} (vUv ${u}): lân cận ${o} đọc texel ${Math.floor(X)}, tâm ${c}`);
      }
    }
  }
  assert.deepEqual(bad, [], `${name}: đọc depth NEAREST rơi vào hoà/biên texel`);
}

const SIZES = [[1920, 1080], [2560, 1440], [1366, 768], [1365, 767], [390, 844]];

test('AO_FS (TIER ≥ 2 mặc định): mọi lần đọc depth nửa phân giải nằm ở tâm texel, không hoà', () => {
  for (const [W, H] of SIZES) {
    const p = new SceneAOPass(new Scene(), new PerspectiveCamera());
    p.setSize(W, H);
    const c = contract(p.aoMat.fragmentShader), t = p.aoMat.uniforms.uFullTexel.value;
    for (const [k, n, texel, N] of [[0, p.aoRT.width, t.x, p.sceneRT.width], [1, p.aoRT.height, t.y, p.sceneRT.height]]) {
      checkAxis(`${W}×${H} trục ${'xy'[k]}`, c, k, { n, texel, N, toTex: (s) => s * N });
    }
  }
});

test('AO_DYN_FS (gfx2 dynres): cùng hợp đồng trên vùng chiếm của pool, mọi thang phân giải', () => {
  for (const [W, H] of SIZES) {
    for (const scale of [1, 0.85, 0.5]) {
      const pool = createRTPool({ maxRenderMP: 0.9 });
      const p = new SceneAOPass(new Scene(), new PerspectiveCamera(), { dynres: pool });
      p.setSize(W, H); pool.setScale(scale);
      const u = p.aoMat.uniforms, c = contract(p.aoMat.fragmentShader);
      assert.match(p.aoMat.fragmentShader, /hpSceneUV/, 'dynres phải gắn AO_DYN_FS');
      for (const [k, key, rect] of [[0, 'x', 'z'], [1, 'y', 'w']]) {
        const scaleUV = u.uUvScale.value[key], pt = u.uPoolTexel.value[key];
        // hpSceneUV: clamp(uv·uUvScale, ½ texel pool, uUvScale − ½ texel pool) → toạ độ texel trong pool
        const toTex = (s) => Math.min(Math.max(s * scaleUV, pt * 0.5), scaleUV - pt * 0.5) / pt, raw = (s) => s * scaleUV / pt;
        checkAxis(`dyn ${W}×${H}@${scale} trục ${key}`, c, k, { n: p.aoRT.viewport[rect], texel: u.uFullTexel.value[key], N: p.sceneRT.viewport[rect], toTex, raw });
      }
      pool.dispose();
    }
  }
});
