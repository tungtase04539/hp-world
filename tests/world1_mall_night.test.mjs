import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import * as materials from '../js/cityx_materials.js';
import {patchCityxDetail} from '../js/cityx_handoff.js';
import {facadeDetails} from '../tools/cityx_detail.mjs';
import {MOD,buildFacadeAtlas} from '../js/facade_atlas.js';
buildFacadeAtlas(64,{layoutOnly:true});

const shader=()=>({vertexShader:THREE.ShaderLib.lambert.vertexShader,fragmentShader:THREE.ShaderLib.lambert.fragmentShader,uniforms:{}});
const predicates=()=>{
  const c=materials.MALL_NIGHT_CLASSIFY;assert.ok(c,'export the shared geometry classification contract');
  return {door:(kind,color)=>kind%8===c.detailKind&&color.every((v,i)=>Math.abs(v-c.doorColor[i])<=c.doorTolerance),
    soffit:(kind,normal,color)=>kind%8===c.detailKind&&normal[1]<c.soffitNormalY&&color.every((v,i)=>Math.abs(v-c.soffitColor[i])<=c.doorTolerance)};
};

test('mall night panes vary by bay, floor and building, with isolated door/soffit glow',()=>{
  const m=materials.createCityxMaterials(new THREE.MeshLambertMaterial());
  try{
    const s=shader();m.mall.onBeforeCompile(s);
    assert.equal(m.mall.customProgramCacheKey(),'cityx-retail-v4');
    assert.match(s.vertexShader,/vMallSeed\s*=\s*aFac.x/);
    assert.match(s.fragmentShader,/mallPaneHash\(vec3\(bay,\s*floorLevel,\s*vMallSeed\)\)/);
    assert.match(s.fragmentShader,/p=floor\(p\+\.5\)/,'interpolation noise must not change a pane hash');
    assert.match(s.fragmentShader,/mallDoor/);assert.match(s.fragmentShader,/mallSoffit/);
    assert.match(s.fragmentShader,/:vec3\(0\.\)/,'other detail kinds must remain unlit');
    assert.match(s.fragmentShader,/mallNight/);assert.match(s.fragmentShader,/emissive/);
    patchCityxDetail(m.mall,{uniform:{value:new THREE.DataTexture(new Uint8Array(4),1,1)}},{x:0,z:0});
    const patched=shader();m.mall.onBeforeCompile(patched);
    assert.match(patched.vertexShader,/vCityxXZ=/);assert.match(patched.vertexShader,/#include <begin_vertex>/);
    assert.match(patched.vertexShader,/#include <project_vertex>/);
  }finally{m.dispose();}
});

test('style-7 classification selects exactly the entrance glass and downward canopy quad',()=>{
  const {door,soffit}=predicates(),g={position:[],normal:[],uv:[],color:[],aFac:[],index:[]};
  const vertex=(g,p,n,uv,color,fac)=>{g.position.push(...p);g.normal.push(...n);g.uv.push(...uv);g.color.push(...color);g.aFac.push(...fac);};
  const linear=hex=>new THREE.Color(hex).toArray().map(x=>Math.round(x*255));
  facadeDetails(g,[[[0,0],[50,0],[50,25],[0,25]],18,7,0xffffff,0x999999,73],{edge:0,distance:0},vertex,linear,MOD);
  const select=predicate=>{
    const faces=[];for(let v=0;v<g.position.length/3;v+=4){
      const c=g.color.slice(v*3,v*3+3).map(x=>x/255),n=g.normal.slice(v*3,v*3+3);
      if(predicate(g.aFac[v*4+1],c,n))faces.push(Array.from({length:4},(_,i)=>g.position.slice((v+i)*3,(v+i+1)*3)));
    }return faces;
  };
  assert.deepEqual(select((k,c)=>door(k,c)),[[[18.5,2.24,.06],[31.5,2.24,.06],[31.5,5.45,.06],[18.5,5.45,.06]]]);
  assert.deepEqual(select((k,c,n)=>soffit(k,n,c)),[[[9,6,0],[41,6,0],[41,6,8],[9,6,8]]]);
  assert.equal(door(0,linear(0x20363c).map(x=>x/255)),false);
  assert.equal(soffit(4,[0,-1,0],[0,0,0]),false);
});

test('J9F sign fronts and awnings in shipped cells miss both mall selectors',()=>{
  const {door,soffit}=predicates(),root=new URL('../content/cityx/',import.meta.url);
  const manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',root)));let awnings=0,signs=0;
  for(const tile of manifest.tiles){
    const data=JSON.parse(gunzipSync(fs.readFileSync(new URL(tile.file,root))));
    for(const g of Object.values(data.meshes)){
      if(!g.aFac||!g.color)continue;
      const fac=Buffer.from(g.aFac.data,'base64'),rgb=Buffer.from(g.color.data,'base64'),n=Buffer.from(g.normal.data,'base64');
      for(let i=0;i<fac.length/4;i++){
        const kind=fac[i*4+1],mod=fac[i*4+2];if(kind%8!==5)continue;
        const awning=mod===MOD.D_AWN3,sign=mod>=MOD.SIGN0&&mod<=MOD.SIGN0+7;
        if(!awning&&!sign)continue;
        if(awning)awnings++;if(sign)signs++;
        assert.equal(door(kind,[rgb[i*3],rgb[i*3+1],rgb[i*3+2]].map(v=>v/255)),false,tile.key+' door false positive');
        assert.equal(soffit(kind,[n.readInt8(i*3)/127,n.readInt8(i*3+1)/127,n.readInt8(i*3+2)/127],[rgb[i*3],rgb[i*3+1],rgb[i*3+2]].map(v=>v/255)),false,tile.key+' soffit false positive');
      }
    }
  }
  assert.ok(awnings>0&&signs>0,`check actual J9F content: ${awnings} awning and ${signs} sign vertices`);
});
