await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync} = await import('node:fs');
const {execFileSync} = await import('node:child_process');
const {createHash} = await import('node:crypto');
const {tmpdir} = await import('node:os');
const {join} = await import('node:path');
const {pathToFileURL} = await import('node:url');
const {deflateSync} = await import('node:zlib');
const {parse, walk} = await import('../../tools/gfx/patch_audit.mjs');
const {writeGlb} = await import('../../tools/lib/glb_io.mjs');

// Execute the shipped assertions and source selection with a real, tiny Git
// repository. No production asset/history, network, browser or envSkip needed.
const target = new URL('./nqoe3f_lite.test.mjs', import.meta.url);
const source = readFileSync(target, 'utf8'), callbacks = new Map();
let reader;
walk(parse(source), node => {
  if (node.type === 'FunctionDeclaration' && node.id.name === 'readRebakedLite') reader = node;
  if (node.type !== 'CallExpression' || node.callee.name !== 'test'
      || node.arguments[0]?.type !== 'TemplateLiteral') return;
  const title = node.arguments[0].quasis.map(part => part.value.cooked).join('');
  for (const kind of ['in-tree lite is pinned', 'rebaked lite retains source hands/midface']) {
    if (title.includes(kind)) callbacks.set(kind, node.arguments.at(-1));
  }
});
assert.equal(callbacks.size, 2, 'replay both real asset oracles');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const name = 'nq_cn_female', assetPath = `assets_lite/n2/${name}.glb`;

