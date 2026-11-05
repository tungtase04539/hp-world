"""Finish declared quiet CPU pairs only after all functional workers exit."""
from common import *
import argparse,time,subprocess,os,signal

def active():
    own=os.getpid();rows=[]
    for p in Path('/proc').iterdir():
        if not p.name.isdigit() or int(p.name)==own:continue
        try:
            args=(p/'cmdline').read_bytes().split(b'\0')
            args=[s.decode(errors='replace') for s in args if s]
        except OSError:continue
        if not args:continue
        name=Path(args[0]).name
        if name=='node' and '--max-old-space-size=512' in args:rows.append([int(p.name),args])
        elif name.startswith('python') and any(x.endswith(('e1af_rng.py','e1af_wait.py','e1af_trace_codec.py','e1af_rng_compare.py')) for x in args):rows.append([int(p.name),args])
    return rows

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--slot-guard',type=int,required=True);a=p.parse_args()
    required=[OUT/'rng-no-cross/full-complete.json',OUT/'wait-no-cross-centre/headline-complete.json',OUT/'wait-no-cross-bubbles/harness-complete.json',OUT/'tests/e1af-base-all.json',OUT/'tests/e1af-final-all.json',OUT/'tests/e1af-final-strict.json',OUT/'e1af/restored-strict.run.json',OUT/'e1af/no-cross-seed2-locality.run.json',OUT/'e1af/focused-base-final-test.run.json']
    import json
    while True:
        missing=[str(p) for p in required if not p.exists() or json.loads(p.read_text()).get('complete') is False or ('exit' in json.loads(p.read_text()) and json.loads(p.read_text())['exit'] is None)]
        busy=active();save(OUT/'e1af/finish-status.json',{'time':time.time(),'pending':missing,'workers':[r[0] for r in busy]})
        if not missing and not busy:break
        time.sleep(10)
    try:os.kill(a.slot_guard,signal.SIGTERM)
    except ProcessLookupError:pass
    command=['python3','tools/qa/cd10/perf.py','e1af-final','--before',str(SOURCES/'e1af-base'),'--after',str(SOURCES/'e1af-no-cross'),'--tiers','1,2','--pairs','4,4','--frames','48000']
    with (OUT/'e1af/cpu.log').open('w') as log:code=subprocess.call(command,cwd=ROOT,stdout=log,stderr=subprocess.STDOUT)
    save(OUT/'e1af/finish-complete.json',{'time':time.time(),'command':command,'exit':code})
    raise SystemExit(code)
