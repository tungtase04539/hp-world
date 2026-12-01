// The voice transport provides decoded remote streams via voice:remoteStream.
// Opt-in rolling RAM only; no upload except the player's explicit report action.
import { on } from './gamehooks.js';
import { lang } from './i18n.js';
export function createVoiceEvidence({ now = () => Date.now(), Recorder = globalThis.MediaRecorder } = {}) {
  const buffers=new Map(),sources=new Map(); let enabled=false;
  function stop(id) {const b=buffers.get(id);if(b){clearInterval(b.timer);buffers.delete(id);if(b.rec){b.rec.ondataavailable=null;b.rec.onstop=null;if(b.rec.state!=='inactive') b.rec.stop();}}}
  return {
    enable(value) {
      enabled=value===true;
      if(!enabled)for(const id of [...buffers.keys()])stop(id);
      else for(const [netId,stream] of sources)this.attach({netId,stream});
    },
    attach({netId,stream}) {
      if(!sources.has(netId) && sources.size>=8)return;
      if(stream && (sources.has(netId) || sources.size<8))sources.set(netId,stream);
      stop(netId);if(!enabled || !Recorder || !stream || buffers.size>=8) return;
      const audioStream=typeof MediaStream==='function' && typeof stream.getAudioTracks==='function' ? new MediaStream(stream.getAudioTracks()) : stream;
      const mime=['audio/webm;codecs=opus','audio/ogg;codecs=opus'].find(m=>Recorder.isTypeSupported(m));if(!mime)return;
      // Independent segments remain playable after the oldest is discarded.
      const b={rec:null,chunks:[],mime,stream,started:now()};
      const begin=()=>{
        if(!enabled || buffers.get(netId)!==b)return;
        try {
          const rec=new Recorder(audioStream,{mimeType:mime,audioBitsPerSecond:16000});b.rec=rec;
          rec.ondataavailable=e=>{if(e.data.size && e.data.size<30000){b.chunks.push({at:now(),data:e.data});b.chunks=b.chunks.filter(c=>now()-c.at<=30000).slice(-6);}};
          rec.onstop=begin;rec.start();
        }catch{stop(netId);}
      };
      buffers.set(netId,b);begin();
      if(buffers.has(netId))b.timer=setInterval(()=>{if(b.rec.state==='recording') b.rec.stop();},5000);
    },
    async evidence(id) {
      const b=buffers.get(id);if(!enabled || !b)return null;
      const parts=b.chunks.filter(c=>now()-c.at<=30000);if(!parts.length)return null;
      // WebM segments use independent headers; retain segments as a bounded evidence bundle.
      if(parts.reduce((n,c)=>n+c.data.size,0)>90000)return null;
      const audio=[];
      for(const c of parts){const bytes=new Uint8Array(await c.data.arrayBuffer());let binary='';for(const v of bytes)binary+=String.fromCharCode(v);audio.push(btoa(binary));}
      return enabled && buffers.get(id)===b ? {mime:b.mime,audio,noticeAccepted:true} : null;
    },
    stop(id) {sources.delete(id);stop(id);},
  };
}

export function wireVoiceEvidence(ctx,noticeHost) {
  const copy=(vi,en)=>lang==='en'?en:vi;
  const buffer=createVoiceEvidence();
  const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';
  label.append(check,document.createTextNode(copy(' Cho phép giữ ~30 giây giọng người ở gần trong RAM để báo cáo vi phạm. Chỉ gửi khi bấm Báo cáo mic; tắt sẽ xoá bộ đệm.',' Allow ~30 seconds of nearby voice in RAM for abuse reports. Uploaded only when you report voice; disabling clears the buffer.')));
  noticeHost.append(label);check.onchange=()=>buffer.enable(check.checked);
  on('voice:remoteStream',e=>buffer.attach(e));on('voice:remoteLeave',id=>buffer.stop(id));
  let attached=false;
  on('frame',()=>{
    const chat=ctx.net?.chat?.();if(attached || !chat)return;attached=true;
    chat.addMenuItem({key:'demoVoiceReport',label:()=>copy('Báo cáo mic (~30 giây)','Report voice (~30 seconds)'),visible:()=>check.checked,run:async netId=>{
      const evidence=await buffer.evidence(netId);
      if(!evidence){ctx.ui.toast(copy('Chưa có bằng chứng mic trong bộ đệm.','No buffered voice evidence yet.'));return;}
      const r=await ctx.net.demo('voice-report','POST',{...evidence,targetNetId:netId});
      ctx.ui.toast(r.ok?copy('Đã gửi báo cáo mic.','Voice report sent.'):copy('Chưa gửi được báo cáo mic.','Could not send voice report.'));
    }});
  });
  return buffer;
}
