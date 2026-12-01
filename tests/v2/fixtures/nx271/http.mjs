import fs from 'node:fs';
import {buildSoCatalog} from '../../../../js/shared/v2/so16/catalog.js';
import {soProgress} from '../../../../js/shared/v2/so.js';
import {soRewards} from '../../../../js/shared/v2/so16/rewards.js';

const root=new URL('../../../../',import.meta.url);
const read=path=>JSON.parse(fs.readFileSync(new URL(path,root),'utf8'));
const get=name=>read('content/v2/so16/'+name+'.json');
export const catalog=buildSoCatalog({
 index:read('content/v2/so_index.json'),rows16:get('rows'),overlay:get('overlay'),
 missions:get('missions_src'),kites:get('kites_extra'),
 art:{...get('art'),layout:get('layout'),frames:get('frames'),rewards:get('rewards')},
});
export const photoId='10000000-0000-4000-8000-000000000001';
const requestId='10000000-0000-4000-8000-000000000002';
const now=1_790_000_000_000;

export function state(){
 const entries={},evidence={fishMaxG:{},missions:{}},progress=soProgress({entries},catalog);
 return {entries,progress,rewards:soRewards(progress,{entries,evidence},catalog),toldStories:[],evidence};
}
function shot(){
 const place=catalog.places[catalog.rows.find(row=>row.kind==='mission').id];
 return {capturedAtMs:now,width:640,height:360,position:{x:place.x,y:place.y,z:place.z},
  camera:{x:place.x,y:place.y,z:place.z,qx:0,qy:0,qz:0,qw:1,fov:60},landmarkId:null,tags:[]};
}
// Minimal structural JPEG, as required by the real request validator.
function jpeg(width=512,height=288){
 return Buffer.from([255,216,255,192,0,11,8,height>>8,height&255,width>>8,width&255,1,1,17,0,
  255,218,0,8,1,1,0,0,63,0,1,255,217]).toString('base64');
}
export function upload(){return {requestId,photoId,shot:shot(),image:jpeg(),tile:jpeg(160,160)};}
export function cases(){
 const data=state(),body={action:'import',requestId,ids:['so.cong_trinh.ct01']};
 const mission={action:'mission',requestId,missionId:catalog.rows.find(row=>row.kind==='mission').id,photoId,shot:shot()};
 const photo={id:photoId,capturedAtMs:now,hour:10,weather:{state:'clear',precipitation:0},landmarkId:null,missionId:null,frameId:'polaroid'};
 const post=upload(),del={requestId};
 return [
  {name:'state',invoke:api=>api.state(),method:'GET',path:'/v1/so',kind:'state',data},
  {name:'command',invoke:api=>api.command(body),method:'POST',path:'/v1/so',body,action:'import',kind:'state',data},
  {name:'mission',invoke:api=>api.command(mission),method:'POST',path:'/v1/so',body:mission,action:'mission',kind:'mission',
   data:{state:data,verdict:{pass:true,checks:{inFrame:true,size:true,level:true,hour:true,weather:true,distance:true},reasons:[]}}},
  {name:'albumList',invoke:api=>api.albumList(),method:'GET',path:'/v1/so/album',kind:'albumList',data:{photos:[photo],capacity:catalog.pages.layout.rules.api.albumCapacity}},
  {name:'albumPost',invoke:api=>api.albumPost(post),method:'POST',path:'/v1/so/album',body:post,action:'albumPost',kind:'albumPost',data:{photo}},
  {name:'albumDelete',invoke:api=>api.albumDelete(photoId,del),method:'DELETE',path:'/v1/so/album/'+photoId,body:del,action:'albumDelete',kind:'albumDelete',data:{deleted:photoId}},
  {name:'albumImage',invoke:api=>api.albumImage(photoId),method:'GET',path:'/v1/so/album/'+photoId+'?size=image',binary:true,data:new Uint8Array([1,2,3])},
  {name:'albumTile',invoke:api=>api.albumImage(photoId,'tile'),method:'GET',path:'/v1/so/album/'+photoId+'?size=tile',binary:true,data:new Uint8Array([4,5])},
 ];
}
export function deferred(){
 let resolve,reject;
 const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});
 return {promise,resolve,reject};
}
