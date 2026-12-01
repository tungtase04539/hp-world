// Decode every final frame. Track red rectangular sign candidates across contiguous
// frames; each track's best readable crop goes to a human review contact sheet.
import fs from 'node:fs';
import path from 'node:path';
import {spawn,execFileSync} from 'node:child_process';
import {inputs,destination} from './session_b.mjs';
import {makeCut,retakeKeys} from './edition_b.mjs';
import {onlyLampCut} from './only_lamp_cut.mjs';
import {timelineShots} from './light_cut.mjs';
import {ffmpeg,sharedRoot} from './session.mjs';
import {edit} from './post_cut.mjs';
const repairedPost=process.argv.includes('--post-repair');
const restored=process.argv.includes('--restored-post');
const ownerCut=restored||process.argv.includes('--owner-cut');
const post=ownerCut||repairedPost||process.argv.includes('--post');
const preview=process.argv.includes('--preview');
const retake=process.argv.includes('--retake');
const story=process.argv.includes('--only-lamp');
const repair=process.argv.includes('--repair'),light=repair||process.argv.includes('--light');
if(retake&&preview)throw Error('HENEP2F is picture-only');
const movieDir=post?path.join(sharedRoot,'jobs-out',restored?'HENEP3H':ownerCut?'HENEP3G':repairedPost?'HENEP3F':'HENEP3'):light?path.join(path.dirname(destination),repair?'HENEP2D':'HENEP2C'):story?path.join(path.dirname(destination),'HENEP2B'):retake?path.join(path.dirname(destination),'HENEP2F'):destination;
const episode=post?'hen_tap3':'hen_tap2';
const movie=path.join(movieDir,episode+(preview?'_preview_with_audio.mp4':'_picture_1080x1920.mp4'));
const beats=post?edit(JSON.parse(fs.readFileSync(path.join(sharedRoot,'promo/hen/ep3/timeline.json')))).beats.filter(b=>b.end>b.start):(light?timelineShots:story?onlyLampCut:makeCut)(JSON.parse(fs.readFileSync(path.join(inputs,light?'v4':'','timeline.json'))));
const w=360,h=640,ratio=3,nativeWidth=w*ratio,nativeHeight=h*ratio;
const size=w*h,mask=new Uint8Array(size),visited=new Uint8Array(size),queue=new Int32Array(size);
function boxes(rgb){
  // Test each original pixel before pooling. Small yellow letters and dark
  // edges on a red panel can disappear if RGB values are averaged first.
  mask.fill(0);
  for(let y=0,j=0;y<nativeHeight;y++){
    const row=Math.floor(y/ratio)*w;
    for(let x=0;x<w;x++){
      let red=0;
      for(let dx=0;dx<ratio;dx++,j+=3){
        const r=rgb[j],g=rgb[j+1],b=rgb[j+2];
        if(r>36&&r>g*1.48+6&&r>b*1.4+6)red++;
      }
      mask[row+x]+=red;
    }
  }
  for(let i=0;i<size;i++)mask[i]=Number(mask[i]>=3);
  visited.fill(0);const found=[];
  for(let i=0;i<size;i++){
    if(!mask[i]||visited[i])continue;
    let count=1,l=0,lo=w,hi=0,top=h,bottom=0;queue[0]=i;visited[i]=1;
    while(l<count){
      const p=queue[l++],x=p%w,y=Math.floor(p/w);
      if(x<lo)lo=x;if(x>hi)hi=x;if(y<top)top=y;if(y>bottom)bottom=y;
      for(const q of [x>0?p-1:-1,x+1<w?p+1:-1,y>0?p-w:-1,y+1<h?p+w:-1]){
        if(q>=0&&mask[q]&&!visited[q]){visited[q]=1;queue[count++]=q;}
      }
    }
    const width=hi-lo+1,height=bottom-top+1;
    if(width>=7&&height>=3&&count>=18&&width>=height*.65&&count/(width*height)>.17)found.push({x:lo,y:top,width,height,count});
  }
  return found;
}
const overlap=(a,b)=>{
  const area=Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));
  return area/Math.max(1,Math.min(a.width*a.height,b.width*b.height));
};
const cw=110,ch=57,crops=[];
function crop(rgb,b){
  const span=Math.min(w,Math.max(23,(b.width+10)*1.55,(b.height+9)*cw/ch)),tall=span*ch/cw;
  const left=Math.max(0,Math.min(w-span,b.x+b.width/2-span/2)),top=Math.max(0,Math.min(h-tall,b.y+b.height/2-tall/2));
  const dst=Buffer.alloc(cw*ch*3);
  for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){
    const i=(Math.floor((top+y*tall/ch)*ratio)*nativeWidth+Math.floor((left+x*span/cw)*ratio))*3;
    dst.writeUIntBE(rgb.readUIntBE(i,3),(y*cw+x)*3,3);
  }
  return dst;
}
const decoder=spawn(ffmpeg,['-v','error','-xerror','-threads','3',...(post?['-filter_threads','2']:[]),'-i',movie,'-an','-pix_fmt','rgb24','-f','rawvideo','pipe:1'],{stdio:['ignore','pipe','inherit']});
const done=new Promise(resolve=>decoder.on('close',resolve));let frame=0,beat=0,raw=Buffer.alloc(nativeWidth*nativeHeight*3),used=0,active=[],tracks=[];
for await(const chunk of decoder.stdout){
  for(let start=0;start<chunk.length;){
    const len=Math.min(chunk.length-start,raw.length-used);chunk.copy(raw,used,start,start+len);used+=len;start+=len;
    if(used!==raw.length)continue;
    if(frame===beats[beat].end&&beat<beats.length-1){beat++;active=[];}
    if(retake&&!retakeKeys.includes(beats[beat].key)){frame++;used=0;continue;}
    active=active.filter(t=>frame-t.last<=3);
    for(const box of boxes(raw)){
      let match=active.find(t=>t.last!==frame&&overlap(t.box,box)>.53);
      if(!match){match={id:tracks.length,beat:beats[beat].key,first:frame,last:frame,box,best:box,bestFrame:frame};tracks.push(match);active.push(match);}
      match.last=frame;match.box=box;
      if(!crops[match.id]||box.count>match.best.count){match.best=box;match.bestFrame=frame;crops[match.id]=crop(raw,box);}
    }
    frame++;used=0;
  }
}
const expected=beats.at(-1).end+(preview&&!post&&!story&&!light?JSON.parse(fs.readFileSync('E/finish/audit.json')).extra:0);
if(await done!==0||used||frame!==expected)throw Error('Incomplete image audit '+frame);
const reviewRoot=post?'E/ep3':repair?'E/repair':light?'E/light':'E';
const out=path.resolve(reviewRoot,retake?'retake/sign-review':preview?'preview-sign-review':'sign-review');fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'tracks.json'),JSON.stringify({frames:frame,width:w,height:h,nativeWidth,nativeHeight,tracks},null,2));
const reviewed=retake?beats.filter(s=>retakeKeys.includes(s.key)).reduce((n,s)=>n+s.end-s.start,0):frame;
console.log(reviewed+' frames; '+tracks.length+' red-region tracks');

