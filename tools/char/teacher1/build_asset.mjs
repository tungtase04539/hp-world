// TEACHER1 — đóng gói GLB cô giáo áo dài cho game từ các tệp Meshy (ngoài repo):
//   node build_asset.mjs --anim <merged_animations.glb> --extra <retarget.glb>=Receive --rig <rigged.glb> --out <thư mục> [--name co_giao_aodai]
// Nền = GLB clip thư viện (lưới + xương + ảnh màu). Thêm clip nhận hoa (gán lại theo TÊN khớp), lấy normal map từ GLB rig
// (GLB clip của Meshy bỏ normal/metal/rough), đổi tên clip theo bộ nạp js/nq/teachers/aodai.js, rồi xuất:
//   full: ≤ 30.000 tam giác, ảnh màu + normal 2048 JPEG, meshopt   → <name>.glb
//   lite: ≤ 15.000 tam giác, ảnh màu + normal 1024 JPEG, meshopt    → <name>_lite.glb (bỏ normal thì mặt loang mảng)
// Thư viện gltf-transform/sharp/meshoptimizer lấy từ bản CLI cài toàn cục (không thêm phụ thuộc vào repo).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const GT = process.env.GLTF_TRANSFORM_ROOT ?? 'C:/Users/Admin/AppData/Roaming/npm/node_modules/@gltf-transform/cli/node_modules';
const lib = p => import(pathToFileURL(path.join(GT, p)).href);
const { NodeIO } = await lib('@gltf-transform/core/dist/index.js');
const { ALL_EXTENSIONS } = await lib('@gltf-transform/extensions/dist/index.js');
const fn = await lib('@gltf-transform/functions/dist/index.js');
const { MeshoptEncoder, MeshoptSimplifier, MeshoptDecoder } = await lib('meshoptimizer/index.js');
const sharp = (await lib('sharp/lib/index.js')).default;
await MeshoptEncoder.ready; await MeshoptSimplifier.ready; await MeshoptDecoder.ready;
const args = process.argv.slice(2), arg = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const all = n => args.flatMap((a, i) => a === '--' + n ? [args[i + 1]] : []);
const RENAME = { Idle: 'Idle', Agree_Gesture: 'Nod', Formal_Bow: 'Bow', Wave_One_Hand: 'Wave', Stand_and_Chat: 'Talk' };
const io = () => new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const out = arg('out'), name = arg('name', 'co_giao_aodai'), HEAD_PITCH = Number(arg('head-pitch', '0'));
fs.mkdirSync(out, { recursive: true });

