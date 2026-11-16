// Evidence-only measurements; RGB values are never imported by game modules.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {readBmp} from './bitmap.mjs';
import {lab,deltaE} from './colour.mjs';
const E=path.resolve(process.argv[2]);
const sample=(im,[x,y],radius=3)=>[0,1,2].map(k=>{const a=[];for(let v=y-radius;v<=y+radius;v++)for(let u=x-radius;u<=x+radius;u++)a.push(im.get(u,v)[k]);return a.sort((a,b)=>a-b)[a.length>>1];});
for(const stage of ['before','after'])for(const shot of ['N081_T3','night_T3'])execFileSync('sips',['-s','format','bmp',path.join(E,'evidence',stage,shot+'.png'),'--out',path.join(E,'evidence',stage,shot+'.bmp')],{timeout:30000,stdio:'ignore'});
const photo=readBmp(path.join(E,'evidence/N081.bmp')),before=readBmp(path.join(E,'evidence/before/N081_T3.bmp')),after=readBmp(path.join(E,'evidence/after/N081_T3.bmp'));
const points=[['body_lit',[454,548],[443,555],3],['stand_lit',[742,1090],[749,1080],3],['head_centre',[666,700],[680,670],5],['head_outer',[743,747],[761,723],4],['white_ring',[665,544],[683,507],0],['rim',[650,509],[670,470],1],['S9_tread',[166,1182],[160,1129],3],['S9_riser',[166,1208],[160,1180],3],['S9_granite',[288,1095],[294,1101],3]];
const rows=points.map(([region,p,q,r])=>{const target=sample(photo,p,r),a=sample(before,q,r),b=sample(after,q,r);return {region,lightClass:'daytime indirect daylight; front of north-facing bay',photoPoint:p,renderPoint:q,radius:r,photoRGB:target,beforeRGB:a,afterRGB:b,beforeDeltaE2000:deltaE(lab(target),lab(a)),afterDeltaE2000:deltaE(lab(target),lab(b)),pass:deltaE(lab(target),lab(b))<=8};});
const cap=JSON.parse(fs.readFileSync(path.join(E,'qa/capture-after.json'))),nightBefore=readBmp(path.join(E,'evidence/before/night_T3.bmp')),nightAfter=readBmp(path.join(E,'evidence/after/night_T3.bmp'));
// Peak over a fixed 5x5 area keeps thin antialiased rings registered identically.
const peak=(im,p)=>{let best=[0,0,0],level=-1;for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++){const v=im.get(p[0]+x,p[1]+y),l=v[0]+v[1]+v[2];if(l>level){level=l;best=v;}}return best;};
const luminance=rgb=>{const [r,g,b]=rgb.map(v=>v/255<=.04045?v/255/12.92:((v/255+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b;};
const night=Object.entries(cap.nightPoints).map(([region,p])=>{const a=region==='head_centre'?sample(nightBefore,p,2):peak(nightBefore,p),b=region==='head_centre'?sample(nightAfter,p,2):peak(nightAfter,p);return {region,point:p,beforeRGB:a,afterRGB:b,changeDeltaE2000:deltaE(lab(a),lab(b)),beforeLuminance:luminance(a),afterLuminance:luminance(b),photoDeltaE2000:null};});
const directSun={photoReference:null,reason:'Reference drum is inside the north-facing bay, without direct sun. Do not compare its shaded barrel to a renderer sun-facing top patch.',renderPoint:[575,440],beforeRGB:sample(before,[575,440],3),afterRGB:sample(after,[575,440],3)};
const pairs=[['body','#35291f','#fff5e5'],['button','#fff9ed','#853431'],['feedback','#843e2f','#fff5e5'],['touch','#fff9ed','#27624f']];
const hex=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
const contrast=pairs.map(([region,fg,bg])=>{const a=luminance(hex(fg)),b=luminance(hex(bg));return {region,foreground:fg,background:bg,ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};});
const data={method:'Unmodified Metal render readbacks and reference-only photos; median sRGB, Lab D65, CIEDE2000. Same cameras before/after. Original six sampling points retained. Lit here means indirect daylight, not direct sun; direct-sun data is kept separately.',limit:8,pass:rows.every(r=>r.pass),rows,directSun,night,nightReference:'No owner night photograph was supplied. Night ΔE is the before-to-after change, not an absolute photo match.',nightEmissionLinearFactor:((196/255+.055)/1.055)**2.4,contrast};
fs.writeFileSync(path.join(E,'owner/do_mau.json'),JSON.stringify(data,null,2)+'\n');console.log(JSON.stringify(data,null,2));
