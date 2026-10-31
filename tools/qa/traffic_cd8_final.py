"""Compose selected reviewed pieces, then prepare complete final validation.

Selection is explicit JSON, kept outside Git with the immutable raw evidence.
This tool does not automatically promote an experimental result to product.
"""
import argparse,json,shutil,time
from traffic_cd8_run import ROOT,OUT,manifest,dump,jobs_for,run_queue,launch
from traffic_cd8_variants import clone,read,write,once,block
from traffic_cd8_small import bulbs,tring
from traffic_cd8_slot import slots
from traffic_cd8_optimize import radial
from traffic_cd8_batch import batch
from traffic_cd8_bulbs_short import narrow
from traffic_cd8_repairs import adjacent,roundabout,pedestrian
from traffic_cd8_chain import stopped

def chain(root):
    base=OUT/'src-base';code=read(root,'traffic.js');original=read(base,'traffic.js')
    marker='          const gap = ahead - len;'
    code=once(code,marker,block(original,'          // Query independence',marker)+marker);write(root,'traffic.js',code)
    code=read(root,'traffic_control.js');original=read(base,'traffic_control.js');marker='  function precedes(a,b){'
    code=once(code,marker,block(original,'  // A projected leader',marker)+marker)
    code=once(code,'grantOrder:++grantOrder,active:true','grantOrder:++grantOrder,independentOlder:[],active:true')
    marker='          if(hit?.following)a.mergeOrders.push({leader,movement:a.movement,leaderMovement:lm});'
    code=once(code,marker,marker+'\n'+block(original,'          // Concurrent signal grants','        }\n        a.exitSlot').rstrip())
    code=once(code,',precedes,mergeBound',',precedes,separatePaths,mergeBound');write(root,'traffic_control.js',code)

def prepare(label):
    selection=json.loads((OUT/'SELECTION.json').read_text(encoding='utf-8'))
    pieces=selection['pieces'];parent='src-own' if 'perf-own' in pieces else 'src-port'
    root=clone(label,OUT/parent)
    if 'chain-stopped' in pieces:chain(root);stopped(root)
    if 'bulbs-short' in pieces:bulbs(root);narrow(root)
    elif 'bulbs' in pieces:bulbs(root)
    if 'tring' in pieces:tring(root)
    elif 'adjacent' in pieces:adjacent(root)
    if 'round-ped' in pieces:roundabout(root);pedestrian(root)
    if 'slot' in pieces:slots(root)
    if 'cell-batch' in pieces:
        radial(root)
        batch(root)
    elif 'radial' in pieces:radial(root)
    manifest(root,parent=parent,pieces=pieces,selectedAt=selection['time'])
    dump(OUT/(label+'-full-queue.json'),jobs_for(label))
    from traffic_cd8_d4 import prepare as d4
    d4plan=d4(label)
    from traffic_cd8_aux import main as aux
    aux(label)
    plans=[OUT/(label+'-full-queue.json'),d4plan,OUT/(label+'-aux-queue.json')]
    jobs=[job for path in plans for job in json.loads(path.read_text(encoding='utf-8'))]
    prefix=root/'graph'
    jobs.append({'id':prefix.relative_to(OUT).as_posix(),'prefix':str(prefix),'kind':'graph',
        'command':['node','--max-old-space-size=512','--import','./tests/net/register.mjs','tools/qa/traffic_cd8_graph.mjs',str(root),str(prefix)+'.json.gz'],'env':{}})
    dump(OUT/(label+'-validation-queue.json'),jobs)
    return root

def install(label):
    root=OUT/label;selected=json.loads((root/'manifest.json').read_text(encoding='utf-8'))
    changed=[]
    for name in selected['files']:
        before=(ROOT/name).read_bytes().replace(b'\r\n',b'\n');after=(root/name).read_bytes().replace(b'\r\n',b'\n')
        if before!=after:
            assert name.startswith('js/traffic') or name=='js/roadgraph.js',name
            shutil.copyfile(root/name,ROOT/name);changed.append(name)
    assert (ROOT/'js/mapdata.js').read_bytes().replace(b'\r\n',b'\n')==(root/'js/mapdata.js').read_bytes().replace(b'\r\n',b'\n')
    dump(OUT/(label+'-installed.json'),{'time':time.time(),'files':changed})

def functional(label):
    run_queue(OUT/(label+'-validation-queue.json'))
    from traffic_cd8_analyze import summarize,compare
    summary=summarize(label);before=json.loads((OUT/'cd5-summary.json').read_text(encoding='utf-8'))
    result=compare(before,summary);dump(OUT/f'AB-cd5-{label}.json',result)
    from traffic_cd8_classify import main as classify
    classify(label)
    print(json.dumps({k:v for k,v in result.items() if k!='changes'}),flush=True)

def acceptance(label):
    for kind in ['strict','all']:
        name=label.removeprefix('src-')+'-'+kind;prefix=OUT/'tests'/name
        command=['python','tools/qa/traffic_cd8_tests.py',name]
        if kind=='strict':command+=['--strict']
        launch({'id':prefix.relative_to(OUT).as_posix(),'prefix':str(prefix),'kind':'test','command':command,'env':{}})
    from traffic_cd8_perf import main as perf
    perf(label,profiles=True)
    prefix=OUT/('browser-'+label)/'runner'
    register=(ROOT/'tools/qa/traffic_cd8_chrome_register.mjs').as_uri()
    launch({'id':prefix.relative_to(OUT).as_posix(),'prefix':str(prefix),'kind':'chrome',
        'command':['node','tools/qa/traffic_cd8_browser.mjs',label],
        'env':{'NODE_OPTIONS':'--import='+register}})
    dump(OUT/(label+'-acceptance-complete.json'),{'time':time.time(),'source':label})

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('mode',choices=['prepare','install','functional','acceptance']);p.add_argument('source');a=p.parse_args()
    globals()[a.mode](a.source)
