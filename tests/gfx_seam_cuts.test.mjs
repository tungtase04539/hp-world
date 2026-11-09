import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import { minimumErrorCut, quiltSeams, rigidDrainSeams, ghostingMetrics, drainStraightness, bandAppearanceMetrics, featherSourceCrops, prefilterLumaBand, featherSeams, appearanceMetrics } from '../tools/gfx/make_seamless.mjs';
function image(w,h,pixel){const data=new Uint8Array(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++)data.set(pixel(x,y),(y*w+x)*4);return {w,h,data,hasAlpha:false};}
const mod=(x,n)=>(x%n+n)%n;
function herringbone(w=160,h=160){return image(w,h,(x,y)=>{
 const u=(x+y)/Math.SQRT2+4.3,v=(x-y)/Math.SQRT2+7.1,s=12,i=Math.floor(u/s),j=Math.floor(v/s),k=mod(i+j,4),horizontal=k<2;
 const bx=i-(k===1?1:0),by=j-(k===3?1:0),a=u-bx*s,b=v-by*s;
 const mortar=Math.min(a,b,(horizontal?2:1)*s-a,(horizontal?1:2)*s-b)<1.3;
 const c=mod(bx*23+by*37,45);return mortar?[43,40,35,255]:[140+c,74+c,48+c,255];
 });}
test('minimum-error cut is globally minimal, deterministic and follows a diagonal mortar path',()=>{
 const cost=new Float64Array(7*7).fill(100);for(let y=0;y<7;y++)cost[y*7+y]=1;
 assert.deepEqual([...minimumErrorCut(cost,7,7).cut],[0,1,2,3,4,5,6]);assert.equal(minimumErrorCut(cost,7,7).total,7);
 assert.deepEqual([...minimumErrorCut(new Float64Array(9),3,3).cut],[0,0,0]);
 assert.throws(()=>minimumErrorCut([0,NaN],2,1));
});
test('herringbone cross-fade fails the energy gate; quilting preserves single source pixels and passes',()=>{
 const a=herringbone(),old=featherSeams(a,{band:32}),q=quiltSeams(a,{band:32,searchStep:8});
 assert.equal(ghostingMetrics(old,32).pass,false);assert.equal(ghostingMetrics(q.image,32).pass,true);
 assert.deepEqual(quiltSeams(a,{band:32,searchStep:8}).image.data,q.image.data);
 for(let p=0;p<a.w*a.h;p++)assert.deepEqual(q.image.data.subarray(p*4,p*4+4),a.data.subarray(q.sourceIndices[p]*4,q.sourceIndices[p]*4+4));
 assert.equal(appearanceMetrics(a,q.image,32).mean,0);
 assert.equal(bandAppearanceMetrics(a,q.image,32,q.sourceIndices).mean,0);
 assert.ok(bandAppearanceMetrics(a,old,32).mean>0);
 const nearest=bandAppearanceMetrics(a,old,32,featherSourceCrops(a,32));
 assert.ok(nearest.mean>0);assert.ok(nearest.mean<=bandAppearanceMetrics(a,old,32).mean);
 for(const cut of q.cuts){assert.equal(cut.feather,0);for(const path of [cut.left,cut.right])for(let y=1;y<path.length;y++)assert.ok(Math.abs(path[y]-path[y-1])<=1);}
});
function drain(){return image(256,256,(x,y)=>{
 if(x===166||x===186)return [25,25,25,255];
 if(x>166&&x<186){const g=y%24<9&&x>169&&x<183?35:95;return [g,g,g,255];}
 const g=145+(x*7+y*11)%13;return [g,g,g,255];
});}
test('rigid drain keeps one integer source translation and stays straight across the full half-offset height',()=>{
 const a=drain(),q=rigidDrainSeams(a,{band:32,sourceX:160,stripWidth:32,offsetX:-12,concreteOffset:-48});
 const metric=drainStraightness(q.image,{center:36,width:20,search:12,radius:12});assert.equal(metric.pass,true,JSON.stringify(metric));
 for(let y=1;y<a.h;y++)for(let x=0;x<32;x++)assert.deepEqual(q.image.data.subarray((y*256+148+x)*4,(y*256+149+x)*4),a.data.subarray((y*256+160+x)*4,(y*256+161+x)*4));
 assert.deepEqual(rigidDrainSeams(a,{band:32,sourceX:160,stripWidth:32,offsetX:-12,concreteOffset:-48}).image.data,q.image.data);
 // Old broad cross-fade of two misaligned end phases cannot keep a centreline.
 const split=image(256,256,(x,y)=>{const sx=mod(x+(y<128?-12:12),256);return a.data.subarray((y*256+sx)*4,(y*256+sx+1)*4);});
 const old=featherSeams(split,{band:32});
 assert.equal(drainStraightness(old,{center:48,width:20,search:20,radius:12}).pass,false);
 assert.equal(drainStraightness(image(256,256,()=>[100,100,100,255]),{center:48,width:20,search:20,radius:12}).pass,false);
});
test('drain CLI requires its straightness gate and refuses source warping or filtering',()=>{
 const run=options=>spawnSync(process.execPath,[new URL('../tools/gfx/make_seamless.mjs',import.meta.url).pathname,'--in','missing-source.png','--out','unused-result.png','--method','drain',...options],{encoding:'utf8'});
 const missing=run([]);assert.notEqual(missing.status,0);assert.match(missing.stderr,/requires --drain-center and --drain-width/);
 for(const option of ['--pattern','--channel','--prefilter-sigma','--prefilter-mix','--prefilter-cutoff']){
  const warped=run(['--drain-center','1379.5','--drain-width','76',option]);assert.notEqual(warped.status,0);assert.match(warped.stderr,/unwarped, unfiltered source strip/);
 }
});
test('band-limited luminance filter leaves constants and broad shading while reducing high frequency detail',()=>{
 const c=image(128,128,()=>[100,110,120,255]);assert.deepEqual(prefilterLumaBand(c).data,c.data);
 const a=image(128,128,(x,y)=>{const v=Math.round(120+30*Math.sin(x*Math.PI*2/128)+(x%2?12:-12));return [v,v,v,255];});
 const b=prefilterLumaBand(a,{sigma:.8,cutoff:8,mix:.55});
 for(let x=0;x<128;x+=8){let before=0,after=0;for(let j=0;j<8;j++){before+=a.data[(x+j)*4];after+=b.data[(x+j)*4];}assert.ok(Math.abs(before-after)/8<2);}
 assert.throws(()=>prefilterLumaBand(a,{sigma:2,cutoff:1}));
 assert.throws(()=>ghostingMetrics(a,64));assert.throws(()=>bandAppearanceMetrics(a,b,64));
});
