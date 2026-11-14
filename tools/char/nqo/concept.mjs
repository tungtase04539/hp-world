import fs from 'node:fs/promises';
import path from 'node:path';
import { rgbToLab, deltaE2000, getSharp } from '../../npc4_lite_rebuild.mjs';
import { regionMedian } from './texture.mjs';
import { sha256 } from './bundle.mjs';
// Fixed, interior garment patches on the approved front crops, in [0,1] image
// coordinates. These are chosen before measuring outputs, avoiding skin,
// background, buttons, edges and the owner-removed P1 chest rectangle.
export const CONCEPT_PATCHES={
  P1:{shirt:[[.44,.28,.48,.39]],trousers:[[.43,.48,.47,.78],[.54,.48,.57,.78]]},
  P2:{blouse:[[.44,.29,.48,.42]],navy:[[.45,.22,.478,.26],[.381,.313,.411,.333]],trousers:[[.438,.52,.471,.80],[.531,.52,.566,.80]]},
  P3:{gown:[[.43,.54,.48,.69],[.53,.54,.57,.69]],stole:[[.448,.32,.472,.44],[.543,.32,.566,.44]],trousers:[[.43,.74,.47,.83],[.54,.74,.57,.83]]},
  P4:{gown:[[.43,.54,.48,.69],[.53,.54,.57,.69]],stole:[[.448,.32,.472,.44],[.543,.32,.566,.44]],trousers:[[.43,.74,.47,.83],[.54,.74,.57,.83]]},
  P5:{suit:[[.411,.30,.448,.43],[.55,.30,.585,.43]],tie:[[.499,.26,.510,.32]],shirt:[[.475,.223,.486,.249]]},
  P6:{aodai:[[.447,.31,.48,.65],[.52,.31,.553,.65]],trousers:[[.42,.76,.47,.86],[.53,.76,.58,.86]]},
};
export async function approvedConcept(crops,entry,regions){
  const name=entry.tag+'/1_front.png',bytes=await fs.readFile(path.join(crops,name)),decoded=await getSharp()(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true}),{width,height}=decoded.info,result={};
  for(const r of regions){
    const rects=CONCEPT_PATCHES[entry.id]?.[r.name];if(!rects)throw Error('NQOCFU missing approved concept patch '+entry.id+'/'+r.name);
    const mask=new Uint8Array(width*height);let count=0;
    for(const[x0,y0,x1,y1]of rects)for(let y=Math.floor(y0*height);y<Math.ceil(y1*height);y++)for(let x=Math.floor(x0*width);x<Math.ceil(x1*width);x++){
      const i=y*width+x,lab=rgbToLab(...decoded.data.subarray(i*4,i*4+3));
      if(!mask[i]&&Math.hypot(...lab.map((v,k)=>v-r.lab[k]))<=20){mask[i]=1;count++;}
    }
    if(count<200)throw Error('NQOCFU insufficient concept patch '+entry.id+'/'+r.name+': '+count);
    const rgb=regionMedian(decoded.data,mask);result[r.name]={source:'approved routeM/crops/'+name,sha256:sha256(bytes),sampleRects:rects,sourceSize:[width,height],count,rgb,lab:rgbToLab(...rgb),selection:'fixed cloth interior patches; dE76 <=20 from original region token',authority:'NQOCFU O-C approved concept; dE76 <=6'};
  }return result;
}
export function conceptColourGate(rgb,reference){
  if(!rgb||!reference?.rgb||!reference?.lab)throw Error('NQOCFU missing approved colour reference');
  const lab=rgbToLab(...rgb),deltaE76=Math.hypot(...lab.map((v,k)=>v-reference.lab[k])),dE2000=deltaE2000(lab,reference.lab);
  return{deltaE76,deltaE2000:dE2000,pass:deltaE76<=6};
}
