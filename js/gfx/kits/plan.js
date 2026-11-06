// Worker-safe decoder for the generated little-endian core plan. RB vertices stay in rbData().
import {stableId,variantSeed,centroid,areaOf} from './signature.js';
import {STYLE,ROOF,INFO,infoUse,infoRoad} from '../../buildings_data.js';
const reverse=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[v,k]));
const styles=reverse(STYLE),roofs=reverse(ROOF),roles=['side','front','back','party'];
function bytes(s){const raw=atob(s),out=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);return out;}
export function loadPlanTable(module){
 const m=module.default||module;if(m.schema!=='hp.gfx.kitplan/1')throw Error('Unsupported kit plan');
 const data=bytes(m.data),view=new DataView(data.buffer),n=m.count,stride=12;
 if(data.length!==n*stride)throw Error('Truncated kit plan rows');
 const packedRoles=bytes(m.roles),partyBytes=bytes(m.party),party=new DataView(partyBytes.buffer),partyValues=new Float32Array(partyBytes.length/4);
 for(let i=0;i<partyValues.length;i++)partyValues[i]=party.getFloat32(i*4,true);
 const partyOffsets=new Uint32Array(m.vertices+1);let cursor=0;
 for(let i=0;i<m.vertices;i++){partyOffsets[i]=cursor;if(((packedRoles[i>>2]>>((i&3)*2))&3)===3)cursor++;}partyOffsets[m.vertices]=cursor;
 if(cursor!==partyValues.length)throw Error('Truncated kit party edges');
 const table={...m,data,view,partyValues,partyOffsets,kitAt(b){return m.kits[view.getUint8(b*stride)]||null;},retryAt(b){const k=view.getUint16(b*stride+2,true);return k===65535?'x':k===65534?null:k;},roleAt(v){return roles[(packedRoles[v>>2]>>((v&3)*2))&3];}};
 return table;
}
export function recordFromPlan(table,D,b){
 if(!Number.isInteger(b)||b<0||b>=table.count||table.count!==D.nB)throw Error('Plan/RB building index mismatch');
 const v=table.view,o=b*12,start=D.vStart[b],end=D.vStart[b+1],P=Array.from({length:end-start},(_,j)=>[D.x[start+j],D.z[start+j]]),[cx,cz]=centroid(P),frontEdge=v.getUint8(o+1),A=P[frontEdge],B=P[(frontEdge+1)%P.length],id=stableId('rb',D.seed[b],P),partyEaves={};
 for(let j=start;j<end;j++)if(table.roleAt(j)==='party')partyEaves[j-start]=table.partyValues[table.partyOffsets[j]];
 const ctx=table.contexts[v.getUint16(o+4,true)],type=table.types[v.getUint16(o+6,true)];
 return {src:'rb',ring:'core',id,index:b,fadeIndex:b+1,seed16:D.seed[b],footprint:P,edgeRoles:Array.from({length:end-start},(_,i)=>table.roleAt(start+i)),edgeCover:Array.from(D.edgeCover.slice(start,end)),floors:D.floors[b],height:3.9+Math.max(0,D.floors[b]-1)*3.3,cx,cz,area:areaOf(P),frontEdge,front:[(A[0]+B[0])/2,(A[1]+B[1])/2],frontage:Math.hypot(B[0]-A[0],B[1]-A[1]),rb:{styleName:styles[D.style[b]],roofName:roofs[D.roof[b]&15],useName:['home','shop','office','gate'][infoUse(D.info[b])],roadClass:infoRoad(D.info[b]),corner:!!(D.info[b]&INFO.CORNER)},type,ctx,variantSeed:variantSeed(id),kit:table.kitAt(b),k:table.retryAt(b),streetWidth:v.getUint16(o+8,true)/100,roadSidewalkWidth:v.getUint16(o+10,true)/100,sidewalkWidth:table.layoutSidewalkWidth,partyEaves,groundHeight:0};
}
