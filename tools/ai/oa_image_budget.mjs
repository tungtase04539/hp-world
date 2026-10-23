// Shared $40 image budget. Unknown/malformed ledger records fail closed.
import fs from 'node:fs';
export const WORK = 'C:/Users/Admin/hp-world-work/openai';
export const LEDGER = WORK + '/spend.jsonl';
export function cost(usage, batch = false) {
  if (!usage || !Number.isFinite(usage.output_tokens) || !Number.isFinite(usage.input_tokens) || usage.output_tokens < 0 || usage.input_tokens < 0) throw Error('Missing billable usage; reconcile ledger before spending');
  return (usage.output_tokens * (batch ? 15 : 30) + usage.input_tokens * (batch ? 2.5 : 5)) / 1e6;
}
export function entries() { return fs.existsSync(LEDGER) ? fs.readFileSync(LEDGER,'utf8').split(/\r?\n/).filter(Boolean).map(JSON.parse) : []; }
export function spent() {
  const rows = entries(), settled = new Set(rows.filter(r=>r.event==='settled').map(r=>r.reservation));
  return rows.reduce((s,r)=> s + (r.event==='reserve' ? (settled.has(r.reservation) ? 0 : r.usd) : r.event==='settled' ? 0 : r.usd ?? (r.usage ? cost(r.usage,r.batch===true) : r.n===0 ? 0 : (()=>{throw Error('Unpriced ledger record');})())),0);
}
export function append(row) { fs.mkdirSync(WORK,{recursive:true});fs.appendFileSync(LEDGER,JSON.stringify({at:new Date().toISOString(),...row})+'\n'); }
export async function locked(fn) {
  fs.mkdirSync(WORK,{recursive:true}); const lock=WORK+'/image-budget.lock';
  let fd;try { fd=fs.openSync(lock,'wx'); } catch { throw Error('Image budget locked; inspect owner before retry'); }
  fs.writeFileSync(fd,String(process.pid));try{return await fn();}finally{fs.closeSync(fd);fs.unlinkSync(lock);}
}
export async function reserve(id,usd,extra={}) { return locked(()=>{if(!(usd>0)||spent()+usd>40)throw Error('Image budget exceeds cumulative $40');append({event:'reserve',reservation:id,usd,...extra});}); }
export async function settle(id) { return locked(()=>{append({event:'settled',reservation:id});}); }
// Conservative output bound for the approved 1024 square medium/high pilot configurations.
export function ceiling(row,batch=true) {
  const dims = /^(\d+)x(\d+)$/.exec(row.size || '');
  if(row.model!=='gpt-image-2.5-sunburst'||!dims||!['low','medium','high'].includes(row.quality))throw Error('Budget bound requires sunburst, explicit size and low/medium/high');
  const [w,h]=dims.slice(1).map(Number);
  if(w%16||h%16||Math.max(w,h)>3840||Math.max(w,h)/Math.min(w,h)>3||w*h<655360||w*h>8294400)throw Error('Invalid image dimensions');
  return (Math.ceil(8192*w*h/1048576)*(batch?15:30)+Buffer.byteLength(row.prompt,'utf8')*(batch?2.5:5))/1e6;
}
