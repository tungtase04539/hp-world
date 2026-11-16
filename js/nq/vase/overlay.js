import {setUiText} from '../../shared/ui_text.js';

const COUNTS=Object.freeze([60,120,200,300]);
const colours=['#efb6c7','#f7db86','#add8bf','#c9b9e8','#faf1dc'];
export function createVaseOverlay({win,doc,tier=0}={}) {
  const nodes=new Set(),timers=new Set(),frames=new Set();
  let dead=false,hallChip=null,yardChip=null;
  const reduced=()=>win.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true;
  function later(fn,ms){const id=win.setTimeout(()=>{timers.delete(id);if(!dead)fn();},ms);timers.add(id);return id;}
  function frame(fn){if(typeof win.requestAnimationFrame!=='function')return;const id=win.requestAnimationFrame(at=>{frames.delete(id);if(!dead)fn(at);});frames.add(id);}
  function remove(node){if(!node)return;node.getAnimations?.().forEach(a=>a.cancel());node.remove();nodes.delete(node);}
  function node(tag,kind,css){const el=doc.createElement(tag);el.dataset.nqVase=kind;Object.assign(el.style,css);doc.body.appendChild(el);nodes.add(el);return el;}
  const common={position:'fixed',zIndex:'125',pointerEvents:'none',fontFamily:'"Be Vietnam Pro",sans-serif',boxSizing:'border-box'};
  const labelStyle={...common,left:'calc(12px + env(safe-area-inset-left,0px))',right:'calc(12px + env(safe-area-inset-right,0px))',margin:'0 auto',maxWidth:'calc(100vw - 24px - env(safe-area-inset-left,0px) - env(safe-area-inset-right,0px))',width:'max-content',padding:'10px 18px',borderRadius:'18px',color:'#fff6db',background:'rgba(19,60,47,.96)',border:'1px solid #b9d6b2',textAlign:'center',fontSize:'15px',lineHeight:'1.5',overflowWrap:'anywhere',boxShadow:'0 4px 20px #0005'};
  function rect(el){
    const r=el?.getBoundingClientRect?.();
    if(!r||!r.width||!r.height||el.hidden||el.checkVisibility?.({visibilityProperty:true,opacityProperty:true})===false)return null;
    return r;
  }
  const overlaps=(a,b)=>a.left<b.right+8&&a.right>b.left-8&&a.top<b.bottom+8&&a.bottom>b.top-8;
  function layout(){
    if(dead)return;
    const hud=[...(doc.querySelectorAll?.('.nqTitleChip,#hud-top,#hud-map,#hud-objective,#resident-coach,#coach-overlay .coach-tip,[data-nq-controls]')??[])].map(rect).filter(Boolean).sort((a,b)=>a.top-b.top);
    function fromTop(el,top){
      if(!el)return;
      el.style.top=top;
      for(const blocker of hud){const r=rect(el);if(r&&overlaps(r,blocker))el.style.top=blocker.bottom+10+'px';}
    }
    const lower=[...(doc.querySelectorAll?.('[data-nq-caption],[data-nq-teacher-id],.nqMoveButtons,.nqCommandBar,.u3-touch-chat,#touchButtons button,#joystick')??[])].map(rect).filter(Boolean).sort((a,b)=>b.top-a.top);
    const labels=[...nodes].filter(el=>['yard','hall','toast','caption'].includes(el.dataset.nqVase));
    for(const el of labels)Object.assign(el.style,{padding:labelStyle.padding,lineHeight:labelStyle.lineHeight,fontSize:el.dataset.nqVase==='caption'?'17px':labelStyle.fontSize});
    function arrange(){
      const card=rect(doc.querySelector?.('.nqTitleChip'));
      for(const chip of [yardChip,hallChip])fromTop(chip,card&&chip===hallChip?card.bottom+8+'px':'calc(18px + env(safe-area-inset-top,0px))');
      const chipBottom=Math.max(0,...[yardChip,hallChip].map(rect).filter(Boolean).map(r=>r.bottom));
      for(const el of labels)if(el.dataset.nqVase==='toast')fromTop(el,chipBottom?chipBottom+10+'px':'calc(82px + env(safe-area-inset-top,0px))');
      for(const el of labels)if(el.dataset.nqVase==='caption'){
        el.style.bottom='max(120px,calc(env(safe-area-inset-bottom,0px) + 100px))';
        for(const blocker of lower){const r=rect(el);if(r&&overlaps(r,blocker))el.style.bottom=(win.innerHeight??720)-blocker.top+10+'px';}
      }
    }
    arrange();
    if(labels.some(el=>el.dataset.nqVase==='caption'&&labels.some(other=>other!==el&&rect(el)&&rect(other)&&overlaps(rect(el),rect(other))))){
      for(const el of labels)Object.assign(el.style,{padding:'6px 12px',lineHeight:'1.4',fontSize:'15px'});
      arrange();
    }
  }
  function showChip(chip,kind,text){
    if(dead)return null;
    if(!text){remove(chip);return null;}
    if(!chip){chip=node('div',kind,{...labelStyle,top:'max(18px,env(safe-area-inset-top))'});chip.setAttribute('role','status');chip.setAttribute('aria-live','polite');}
    setUiText(chip,typeof text==='string'?text.replace(/(\d) (bông)/g,'$1 $2'):text);return chip;
  }
  function hall(text){hallChip=showChip(hallChip,'hall',text);layout();}
  function yard(text){yardChip=showChip(yardChip,'yard',text);layout();}
  function fly(text,teacherId){
    if(dead||reduced())return;
    const origin=doc.querySelector?.('[data-nq-teacher-id="'+teacherId+'"]')?.getBoundingClientRect?.();
    const target=(yardChip??hallChip)?.getBoundingClientRect?.();
    const x=origin?origin.left+origin.width/2:(win.innerWidth??1280)/2,y=origin?origin.top+origin.height/2:(win.innerHeight??720)/2;
    const tx=target?target.left+target.width/2:(win.innerWidth??1280)/2,ty=target?target.top+target.height/2:80;
    const flower=node('span','flying',{...common,zIndex:'1401',left:x+'px',top:y+'px',width:'44px',height:'44px',filter:'drop-shadow(0 3px 6px #0006)'});
    const aria=doc.createElement('span');Object.assign(aria.style,{position:'absolute',width:'1px',height:'1px',overflow:'hidden',clipPath:'inset(50%)'});setUiText(aria,text);flower.appendChild(aria);
    for(let i=0;i<5;i++){const p=doc.createElement('i'),a=i*Math.PI*2/5;Object.assign(p.style,{position:'absolute',width:'19px',height:'25px',borderRadius:'55%',background:'#ce4d7b',left:12+Math.sin(a)*10+'px',top:10+Math.cos(a)*10+'px',transform:'rotate('+(-i*72)+'deg)',border:'1px solid #fff6db'});flower.appendChild(p);}
    const centre=doc.createElement('i');Object.assign(centre.style,{position:'absolute',width:'14px',height:'14px',borderRadius:'50%',background:'#f4d276',left:'15px',top:'15px'});flower.appendChild(centre);
    flower.animate?.([{transform:'translate(-22px,-22px) scale(1)',opacity:1},{opacity:1,offset:.75},{transform:'translate('+(tx-x-22)+'px,'+(ty-y-22)+'px) rotate(150deg) scale(.35)',opacity:0}],{duration:900,easing:'cubic-bezier(.2,.7,.35,1)',fill:'forwards'});
    later(()=>remove(flower),900);
  }
  function celebrate({toast,caption}){
    if(dead)return;
    const notice=node('div','toast',{...labelStyle,top:'max(82px,calc(env(safe-area-inset-top) + 64px))'});notice.setAttribute('role','status');setUiText(notice,toast);
    const thanks=node('div','caption',{...labelStyle,bottom:'max(120px,calc(env(safe-area-inset-bottom) + 100px))',fontSize:'17px',width:'min(640px,100%)'});thanks.setAttribute('aria-live','polite');setUiText(thanks,caption);
    const narrow=(win.innerWidth??1280)<=480;
    if(narrow){thanks.hidden=true;later(()=>{remove(notice);thanks.hidden=false;layout();},1800);}
    layout();
    later(()=>{remove(notice);remove(thanks);},4000);
    if(reduced())return;
    const canvas=node('canvas','confetti',{...common,inset:'0',width:'100%',height:'100%',zIndex:'124'}),ctx=canvas.getContext('2d');
    const count=COUNTS[tier]??COUNTS[0];canvas.dataset.particles=String(count);
    const w=win.innerWidth??1280,h=win.innerHeight??720,dpr=Math.min(2,win.devicePixelRatio??1);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.scale(dpr,dpr);
    const particles=Array.from({length:count},(_,i)=>({x:(i*173.31)%w,y:-(i*61.37)%(h*.7),vx:Math.sin(i*2.4)*55,vy:100+(i*37)%150,spin:i*.7,size:5+i%5,c:colours[i%colours.length]}));
    let start;
    function paint(at){
      start??=at;const t=(at-start)/1000;if(t>=2.5||reduced()){remove(canvas);return;}
      ctx.clearRect(0,0,w,h);ctx.globalAlpha=Math.min(1,(2.5-t)*2);
      for(const p of particles){ctx.save();ctx.translate(p.x+p.vx*t+Math.sin(t*3+p.spin)*18,p.y+p.vy*t+50*t*t);ctx.rotate(p.spin+t*3);ctx.fillStyle=p.c;ctx.fillRect(-p.size/2,-p.size/2,p.size,p.size*.55);ctx.restore();}
      frame(paint);
    }
    frame(paint);later(()=>remove(canvas),2500);
  }
  function clear(){remove(hallChip);remove(yardChip);hallChip=yardChip=null;for(const id of timers)win.clearTimeout(id);timers.clear();for(const id of frames)win.cancelAnimationFrame?.(id);frames.clear();for(const el of [...nodes])remove(el);}
  win.addEventListener?.('resize',layout);
  return Object.freeze({hall,yard,fly,celebrate,layout,clear,dispose(){clear();win.removeEventListener?.('resize',layout);dead=true;}});
}
