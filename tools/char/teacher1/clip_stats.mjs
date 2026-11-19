// In biên độ chuyển động từng clip (Hips trôi/xoay, chân, tay) để chọn clip đứng yên cho NPC.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const GT = process.env.GLTF_TRANSFORM_ROOT ?? 'C:/Users/Admin/AppData/Roaming/npm/node_modules/@gltf-transform/cli/node_modules';
const lib = p => import(pathToFileURL(path.join(GT, p)).href);
const { NodeIO } = await lib('@gltf-transform/core/dist/index.js');
const { ALL_EXTENSIONS } = await lib('@gltf-transform/extensions/dist/index.js');
const { MeshoptDecoder } = await lib('meshoptimizer/index.js'); await MeshoptDecoder.ready;
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(process.argv[2]);
const ang = (a, b) => { const d = Math.abs(a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3]); return 2 * Math.acos(Math.min(1, d)) * 180 / Math.PI; };
for (const clip of doc.getRoot().listAnimations()) {
  const row = {};
  for (const ch of clip.listChannels()) {
    const n = ch.getTargetNode().getName(), p = ch.getTargetPath(), v = ch.getSampler().getOutput().getArray(), t = ch.getSampler().getInput().getArray();
    if (p === 'translation' && n === 'Hips') { const ext = [0,1,2].map(k => { let lo = 1e9, hi = -1e9; for (let i = k; i < v.length; i += 3) { lo = Math.min(lo, v[i]); hi = Math.max(hi, v[i]); } return +(hi - lo).toFixed(3); }); row.hipsMove = ext; row.len = +t[t.length-1].toFixed(2); }
    if (p === 'rotation' && ['Hips','LeftUpLeg','RightUpLeg','LeftArm','RightArm','Spine02','Head'].includes(n)) { let m = 0, e = 0; const f = [v[0],v[1],v[2],v[3]]; for (let i = 4; i < v.length; i += 4) m = Math.max(m, ang(f, [v[i],v[i+1],v[i+2],v[i+3]])); e = ang(f, [v[v.length-4],v[v.length-3],v[v.length-2],v[v.length-1]]); row[n] = Math.round(m) + '/' + Math.round(e); }
  }
  console.log(clip.getName().padEnd(8), JSON.stringify(row));
}
