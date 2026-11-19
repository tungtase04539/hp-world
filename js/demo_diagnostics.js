import { installUpdateNotice } from './ui3/update_notice.js'; // UPDATE1
// Install before world construction. Player chat/voice and arbitrary console objects are excluded.
export function cleanDiagnostic(v) {
  return String(v??'').slice(0,1000).replace(/Bearer\s+\S+|(?:token|password|secret)\s*[:=]\s*\S+/gi,'[redacted]')
    .replace(/https?:\/\/[^\s)]+/gi,s=>s.split(/[?#]/)[0]).replace(/\b(?:\+?84|0)[\d .-]{8,14}\b/g,'[phone]');
}
export const diagnosticState={logs:[],errors:[],errorCounts:new Map(),lastError:'',version:'dot3q-D2-local'};
export function recordDiagnostic(text) {
  diagnosticState.logs.push(cleanDiagnostic(text));if(diagnosticState.logs.length>50)diagnosticState.logs.shift();
}
let installed=false,sending=false;
export function installDemoDiagnostics(send) {
  if(installed)return;installed=true;
  installUpdateNotice({onBaseline:sha=>{diagnosticState.version=sha;}}); // UPDATE1: first version fetch, before world construction.
  async function flush() {
    const message=diagnosticState.errors[0];if(sending || !message || typeof send!=='function')return;
    const occurrences=diagnosticState.errorCounts.get(message)||1;
    sending=true;
    try {
      const r=await send({message,version:diagnosticState.version,occurrences});
      if(r?.ok){
        const remaining=(diagnosticState.errorCounts.get(message)||0)-occurrences;
        if(remaining>0)diagnosticState.errorCounts.set(message,remaining);
        else{diagnosticState.errorCounts.delete(message);const i=diagnosticState.errors.indexOf(message);if(i>=0)diagnosticState.errors.splice(i,1);}
      }
    }
    catch {} finally {sending=false;}
  }
  const error=e=>{
    const message=cleanDiagnostic(e.message || e.reason?.message || (typeof e.reason==='string'?e.reason:'JavaScript error'));
    diagnosticState.lastError=message;recordDiagnostic('js_error: '+message);
    diagnosticState.errorCounts.set(message,Math.min(1000,(diagnosticState.errorCounts.get(message)||0)+1));
    if(!diagnosticState.errors.includes(message)){
      diagnosticState.errors.push(message);
      if(diagnosticState.errors.length>30)diagnosticState.errorCounts.delete(diagnosticState.errors.shift());
    }
  };
  window.addEventListener('error',error);window.addEventListener('unhandledrejection',error);
  setInterval(flush,15000);
  for(const key of ['log','warn','error']) {
    const original=console[key];
    console[key]=function(...args){
      if(typeof args[0]==='string' && /^\[hp(?:\s|\])/.test(args[0]) && !/chat|voice|\bdm\b/i.test(args[0])) recordDiagnostic(args[0]);
      return original.apply(this,args);
    };
  }
  recordDiagnostic('client_start');
}