// Rows follow track ID. Margins include the sign mount, surrounding scene and
// actor costume so that isolated reds can be identified on the review sheet.
// Deduplicate nearly identical views within a beat, retaining the original
// sheets and the full membership of each cluster for inspection.
function signature(pixels){
  const cells=new Float32Array(8*4*3),counts=new Uint16Array(8*4);let red=0,light=0;
  for(let y=0;y<ch;y+=2)for(let x=0;x<cw;x+=2){
    const j=(y*cw+x)*3,k=Math.floor(y*4/ch)*8+Math.floor(x*8/cw);
    counts[k]++;for(let c=0;c<3;c++)cells[k*3+c]+=pixels[j+c];
    if(pixels[j]>95&&pixels[j]>pixels[j+1]*1.6&&pixels[j]>pixels[j+2]*1.5)red++;
    if(pixels[j]>120&&pixels[j+1]>100)light++;
  }
  return {cells:cells.map((v,i)=>v/counts[Math.floor(i/3)]),text:red>60&&light>45};
}
const groups=[];
for(const t of tracks){
  const sig=signature(crops[t.id]),limit=sig.text?6:14;
  let group=groups.find(g=>{
    if(g.beat!==t.beat||g.sig.text!==sig.text)return false;
    let error=0;
    for(let i=0;i<sig.cells.length;i++){
      error+=(g.sig.cells[i]-sig.cells[i])**2;
      if(error>limit*limit*sig.cells.length)return false;
    }
    return true;
  });
  if(!group){group={beat:t.beat,first:t.id,ids:[],sig};groups.push(group);}
  group.ids.push(t.id);
}
fs.writeFileSync(path.join(out,'groups.json'),JSON.stringify(groups.map(({beat,first,ids})=>({beat,first,ids}))));
const cols=9,rows=9,tw=cw+3,th=ch+16,width=cols*tw,height=rows*th;
function gallery(ids,prefix){
  for(let first=0;first<ids.length;first+=cols*rows){
    const rgb=Buffer.alloc(width*height*3,22),captions=[];
    for(let i=first;i<Math.min(ids.length,first+cols*rows);i++){
      const id=ids[i],n=i-first,x=n%cols*tw,y=Math.floor(n/cols)*th;
      for(let j=0;j<ch;j++)crops[id].copy(rgb,((y+j)*width+x)*3,j*cw*3,(j+1)*cw*3);
      captions.push("drawtext=fontfile=/System/Library/Fonts/Helvetica.ttc:text='"+id+"  b"+tracks[id].beat+"':fontsize=12:fontcolor=white:x="+(x+3)+":y="+(y+ch));
    }
    const target=path.join(out,prefix+String(Math.floor(first/(rows*cols))).padStart(3,'0')+'.jpg');
    execFileSync(ffmpeg,['-loglevel','error','-y','-f','rawvideo','-pixel_format','rgb24','-video_size',width+'x'+height,'-i','pipe:0','-vf',captions.join(','),'-frames:v','1','-q:v','2',target],{input:rgb});
  }
}
gallery(tracks.map(t=>t.id),'signs-');
gallery(groups.map(g=>g.first),'grouped-');
const panels=groups.filter(g=>{
  const b=tracks[g.first].best;
  return g.sig.text||(b.width>=25&&b.width>2.75*b.height&&b.count/(b.width*b.height)>.38);
});
gallery(panels.map(g=>g.first),'lettering-');
fs.writeFileSync(path.join(out,'panels.json'),JSON.stringify(panels.map(g=>g.first)));
console.log(groups.length+' distinct candidate views');
if(preview){
  const other=JSON.parse(fs.readFileSync(path.resolve(reviewRoot,'sign-review/tracks.json'))).tracks,byBeat=new Map();
  for(const t of other){if(!byBeat.has(t.beat))byBeat.set(t.beat,[]);byBeat.get(t.beat).push(t);}
  const unmatched=new Set();
  for(const t of tracks){
    const hasTwin=(byBeat.get(t.beat)??[]).some(p=>p.first<=t.last+1&&p.last>=t.first-1&&
      Math.max(overlap(t.best,p.best),overlap(t.box,p.box),overlap(t.best,p.box))>.45);
    if(!hasTwin)unmatched.add(t.id);
  }
  const inspect=groups.map(g=>g.ids.find(id=>unmatched.has(id))).filter(id=>id!=null);
  gallery(inspect,'preview-only-');
  fs.writeFileSync(path.join(out,'comparison.json'),JSON.stringify({unmatched:[...unmatched],representatives:inspect}));
}
