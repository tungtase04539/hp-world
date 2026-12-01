"""Measured production SFU/TURN PCM delay; never substitutes RTT."""
import json,sys,pathlib
import numpy as np
out=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else '../measure')
(out/'cloudflare_latency.json').unlink(missing_ok=True)
def unpack(r,key):
 c=r['clocks'][key];ts=[];xs=[]
 for b in r['captures'][key]:
  ts.extend(c['wallMs']+(b['time']-c['contextTime'])*1000+np.arange(len(b['samples']))*.125)
  xs.extend(b['samples'])
 return np.array(ts),np.array(xs)
# Worklet emits 22 averaged samples per 128 frames at 48 kHz: block start
# times, rather than assuming a continuous 8 kHz stream, anchor each block.
summary={}
for mode in ['sfu','turn']:
 data=json.loads((out/(mode+'_pcm.json')).read_text());directions=[]
 for src,dst in [(0,1),(1,0)]:
  a,x=unpack(data[src],'input');b,y=unpack(data[dst],'remote0')
  if not len(a) or not len(b):raise SystemExit('Missing captured waveform')
  grid=np.arange(max(a[0],b[0]),min(a[-1],b[-1]),.125)
  x=np.interp(grid,a,x);y=np.interp(grid,b,y);rows=[]
  for at in range(0,len(x)-16000,8000):
   chunk=x[at:at+8000];p=at+int(np.argmax(np.convolve(chunk*chunk,np.ones(1200),'valid')));ref=x[p:p+1600]
   lo=max(0,p-400);hi=min(len(y)-len(ref),p+6400)
   scores=np.correlate(y[lo:hi+len(ref)],ref,'valid');energy=np.convolve(y[lo:hi+len(ref)]**2,np.ones(len(ref)),'valid')
   scores/=np.sqrt(np.maximum(energy*np.dot(ref,ref),1e-20));best=int(np.argmax(scores))
   if scores[best]>.6:rows.append({'delayMs':float((lo+best-p)*.125),'correlation':float(scores[best])})
  if len(rows)<10:raise SystemExit(f'Insufficient matched {mode} direction {src}: {len(rows)}')
  directions.append({'samples':len(rows),'p50Ms':float(np.percentile([r['delayMs'] for r in rows],50)),'p95Ms':float(np.percentile([r['delayMs'] for r in rows],95)),'windows':rows})
 summary[mode]=directions
summary['scope']='Two independent Chrome processes, real Cloudflare WAN SFU/TURN, synthetic digital microphone to HRTF decoded PCM. Shared OS clock; excludes physical ADC/DAC and two-ISP testing. Millisecond clock scheduling uncertainty.'
(out/'cloudflare_latency.json').write_text(json.dumps(summary,indent=2));print(json.dumps(summary,indent=2))
