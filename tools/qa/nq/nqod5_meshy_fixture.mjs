// QA only: compose the unexported Meshy body and merged animation inputs.
// The lite URL deliberately uses the same body until the NQOC exports arrive.
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

const rename = Object.freeze({Idle:'Idle', walking_2:'Walk', Walking_Woman:'Walk', Run_02:'Run',
  Big_Wave_Hello:'Wave', Wave_One_Hand:'Wave', Phone_Call_Gesture:'Phone',
  Stand_to_Sit_Transition_M:'SitDown', Step_to_Sit_Transition:'SitDown',
  Chair_Sit_Idle_M:'Sit', Chair_Sit_Idle_F:'Sit',
  Sit_to_Stand_Transition_M:'Stand', Sit_to_Stand_Transition_F:'Stand'});
export const NQ_MESHY_CLIPS = Object.freeze(['Idle','Walk','Run','Wave','Phone','SitDown','Sit','Stand']);

function clipName(name) {
  const parts = name.split('|');
  const key = Object.keys(rename).find(k => parts.some(p => k === 'Idle' ? p === k : p.startsWith(k)));
  if (!key) throw new Error(`Unrecognised Meshy clip: ${name}`);
  return rename[key];
}

export function renameNqClips(clips) {
  return clips.map(source => {
    const clip = source.clone();
    clip.name = clipName(source.name);
    if (clip.name === 'Walk' || clip.name === 'Run') for (const track of clip.tracks) {
      if (!/(?:^|[/.])Hips\.position$/.test(track.name)) continue;
      for (let i = 3; i < track.values.length; i += 3) {
        track.values[i] = track.values[0]; track.values[i + 2] = track.values[2];
      }
    }
    return clip;
  });
}

