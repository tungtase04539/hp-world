await import('./net/register.mjs');
const {test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {createHash}=await import('node:crypto');
const {readGlb,imageBytes}=await import('../tools/lib/glb_io.mjs');
const {accessorData,topology}=await import('../tools/npc4_lite_geom.mjs');
import {envSkip,gitHas} from './helpers/env_gate.mjs';
const NEW='23545943032b3dbdb0c66c1fcd4019b8ca086d08';
const PARENT='29f55cf8c9503df4a52d5a077bcf6a0fbc598787';
const OLD='0120be106238e95d8db230ce960061a1defa15ec';
// A0-verified publication literals; no attachment or evidence-directory dependency.
const FILES=[
  {"path":"assets_lite/npc4_P1_l0_f0.glb","bytes":1157120,"sha256":"4f7b03718fc369fa80aae1522719e42bb754f9c9af6950dbaa6f44a056b3702f","tris":6746,"components":1,"openEdges":17,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":256,"height":256,"mime":"image/png"},{"slot":"mr","width":256,"height":256,"mime":"image/png"}]},
  {"path":"assets_lite/npc4_P1_l0_f1.glb","bytes":1157500,"sha256":"0cc6dd9868dc9005040e2f7a834f4a87dbd1176b38fa6c10cab4a2766d8b9754","tris":6746,"components":1,"openEdges":17,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":256,"height":256,"mime":"image/png"},{"slot":"mr","width":256,"height":256,"mime":"image/png"}]},
  {"path":"assets_lite/npc4_P1_l1_f0.glb","bytes":1027024,"sha256":"996e413ec460a6ea5dfe869c8b5adcce11e7edb25714c71382d6dca330457b65","tris":6746,"components":1,"openEdges":17,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P1_l1_f1.glb","bytes":1027404,"sha256":"fe526ae4810c53625250f557984ff27bd4e657de05b8f57929e4e1a55e6c0c06","tris":6746,"components":1,"openEdges":17,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P1_l2_f0.glb","bytes":1037632,"sha256":"9cca5c465fdfc1ab148c82a875c9014067c55d2ce342151a33d30404c0bc2477","tris":6746,"components":1,"openEdges":17,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P1_l2_f1.glb","bytes":1038012,"sha256":"f6dc38244705974397d5856636974b65508a66bb8fe3b3123c08df294aae1458","tris":6746,"components":1,"openEdges":17,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P2_l0_f0.glb","bytes":1414956,"sha256":"fbb9ebdbe7ee6ee2ba5532402cd065aa44443012e4bb46f9903080105f0d2887","tris":6606,"components":1,"openEdges":72,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":256,"height":256,"mime":"image/png"},{"slot":"mr","width":256,"height":256,"mime":"image/png"}]},
  {"path":"assets_lite/npc4_P2_l0_f1.glb","bytes":1415736,"sha256":"f7010bc8ba37b2acf4c43ed21b8f59670a01fc78aaf39562c32a6f26e30f8969","tris":6606,"components":1,"openEdges":72,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":256,"height":256,"mime":"image/png"},{"slot":"mr","width":256,"height":256,"mime":"image/png"}]},
  {"path":"assets_lite/npc4_P2_l1_f0.glb","bytes":1269192,"sha256":"7b2eebef10e2daf645391993b61359c329787dc08c1c942fa6b518a886b61fc0","tris":6606,"components":1,"openEdges":72,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P2_l1_f1.glb","bytes":1269972,"sha256":"78dacc29fd7e2d5bc3fd4fa9984e45c102eed7ed2c6408755a15f21c00e924f8","tris":6606,"components":1,"openEdges":72,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P2_l2_f0.glb","bytes":1282224,"sha256":"fd263eacac69bed19502616c5187522f63affc5c76042ca08d3e5fc7dac77985","tris":6606,"components":1,"openEdges":72,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P2_l2_f1.glb","bytes":1283004,"sha256":"e0c49388bb359d677769bfa8bb28b0d5e30350339e5fb7dda37e55cda9bcce47","tris":6606,"components":1,"openEdges":72,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P3_l0_f0.glb","bytes":1092000,"sha256":"70e709a33d79831ba871843597e84193eb381b41658a56ab57be9db78aec87d4","tris":6778,"components":1,"openEdges":4,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":256,"height":256,"mime":"image/png"},{"slot":"mr","width":256,"height":256,"mime":"image/png"}]},
  {"path":"assets_lite/npc4_P3_l0_f1.glb","bytes":1092032,"sha256":"2b088edd20f6f033e51212524c76dfc77591b0a475166193c2aaa2aea85164cc","tris":6778,"components":1,"openEdges":4,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":256,"height":256,"mime":"image/png"},{"slot":"mr","width":256,"height":256,"mime":"image/png"}]},
  {"path":"assets_lite/npc4_P3_l1_f0.glb","bytes":966576,"sha256":"a8b28cf539f235b8b051b1026e855e0c0f7228fbc2d83c85269096e54cb3a9f0","tris":6778,"components":1,"openEdges":4,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P3_l1_f1.glb","bytes":966608,"sha256":"348bf5ccfd3e2be82bfdbcb63d07ee5d01f2de6c82e7cced8b6490dbd4f3226f","tris":6778,"components":1,"openEdges":4,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P3_l2_f0.glb","bytes":971880,"sha256":"55bbe4a717de48a8768d4edebe686697edf2a31eada27b1174ffde570d8912e5","tris":6778,"components":1,"openEdges":4,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P3_l2_f1.glb","bytes":971912,"sha256":"6ec75bb39458263322080b879ca300a5a3cd089db70a81c40872ad782b4d9b6d","tris":6778,"components":1,"openEdges":4,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P4_l0_f0.glb","bytes":1099056,"sha256":"617a16235f74c5f955e42b205caac296dca400b65ffa9aeecf15f8651fd21930","tris":6700,"components":1,"openEdges":8,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":256,"height":256,"mime":"image/png"},{"slot":"mr","width":256,"height":256,"mime":"image/png"}]},
  {"path":"assets_lite/npc4_P4_l0_f1.glb","bytes":1099136,"sha256":"63d0e3399783803f8a272c84b5632490c443b538d44c586ee03d1162527f6c34","tris":6700,"components":1,"openEdges":8,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":256,"height":256,"mime":"image/png"},{"slot":"mr","width":256,"height":256,"mime":"image/png"}]},
  {"path":"assets_lite/npc4_P4_l1_f0.glb","bytes":977664,"sha256":"6bfdbd045ba7fa23c5183b99e5a105db302400ea279ca2d5a8b3623ae9489cb8","tris":6700,"components":1,"openEdges":8,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P4_l1_f1.glb","bytes":977744,"sha256":"112be47ce5e8a7f1858c2428ad9f082add39f0a99b4b8b17834bf34412ee0ef1","tris":6700,"components":1,"openEdges":8,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P4_l2_f0.glb","bytes":992512,"sha256":"71b80b2e463b2c7ed6f7f2c28776f15e2f3cfe635225a2aa9b76b59850fe454f","tris":6700,"components":1,"openEdges":8,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P4_l2_f1.glb","bytes":992592,"sha256":"c4d5eb21d6321d0d821a05f4ea736765600e35a8f9f5ccae0af69707df73c1d0","tris":6700,"components":1,"openEdges":8,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P5_l0_f0.glb","bytes":1114940,"sha256":"0999059204b153e5b22b7216093cca5e3de0be5476874648f342181aec03e2de","tris":6750,"components":1,"openEdges":11,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":256,"height":256,"mime":"image/png"},{"slot":"mr","width":256,"height":256,"mime":"image/png"}]},
  {"path":"assets_lite/npc4_P5_l0_f1.glb","bytes":1115252,"sha256":"8bbfd6809d911825aacc893081ac79dfbec48676d499ccf74fa3a533db0c391d","tris":6750,"components":1,"openEdges":11,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":256,"height":256,"mime":"image/png"},{"slot":"mr","width":256,"height":256,"mime":"image/png"}]},
  {"path":"assets_lite/npc4_P5_l1_f0.glb","bytes":984712,"sha256":"fde9a648cfbf9726df408a2bca643a4e69fbd3eacc03c2829c23b2e9fd6cb6b2","tris":6750,"components":1,"openEdges":11,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P5_l1_f1.glb","bytes":985024,"sha256":"c8354c2ee53379124072083afdb50da75150edaa1f6aa4f3a36e53d6d84702ba","tris":6750,"components":1,"openEdges":11,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P5_l2_f0.glb","bytes":1009028,"sha256":"31e50cdb86e3cb5079aeb6aab28f736bbebe752410ebf6c8b3b981ec5c746c6a","tris":6750,"components":1,"openEdges":11,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P5_l2_f1.glb","bytes":1009340,"sha256":"da77bbe899dee9dcd28cf9122de23700f3f45287e2ff748499fe71abae149319","tris":6750,"components":1,"openEdges":11,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P6_l0_f0.glb","bytes":1302372,"sha256":"7d412e7ef9e956a88dff944b3955bbb2417852d7e317a09e015c88f3c37e590b","tris":6742,"components":1,"openEdges":12,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":256,"height":256,"mime":"image/png"},{"slot":"mr","width":256,"height":256,"mime":"image/png"}]},
  {"path":"assets_lite/npc4_P6_l0_f1.glb","bytes":1302736,"sha256":"adfd54b677b9dc64eb4b1069ff744d1f508ecc50f3d2b8079e8f2d3dbe9276a3","tris":6742,"components":1,"openEdges":12,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":256,"height":256,"mime":"image/png"},{"slot":"mr","width":256,"height":256,"mime":"image/png"}]},
  {"path":"assets_lite/npc4_P6_l1_f0.glb","bytes":1191280,"sha256":"8589523acbdb444a54c8e30dd77889a070e2ada4c485a388d3fc248d265d1de4","tris":6742,"components":1,"openEdges":12,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P6_l1_f1.glb","bytes":1191644,"sha256":"49c22fc4dd32822c32fc9a1d4d63d85c6a845572ab38caa4df4d4f4bb582a4e1","tris":6742,"components":1,"openEdges":12,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P6_l2_f0.glb","bytes":1175128,"sha256":"7fe7532a576c7edabf7363556feae16cfe12e5a100e49f6cbb1fb292b7bbef2b","tris":6742,"components":1,"openEdges":12,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P6_l2_f1.glb","bytes":1175492,"sha256":"e7e086c1f2744847ec2a2ce2bd932b2a429ff4499b6d9c766f02a9bacd501ba2","tris":6742,"components":1,"openEdges":12,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P7_l0_f0.glb","bytes":1306944,"sha256":"f06712ee0ef4a149826bb34883f5ee871d8144261d0f600ba9d70fcf06ec17e2","tris":6629,"components":1,"openEdges":92,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":256,"height":256,"mime":"image/png"},{"slot":"mr","width":256,"height":256,"mime":"image/png"}]},
  {"path":"assets_lite/npc4_P7_l0_f1.glb","bytes":1307440,"sha256":"5581f7be2cdf4ae3a93dc1b9fe4bb61e6348b2564bcc0743b9f3ad45a87c6e92","tris":6629,"components":1,"openEdges":92,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":256,"height":256,"mime":"image/png"},{"slot":"mr","width":256,"height":256,"mime":"image/png"}]},
  {"path":"assets_lite/npc4_P7_l1_f0.glb","bytes":1205196,"sha256":"8d908feae28102ea1f6143093b108c99a4052fc2341e4930ced4add4673a004b","tris":6629,"components":1,"openEdges":92,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P7_l1_f1.glb","bytes":1205692,"sha256":"0bfb1c22c6e124a7e5894ee26f20e2f4d153f0d4e0d2a5106036075c84f8f19d","tris":6629,"components":1,"openEdges":92,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P7_l2_f0.glb","bytes":1203504,"sha256":"1d21e75dd60e9c72a782b474ec6964a179712abf6f7c8c4aaeca74e8c0d8931c","tris":6629,"components":1,"openEdges":92,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P7_l2_f1.glb","bytes":1204000,"sha256":"7f1cc1fe50fae3f7f3352746212de82b1b2c72ce18f17691ddd205e859b94082","tris":6629,"components":1,"openEdges":92,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P8_l0_f0.glb","bytes":1280040,"sha256":"d94a10057837039de57f09241633e3e89e757d5dda4fa38a31a44ee04bd7de30","tris":6496,"components":2,"openEdges":160,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":256,"height":256,"mime":"image/png"},{"slot":"mr","width":256,"height":256,"mime":"image/png"}]},
  {"path":"assets_lite/npc4_P8_l0_f1.glb","bytes":1280784,"sha256":"0d7d1fb03f63b218d37457088111e4224d1dbcd33d8492de2854d2ca575b5263","tris":6496,"components":2,"openEdges":160,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":256,"height":256,"mime":"image/png"},{"slot":"mr","width":256,"height":256,"mime":"image/png"}]},
  {"path":"assets_lite/npc4_P8_l1_f0.glb","bytes":1175780,"sha256":"1e4b22f54590c4d24d7f6ef8ec8aa87c89c15787f24d26c1c457b0c52c167abb","tris":6496,"components":2,"openEdges":160,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P8_l1_f1.glb","bytes":1176524,"sha256":"427850ebd3392cae1878dca15891b4dad0bca5f4675a985fe571e6a645d4b01b","tris":6496,"components":2,"openEdges":160,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P8_l2_f0.glb","bytes":1135992,"sha256":"958b418297b23a7e78a004bde173c56d083f560d9f3e7062b1e5c5786ab49925","tris":6496,"components":2,"openEdges":160,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]},
  {"path":"assets_lite/npc4_P8_l2_f1.glb","bytes":1136736,"sha256":"c6c4ad7ba9352c9e23f103abeb81f08df9d925c39c7f3c01a526bfdfa2d11449","tris":6496,"components":2,"openEdges":160,"maps":[{"slot":"base","width":512,"height":512,"mime":"image/jpeg"},{"slot":"normal","width":512,"height":512,"mime":"image/jpeg"},{"slot":"mr","width":512,"height":512,"mime":"image/jpeg"}]}
];

const root=new URL('../',import.meta.url);
const git=(...args)=>execFileSync('git',args,{cwd:root,maxBuffer:32*1024*1024,timeout:30000,env:{...process.env,GIT_NO_LAZY_FETCH:'1'}});
const pin=readFileSync(new URL('../js/assets.js',import.meta.url),'utf8').match(/export const ASSETS_SHA = '([0-9a-f]{40})'/)?.[1];
assert.match(pin??'',/^[0-9a-f]{40}$/,'client must declare one immutable asset pin');
process.env.GIT_NO_LAZY_FETCH='1';
const storageSpecs=[...new Set([OLD,PARENT,NEW,pin])].flatMap(s=>[s+'^{commit}',s+'^{tree}']).concat(FILES.flatMap(f=>[pin+':'+f.path,pin+':'+f.path.replace('assets_lite/','assets/')]));
const storage=envSkip('NPCQBPIN_STORAGE',{missing:storageSpecs.filter(s=>!gitHas(s)),owner:'NPCQBpin',hint:'sync published assets-storage objects to this host; never fetch in this test'});
const blob=(at,p)=>git('cat-file','blob',at+':'+p);
const hash=b=>createHash('sha256').update(b).digest('hex');
const tris=g=>(g.json.meshes??[]).reduce((sum,m)=>sum+m.primitives.reduce((n,p)=>n+(g.json.accessors[p.indices??p.attributes.POSITION].count/3),0),0);
async function geometry(g){
  const positions=[],indices=[];
  for(const m of g.json.meshes??[])for(const p of m.primitives){
    assert.equal(p.mode??4,4);
    const a=await accessorData(g,p.attributes.POSITION),offset=positions.length/3;
    const ix=p.indices==null?Uint32Array.from({length:a.length/3},(_,i)=>i):await accessorData(g,p.indices);
    positions.push(...a);indices.push(...Array.from(ix,i=>i+offset));
  }
  const t=topology(positions,indices),parents=Uint32Array.from({length:t.triangles},(_,i)=>i),first=new Map();
  const find=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  for(let c=0;c<indices.length;c++){
    const vertex=t.weld[indices[c]],face=Math.floor(c/3);
    if(first.has(vertex)){const a=find(face),b=find(first.get(vertex));parents[Math.max(a,b)]=Math.min(a,b);}else first.set(vertex,face);
  }
  return {tris:t.triangles,openEdges:t.openEdges,components:new Set(Array.from(parents,(_,i)=>find(i))).size};
}
function dimensions(b,mime){
  if(mime==='image/png'){
    assert.equal(b.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    return [b.readUInt32BE(16),b.readUInt32BE(20)];
  }
  assert.equal(mime,'image/jpeg');assert.equal(b.readUInt16BE(0),0xffd8);
  for(let i=2;i<b.length;){
    assert.equal(b[i++],0xff);while(b[i]===0xff)i++;const marker=b[i++];
    if(marker===0xd9||marker===0xda)break;
    if(marker===0x01||marker>=0xd0&&marker<=0xd8)continue;
    const n=b.readUInt16BE(i);assert.ok(n>=2&&i+n<=b.length);
    if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker))return [b.readUInt16BE(i+5),b.readUInt16BE(i+3)];
    i+=n;
  }
  assert.fail('JPEG missing SOF dimensions');
}
test('NPCQBpin pinned lite NPC4 keeps the full mesh',{skip:storage},()=>{
  assert.equal(FILES.length,48);
  for(const f of FILES){
    const lite=readGlb(blob(pin,f.path)),full=readGlb(blob(pin,f.path.replace('assets_lite/','assets/')));
    assert.equal(tris(lite),tris(full),'NPCQBpin '+f.path.split('/').pop()+' lite='+tris(lite)+' full='+tris(full));
  }
});
test('NPCQBpin published 48 lite blobs retain exact bytes and sha256',{skip:storage},()=>{
  assert.equal(new Set(FILES.map(f=>f.path)).size,48);
  for(const f of FILES){const b=blob(pin,f.path);assert.equal(b.length,f.bytes,f.path);assert.equal(hash(b),f.sha256,f.path);}
});
test('NPCQBpin publication ancestry changes only NPCQB and unused GBDC KTX2',{skip:storage},()=>{
  git('merge-base','--is-ancestor',NEW,pin);assert.equal(git('rev-parse',NEW+'^').toString().trim(),PARENT);
  assert.equal(git('rev-parse',PARENT+'^').toString().trim(),OLD);
  const diff=(a,b)=>git('diff','--name-status',a,b).toString().trim().split('\n').sort();
  assert.deepEqual(diff(PARENT,NEW),FILES.map(f=>'M\t'+f.path).sort());
  const all=diff(OLD,NEW),ktx=all.filter(l=>/^A\tassets(?:_lite)?\/gfx\/tex\/xd3d\/[\w.-]+\.ktx2$/.test(l));
  assert.equal(ktx.length,12);assert.deepEqual(all,[...FILES.map(f=>'M\t'+f.path),...ktx].sort());
});
test('NPCQBpin meshopt, per-slot map dimensions and topology match published literals',{skip:storage},async()=>{
  for(const f of FILES){
    const g=readGlb(blob(pin,f.path));assert.ok(g.json.extensionsRequired?.includes('EXT_meshopt_compression'),f.path);
    assert.ok(g.json.extensionsUsed?.includes('EXT_meshopt_compression'),f.path);
    assert.deepEqual(await geometry(g),{tris:f.tris,components:f.components,openEdges:f.openEdges},f.path);
    const material=g.json.materials[0],refs={base:material.pbrMetallicRoughness.baseColorTexture,normal:material.normalTexture,mr:material.pbrMetallicRoughness.metallicRoughnessTexture};
    for(const m of f.maps){const index=g.json.textures[refs[m.slot].index].source;assert.equal(g.json.images[index].mimeType,m.mime,f.path+' '+m.slot);assert.deepEqual(dimensions(imageBytes(g,index),m.mime),[m.width,m.height],f.path+' '+m.slot);}
  }
});