function png1024() {
  const chunk = (type, bytes) => {
    const tag = Buffer.from(type), out = Buffer.alloc(bytes.length + 12);
    out.writeUInt32BE(bytes.length); tag.copy(out, 4); bytes.copy(out, 8);
    let crc = 0xffffffff;
    for (const byte of Buffer.concat([tag, bytes])) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
    out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, bytes.length + 8);
    return out;
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(1024); ihdr.writeUInt32BE(1024, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(Buffer.alloc(1024 * (1 + 1024 * 4)))), chunk('IEND', Buffer.alloc(0))]);
}
const png = png1024();
function glb(changed = false) {
  const attributes = {
    POSITION: ['VEC3', [.5,1.2,.1, .6,1.25,.1, .5,1.3,.12,
      0,1.45,.12, .1,1.55,.08, -.1,1.65,.12,
      0,1.7,.12, .1,1.8,.08, -.1,1.9,.12,
      0,1.15,-.1, .04,1.2,-.11, -.04,1.25,-.1]],
    TEXCOORD_0: ['VEC2', Array.from({length:12}, (_,i) => [i/12, i%2]).flat()],
    NORMAL: ['VEC3', Array.from({length:12}, () => [0,0,1]).flat()],
    JOINTS_0: ['VEC4', Array.from({length:12}, (_,i) => [i<3?1:i<9?2:0,0,0,0]).flat()],
    WEIGHTS_0: ['VEC4', Array.from({length:12}, () => [1,0,0,0]).flat()],
  };
  if (changed) attributes.POSITION[1][0] += .01;
  const json = {asset:{version:'2.0'}, buffers:[{byteLength:0}], bufferViews:[], accessors:[],
    meshes:[{primitives:[{attributes:{}}]}], nodes:[{name:'Hips'}, {name:'LeftHand'}, {name:'Head'}, {mesh:0,skin:0}],
    skins:[{joints:[0,1,2]}], extensionsRequired:['EXT_meshopt_compression'],
    extras:{nqoe3ffu:{protectedHandTriangles:1,protectedFaceTriangles:2}}};
  const chunks = [], widths = {SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
  const view = bytes => {
    const id = json.bufferViews.length;
    json.bufferViews.push({buffer:0,byteOffset:json.buffers[0].byteLength,byteLength:bytes.length});
    json.buffers[0].byteLength += bytes.length; chunks.push(bytes); return id;
  };
  const add = (type, values, componentType = 5126) => {
    const bytes = Buffer.alloc(values.length * 4), id = json.accessors.length;
    values.forEach((value,i) => componentType === 5125 ? bytes.writeUInt32LE(value,i*4) : bytes.writeFloatLE(value,i*4));
    json.accessors.push({type,componentType,count:values.length/widths[type],bufferView:view(bytes)}); return id;
  };
  const primitive = json.meshes[0].primitives[0];
  for (const [semantic,[type,values]] of Object.entries(attributes)) primitive.attributes[semantic] = add(type,values,semantic==='JOINTS_0'?5125:5126);
  primitive.indices = add('SCALAR',Array.from({length:12},(_,i)=>i),5125);
  const input = add('SCALAR',[0,1]), output = add('VEC3',[0,0,0,0,0,0]);
  json.animations = ['Idle','Walk','Run','Wave','Phone','SitDown','Sit','Stand'].map(name => ({name,
    samplers:[{input,output}],channels:[{sampler:0,target:{node:0,path:'translation'}}]}));
  json.images = [{mimeType:'image/png',bufferView:view(png)}];
  return writeGlb({json,bin:Buffer.concat(chunks)});
}
const rebake = glb(), published = glb(true), expected = hash(rebake);

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(),'cifix118-lite-'));
  t.after(() => rmSync(root,{recursive:true,force:true}));
  const env = {...process.env,GIT_CONFIG_GLOBAL:'/dev/null',GIT_CONFIG_SYSTEM:'/dev/null',GIT_NO_LAZY_FETCH:'1'};
  for (const key of ['GIT_DIR','GIT_WORK_TREE','GIT_INDEX_FILE','GIT_COMMON_DIR','GIT_OBJECT_DIRECTORY','GIT_ALTERNATE_OBJECT_DIRECTORIES']) delete env[key];
  const git = (...args) => execFileSync('git',args,{cwd:root,env,timeout:10000,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
  const write = (path, bytes) => { mkdirSync(join(root,path,'..'),{recursive:true}); writeFileSync(join(root,path),bytes); };
  git('init','-q','--initial-branch=cifix118-fixture');
  git('config','user.name','CIFIX118 fixture'); git('config','user.email','fixture@example.invalid');
  git('config','commit.gpgsign','false'); git('config','core.hooksPath','/dev/null');
  write(`assets/n2/${name}.glb`,rebake); write(assetPath,published);
  git('add','-f','.'); git('commit','-qm','published asset fixture'); const pin = git('rev-parse','HEAD');
  write('js/assets.js',`export const ASSETS_SHA = '${pin}';\n`); write(assetPath,rebake);
  git('add','-f','.'); git('commit','-qm','unpublished source rebake');
  return {root,pin,write,git};
}
function check(f, kind = 'in-tree lite is pinned') {
  const fixtureUrl = pathToFileURL(join(f.root,'tests/nq/nqoe3f_lite.test.mjs')).href;
  const extract = node => source.slice(node.start,node.end).replaceAll('import.meta.url',JSON.stringify(fixtureUrl))
    .replaceAll('import(','loadModule(');
  const pins = {[name]:expected};
  const readRebakedLite = reader ? Function('readFileSync','execFileSync','createHash','litePins','pin',
    `return (${extract(reader)});`)(readFileSync,execFileSync,createHash,pins,f.pin) : undefined;
  return Function('assert','readFileSync','execFileSync','createHash','litePins','pin','name','sha256','donor','readRebakedLite','loadModule',
    `return (${extract(callbacks.get(kind))})();`)(assert,readFileSync,execFileSync,createHash,pins,f.pin,name,expected,
      `${f.pin}:assets/n2/${name}.glb`,readRebakedLite,specifier=>import(new URL(specifier,target).href));
}

test('CIFIX118 source rebake passes both unchanged asset oracles', async t => {
  const f = fixture(t); await check(f); await check(f,'rebaked lite retains source hands/midface');
});
test('CIFIX118 pinned asset overlay still checks the committed rebake hash and schema', async t => {
  const f = fixture(t); f.write(assetPath,published); await check(f);
});
test('CIFIX118 pinned asset overlay compares committed protected triangles to the full donor', async t => {
  const f = fixture(t); f.write(assetPath,published); await check(f,'rebaked lite retains source hands/midface');
});
test('CIFIX118 unrelated disk corruption cannot fall back to a good source blob', async t => {
  const f = fixture(t), bad = Buffer.from(rebake); bad[bad.length-1] ^= 1; f.write(assetPath,bad);
  await assert.rejects(check(f),{code:'ERR_ASSERTION',message:new RegExp(name)});
});
test('CIFIX118 source hash drift remains a failure behind an exact pinned overlay', async t => {
  const f = fixture(t); f.write(assetPath,published); f.git('add','-f',assetPath); f.git('commit','-qm','broken source rebake');
  await assert.rejects(check(f),{code:'ERR_ASSERTION',message:new RegExp(name)});
});
test('CIFIX118 source geometry drift remains a failure behind an exact pinned overlay', async t => {
  const f = fixture(t); f.write(assetPath,published); f.git('add','-f',assetPath); f.git('commit','-qm','broken source rebake');
  await assert.rejects(check(f,'rebaked lite retains source hands/midface'),{code:'ERR_ASSERTION',message:/protected source triangle 0/});
});
test('CIFIX118 a missing source blob cannot silently accept published bytes', async t => {
  const f = fixture(t); f.git('rm','-q',assetPath); f.git('commit','-qm','missing source rebake'); f.write(assetPath,published);
  await assert.rejects(check(f));
});
test('CIFIX118 clean source archives need no Git metadata', async t => {
  const f = fixture(t); rmSync(join(f.root,'.git'),{recursive:true,force:true}); await check(f);
});
test('CIFIX118 archives with wrong asset bytes still fail without skipping', async t => {
  const f = fixture(t); f.write(assetPath,published); rmSync(join(f.root,'.git'),{recursive:true,force:true});
  await assert.rejects(check(f),{code:'ERR_ASSERTION',message:new RegExp(name)});
});