export async function installNqMeshyFixture(dir, loadGlb) {
  const node = typeof process !== 'undefined' && !!process.versions?.node;
  const fs = node ? await import('node:fs/promises') : null;
  const base = String(dir).replace(/\/$/, '');
  const roots = [base, base.replace(/nqoc_in$/, 'nqocw_in')];
  if (roots[0] === roots[1]) roots.splice(1);
  const entries = [];
  for (const root of roots) {
    let manifest;
    try {
      manifest = node ? JSON.parse(await fs.readFile(`${root}/MANIFEST.json`, 'utf8'))
        : await (await fetch(`${root}/MANIFEST.json`)).json();
    } catch (e) { if (root === base) throw e; continue; }
    for (const entry of manifest.entries) {
      if (entry.status && entry.status !== 'DONE' && entry.status !== 'SUCCEEDED') continue;
      entries.push({...entry, dir:`${root}/${entry.tag}`});
    }
  }
  if (!entries.length) throw new Error('NQOD5_MESHY: no DONE Meshy bodies in the manifest');
  const previous = GLTFLoader.prototype.loadAsync;
  const raw = loadGlb || ((url, loader) => previous.call(loader, url));
  const clipCache = new Map();
  async function loadClips(entry, loader = new GLTFLoader()) {
    if (!clipCache.has(entry.tag)) clipCache.set(entry.tag,(async()=>{
      const anim = await raw(`${entry.dir}/anim.glb`, loader), clips = renameNqClips(anim.animations);
      const resources = new Set();
      anim.scene.traverse(m=>{if(m.isMesh){resources.add(m.geometry);if(m.skeleton)resources.add(m.skeleton);for(const material of [].concat(m.material)){resources.add(material);for(const value of Object.values(material))if(value?.isTexture)resources.add(value);}}});
      for (const resource of resources) resource.dispose();
      return clips;
    })());
    return clipCache.get(entry.tag);
  }
  async function load(entry, loader = new GLTFLoader()) {
    const rig = await raw(`${entry.dir}/rig.glb`, loader);
    rig.animations = await loadClips(entry,loader);
    for (const name of NQ_MESHY_CLIPS) if (!rig.animations.some(c => c.name === name)) throw new Error(`${entry.tag}: missing ${name}`);
    return rig;
  }
  GLTFLoader.prototype.loadAsync = function(url, ...args) {
    const match = String(url).match(/(?:^|\/)assets(?:_lite)?\/n2\/(nq_(?:hsw|hs|cn|le))_(male|female)\.glb(?:[?#].*)?$/);
    if (match) {
      const entry = entries.find(e => e.key === match[1] && e.gender === match[2]);
      if (entry) return load(entry, this);
      return previous.call(this, String(url).replace(match[1], 'cong_so'), ...args);
    }
    return previous.call(this, url, ...args);
  };
  return {entries, load, loadClips, liteIsFull:true, restore() { GLTFLoader.prototype.loadAsync = previous; }};
}

// Node-only staging for the real boot, whose asset fetcher calls parseAsync
// directly. Keep every PBR image/rig byte; append remapped animation accessors.
// These composed GLBs are QA inputs under ignored assets paths, never exports.
export async function stageNqMeshyFixture(entries, root) {
  const fs = await import('node:fs/promises');
  const path = await import('node:path');
  const crypto = await import('node:crypto');
  const unpack = data => {
    const length = data.readUInt32LE(12), json = JSON.parse(data.subarray(20,20+length));
    const start = 20+length, binLength = data.readUInt32LE(start);
    return {json,bin:Buffer.from(data.subarray(start+8,start+8+binLength))};
  };
  const rows = [];
  for (const entry of entries) {
    const rig = unpack(await fs.readFile(`${entry.dir}/rig.glb`)), anim = unpack(await fs.readFile(`${entry.dir}/anim.glb`));
    const j = rig.json, a = anim.json, viewOffset = j.bufferViews.length, accessorOffset = j.accessors.length;
    const nodes = new Map(j.nodes.map((n,i)=>[n.name,i]));
    const animations = a.animations.map(source => {
      const name = clipName(source.name);
      const channels = source.channels.map(channel => {
        const node = a.nodes[channel.target.node].name, mapped = nodes.get(node);
        if (mapped === undefined) throw new Error(`${entry.tag}: animation node ${node} absent`);
        if ((name==='Walk'||name==='Run') && node==='Hips' && channel.target.path==='translation') {
          const accessor = a.accessors[source.samplers[channel.sampler].output], view = a.bufferViews[accessor.bufferView];
          if (accessor.componentType!==5126 || accessor.type!=='VEC3') throw new Error('Expected float Hips translation');
          const offset = (view.byteOffset||0)+(accessor.byteOffset||0), stride = view.byteStride||12;
          for (let i=1;i<accessor.count;i++) for (const component of [0,8]) anim.bin.writeFloatLE(anim.bin.readFloatLE(offset+component),offset+i*stride+component);
        }
        return {...channel,target:{...channel.target,node:mapped}};
      });
      return {...source,name,channels,samplers:source.samplers.map(s=>({...s,input:s.input+accessorOffset,output:s.output+accessorOffset}))};
    });
    j.bufferViews.push(...a.bufferViews.map(v=>({...v,buffer:0,byteOffset:(v.byteOffset||0)+rig.bin.length})));
    j.accessors.push(...a.accessors.map(v=>({...v,bufferView:v.bufferView+viewOffset})));
    j.animations = animations;
    j.buffers = [{byteLength:rig.bin.length+anim.bin.length}];
    j.extras = {...j.extras,nqod5QaFixture:{tag:entry.tag,liteIsFull:true}};
    const json = Buffer.from(JSON.stringify(j).padEnd(Math.ceil(Buffer.byteLength(JSON.stringify(j))/4)*4,' '));
    const bin = Buffer.concat([rig.bin,anim.bin]), out = Buffer.alloc(28+json.length+bin.length);
    out.writeUInt32LE(0x46546c67);out.writeUInt32LE(2,4);out.writeUInt32LE(out.length,8);
    out.writeUInt32LE(json.length,12);out.writeUInt32LE(0x4e4f534a,16);json.copy(out,20);
    out.writeUInt32LE(bin.length,20+json.length);out.writeUInt32LE(0x004e4942,24+json.length);bin.copy(out,28+json.length);
    for (const prefix of ['assets','assets_lite']) {
      const file = path.join(root,prefix,'n2',`${entry.key}_${entry.gender}.glb`);
      await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,out);
    }
    rows.push({tag:entry.tag,bytes:out.length,sha256:crypto.createHash('sha256').update(out).digest('hex'),clips:animations.map(c=>c.name),liteIsFull:true});
  }
  return rows;
}
