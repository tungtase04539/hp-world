import {bNode,bText} from './shuttle-modes.js';
export function createNet2d(host,{lang='vi'}={}) {
 const root=bNode('div',undefined,'shuttle-net2d'),cells=bNode('div',undefined,'shuttle-net2d-cells'),disc=bNode('div',undefined,'shuttle-net2d-disc'),ball=bNode('div',undefined,'shuttle-net2d-ball'),player=bNode('div',undefined,'shuttle-net2d-player');
 root.setAttribute('role','img');root.setAttribute('aria-label','');
 const targets=Array.from({length:6},(_,i)=>{const n=bNode('div',undefined,'shuttle-net2d-cell');n.dataset.aim=i;cells.append(n);return n;});root.append(cells,player,disc,ball);host.prepend(root);
 function update(result,f,t,aim){targets.forEach((n,i)=>n.classList.toggle('selected',i===aim));if(!f){ball.hidden=true;disc.hidden=true;return;}const receiving=f.receiving!==false;disc.hidden=!receiving;ball.hidden=false;const x=50+f.landing.xMm/100,y=50+f.landing.zMm/50;disc.style.left=x+'%';disc.style.top=y+'%';disc.classList.toggle('far',f.far);disc.classList.toggle('smash',f.raised);const u=Math.max(0,Math.min(1,(t-f.at)/f.T));ball.style.left=(50+(x-50)*u)+'%';ball.style.top=(receiving?20+(y-20)*u:80+(100-y-80)*u)+'%';}
 return {root,update,destroy(){root.remove();}};
}
