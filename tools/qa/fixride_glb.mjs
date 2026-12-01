import fs from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {configureN1Assets} from '../../js/n1_assets.js';


export function installAssetFixture(){GLTFLoader.prototype.loadAsync=async function(url){
 const data=fs.readFileSync(fs.existsSync(url) ? url : 'C:/Users/Admin/hp-world-work/rel/dist-solo/'+url);const len=data.readUInt32LE(12),j=JSON.parse(data.subarray(20,20+len));delete j.images;delete j.textures;for(const m of j.materials||[]){delete m.normalTexture;delete m.occlusionTexture;delete m.emissiveTexture;if(m.pbrMetallicRoughness){delete m.pbrMetallicRoughness.baseColorTexture;delete m.pbrMetallicRoughness.metallicRoughnessTexture;}}
 const b=Buffer.from(JSON.stringify(j).padEnd(Math.ceil(JSON.stringify(j).length/4)*4,' ')),bin=data.subarray(20+len);const out=Buffer.alloc(20+b.length+bin.length);out.writeUInt32LE(0x46546c67);out.writeUInt32LE(2,4);out.writeUInt32LE(out.length,8);out.writeUInt32LE(b.length,12);out.writeUInt32LE(0x4e4f534a,16);b.copy(out,20);bin.copy(out,20+b.length);return this.parseAsync(out.buffer.slice(out.byteOffset,out.byteOffset+out.byteLength),'');
};
}
configureN1Assets({male:'assets/N1_Nam.glb',female:'assets/N1_Nu.glb'},s=>s,s=>s.replace('assets/','assets_lite/'));