async function assemble() {
  const doc = await io().read(arg('anim')), root = doc.getRoot(), buffer = root.listBuffers()[0];
  const byName = new Map(root.listNodes().map(n => [n.getName(), n]));
  for (const clip of root.listAnimations()) {
    // Một clip lẻ mang tên dạng 'Armature|Wave_One_Hand|baselayer'; nhiều clip thì chỉ là khoá thư viện.
    const to = RENAME[clip.getName().split('|').find(part => RENAME[part]) ?? clip.getName()];
    if (!to) throw Error('Clip lạ trong GLB thư viện: ' + clip.getName());
    clip.setName(to);
  }
  for (const spec of all('extra')) {
    const [file, clipName] = spec.split('='), extra = await io().read(file), clips = extra.getRoot().listAnimations();
    if (clips.length !== 1) throw Error(file + ': cần đúng 1 clip, có ' + clips.length);
    const made = doc.createAnimation(clipName);
    for (const channel of clips[0].listChannels()) {
      const target = byName.get(channel.getTargetNode().getName());
      if (!target) throw Error('Không có khớp ' + channel.getTargetNode().getName());
      const s = channel.getSampler();
      const input = doc.createAccessor().setType('SCALAR').setArray(new Float32Array(s.getInput().getArray())).setBuffer(buffer);
      const values = new Float32Array(s.getOutput().getArray());
      // Text to Motion không giữ nhân vật tại chỗ: khoá trôi ngang của Hips (giữ nhún lên xuống).
      if (channel.getTargetPath() === 'translation' && target.getName() === 'Hips') for (let i = 3; i < values.length; i += 3) { values[i] = values[0]; values[i + 2] = values[2]; }
      // Chuyển động sinh từ chữ để đầu hơi cúi ⇒ mặt tối và bị nhìn từ trên xuống: ngẩng lại quanh trục X của khớp Head.
      if (channel.getTargetPath() === 'rotation' && target.getName() === 'Head' && HEAD_PITCH) {
        const h = HEAD_PITCH * Math.PI / 360, px = Math.sin(h), pw = Math.cos(h);
        for (let i = 0; i < values.length; i += 4) {
          const [x, y, z, w] = values.subarray(i, i + 4);
          values[i] = x * pw + w * px; values[i + 1] = y * pw + z * px; values[i + 2] = z * pw - y * px; values[i + 3] = w * pw - x * px;
        }
      }
      const output = doc.createAccessor().setType(s.getOutput().getType()).setArray(values).setBuffer(buffer);
      const sampler = doc.createAnimationSampler().setInput(input).setOutput(output).setInterpolation(s.getInterpolation());
      made.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(target).setTargetPath(channel.getTargetPath()).setSampler(sampler));
    }
  }
  const materials = root.listMaterials();
  if (materials.length !== 1) throw Error('Cần đúng 1 vật liệu, có ' + materials.length);
  const material = materials[0].setName('co_giao_aodai').setMetallicFactor(0).setRoughnessFactor(.74).setMetallicRoughnessTexture(null).setEmissiveTexture(null).setOcclusionTexture(null);
  if (arg('rig')) {
    const rig = await io().read(arg('rig')), rm = rig.getRoot().listMaterials()[0], normal = rm?.getNormalTexture();
    const a = root.listMeshes()[0].listPrimitives()[0], b = rig.getRoot().listMeshes()[0].listPrimitives()[0];
    const same = a.getAttribute('TEXCOORD_0').getCount() === b.getAttribute('TEXCOORD_0').getCount()
      && Buffer.from(a.getAttribute('TEXCOORD_0').getArray().buffer).equals(Buffer.from(b.getAttribute('TEXCOORD_0').getArray().buffer));
    if (normal && same) material.setNormalTexture(doc.createTexture('normal').setImage(normal.getImage()).setMimeType(normal.getMimeType()));
    else console.error('CẢNH BÁO: không gắn normal map (UV khác hoặc rig không có)');
  }
  material.getBaseColorTexture()?.setName('base');
  return doc;
}
const tris = doc => doc.getRoot().listMeshes().flatMap(m => m.listPrimitives()).reduce((n, p) => n + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0);
async function finish(doc, { file, maxTris, size, normal }) {
  if (!normal) doc.getRoot().listMaterials()[0].setNormalTexture(null);
  await doc.transform(fn.resample(), fn.dedup(), fn.prune());
  if (tris(doc) > maxTris) {
    await doc.transform(fn.weld(), fn.simplify({ simplifier: MeshoptSimplifier, ratio: maxTris / tris(doc) * .985, error: .01, lockBorder: false }));
  }
  if (tris(doc) > maxTris) throw Error(`${file}: ${tris(doc)} tam giác > ${maxTris}`);
  await doc.transform(
    fn.textureCompress({ encoder: sharp, targetFormat: 'jpeg', resize: [size, size], quality: 90, slots: /baseColor/ }),
    fn.textureCompress({ encoder: sharp, targetFormat: 'jpeg', resize: [size, size], quality: 90, slots: /normal/ }),
    fn.prune(), fn.reorder({ encoder: MeshoptEncoder }), fn.meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const target = path.join(out, file);
  await io().write(target, doc);
  const root = doc.getRoot();
  return { file: target, bytes: fs.statSync(target).size, tris: tris(doc),
    textures: root.listTextures().map(t => ({ name: t.getName(), mime: t.getMimeType(), size: t.getSize(), bytes: t.getImage().byteLength })),
    clips: root.listAnimations().map(a => ({ name: a.getName(), seconds: +Math.max(...a.listSamplers().map(s => { const v = s.getInput().getArray(); return v[v.length - 1]; })).toFixed(3) })),
    joints: root.listSkins()[0].listJoints().map(j => j.getName()) };
}
const report = { full: await finish(await assemble(), { file: name + '.glb', maxTris: 30000, size: 2048, normal: true }),
  lite: await finish(await assemble(), { file: name + '_lite.glb', maxTris: 15000, size: 1024, normal: true }) };
fs.writeFileSync(path.join(out, name + '_build.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));
