import { ROAD_CLASSES,CLASS_IDS } from './classes.js';
export const sidewalkClass=layer=>ROAD_CLASSES[layer];
export function roadClassGLSL() {
 const ids=ROAD_CLASSES.map(id=>id?CLASS_IDS.indexOf(id):-1);
 return `int xb6RoadClass(int layer,float age){if(layer==0)return age>=0.42?${CLASS_IDS.indexOf('ground.asphalt_old')}:${ids[0]};\n${ids.slice(1).map((v,i)=>`if(layer==${i+1})return ${v};`).join('\n')}\nreturn -1;}`;
}
