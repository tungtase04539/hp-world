"""Correlate observed sender PCM with observed decoded receiver PCM, not RTP RTT."""
import json,sys,pathlib
import numpy as np
out=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else '../measure')
recordings=json.loads((out/'pcm.json').read_text())
def unpack(r,key):
    clock=r['clock']; ts=[]; xs=[]
    for block in r['captures'][key]:
        ts.extend(clock['wallMs']+(block['time']-clock['contextTime'])*1000+np.arange(len(block['samples']))*.125)
        xs.extend(block['samples'])
    return np.array(ts),np.array(xs)
a,x=unpack(recordings[0],'input');b,y=unpack(recordings[1],'remote0')
start=max(a[0],b[0]);end=min(a[-1],b[-1]);grid=np.arange(start,end,.125)
x=np.interp(grid,a,x);y=np.interp(grid,b,y)
results=[]
for at in range(0,len(x)-12000,8000):
    # Pick a high-energy 250 ms sender window, then search receiver +/- 0.1 .. 0.5 seconds.
    chunk=x[at:at+8000]; peak=int(np.argmax(np.convolve(chunk*chunk,np.ones(1600),'valid')))
    p=at+peak; ref=x[p:p+2000]; low=max(0,p-800);high=min(len(y)-len(ref),p+4000)
    if high<=low:continue
    scores=np.correlate(y[low:high+len(ref)],ref,'valid')
    energies=np.convolve(y[low:high+len(ref)]**2,np.ones(len(ref)),'valid')
    scores=scores/np.sqrt(np.maximum(energies*np.dot(ref,ref),1e-20))
    best=int(np.argmax(scores)); lag=(low+best-p)*.125
    if scores[best]>.6:results.append({'inputWallMs':float(grid[p]),'delayMs':lag,'correlation':float(scores[best])})
browser=json.loads((out/'browser.json').read_text());resources={}
for scenario in ['one','six']:
    values=[]
    for s,e in zip(browser['resources'][scenario+'Start'],browser['resources'][scenario+'End']):
        v={'rendererMainThreadCpuPercentOfOneCore':100*(e['TaskDuration']-s['TaskDuration'])/(e['Timestamp']-s['Timestamp']),'jsHeapUsedMiB':e['JSHeapUsedSize']/1048576}
        if 'processes' in s:
            old={p['id']:p['cpuTime'] for p in s['processes']}
            v['browserProcessTreeCpuPercentOfOneCore']=100*sum(max(0,p['cpuTime']-old.get(p['id'],p['cpuTime'])) for p in e['processes'])/(e['Timestamp']-s['Timestamp'])
            v['browserProcessTreeWorkingSetMiB']=e['workingSetBytes']/1048576
        values.append(v)
    resources[scenario]=values
summary={'method':'Cross-correlation of sender fake-microphone AudioWorklet PCM against independent receiver decoded AudioWorklet PCM, 8 kHz. AudioContext output clock mapped to shared OS performance time. 128-frame/48kHz block and clock calibration uncertainty; excludes physical hardware, WAN, SFU and production game.', 'samples':len(results),'p50Ms':float(np.percentile([r['delayMs'] for r in results],50)) if results else None,'p95Ms':float(np.percentile([r['delayMs'] for r in results],95)) if results else None,'minCorrelation':min((r['correlation'] for r in results),default=None),'windows':results,'rendererMetricsOnly':resources,'errors':browser['errors']}
(out/'summary.json').write_text(json.dumps(summary,indent=2));print(json.dumps(summary,indent=2))
if len(results)<10:raise SystemExit('Insufficient matched signal windows')
