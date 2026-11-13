export const factory = `export function makeCells(){const memo=(name,fn)=>(...args)=>fn(...args);return {memo};}`;
export const painter = `function shopSign(txt,bg,fg,px){g.fillStyle=bg;g.font='bold '+px+'px a';g.fillStyle=fg;g.fillText(txt,0,0);}`;
export const memoPainter = `import {makeCells} from './cells.js';const cells=makeCells();const shopSign=cells.memo('shopSign',(txt,bg,fg,px)=>{g.fillStyle=bg;g.font='bold '+px+'px a';g.fillStyle=fg;g.fillText(txt,0,0);});`;
export const call = `for(const r of ROWS)shopSign('CÀ PHÊ',r.c,pick(),r.n*2);`;
