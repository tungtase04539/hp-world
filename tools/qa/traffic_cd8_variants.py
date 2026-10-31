"""Compose independent reviewed-product pieces; never read relay tooling."""
from pathlib import Path
import shutil
from traffic_cd8_run import OUT, manifest, snapshot, dump, jobs_for

def read(root,name):return (root/'js'/name).read_text(encoding='utf-8')
def write(root,name,code):(root/'js'/name).write_text(code,encoding='utf-8')
def once(code,old,new):
    assert code.count(old)==1,(old[:100],code.count(old))
    return code.replace(old,new,1)
def block(code,begin,end):return code[code.index(begin):code.index(end,code.index(begin))]
def clone(label,parent):
    root=OUT/label
    assert not root.exists(),root
    shutil.copytree(parent/'js',root/'js')
    return root

def pieces():
    base=OUT/'src-base';cd5=OUT/'src-cd5'
    if not (OUT/'src-port/manifest.json').exists():
        port=clone('src-port',cd5)
        shutil.copyfile(base/'js/traffic_movements.js',port/'js/traffic_movements.js')
        old=read(port,'traffic_cache.js')
        old=once(old,'export const sameSignature=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);',
                 block(read(base,'traffic_cache.js'),'export function sameSignature','// Touching').rstrip())
        write(port,'traffic_cache.js',old);manifest(port,parent='059b1d70',piece='port-perf only')
    port=OUT/'src-port'
    if not (OUT/'src-own/manifest.json').exists():
        own=clone('src-own',base)
        code=read(own,'traffic.js');code=once(code,block(code,'          // Query independence','          const gap'),'')
        write(own,'traffic.js',code)
        code=read(own,'traffic_control.js');code=once(code,block(code,'  // A projected leader','  function precedes'),'')
        code=once(code,',independentOlder:[]','')
        code=once(code,block(code,'          // Concurrent signal grants','        }\n        a.exitSlot'),'')
        code=once(code,',separatePaths,',',')
        write(own,'traffic_control.js',code);manifest(own,parent='src-port',piece='perf-own only, no chain fix')
    if not (OUT/'src-chain/manifest.json').exists():
        chain=clone('src-chain',port)
        code=read(chain,'traffic.js');basecode=read(base,'traffic.js')
        old='          const gap = ahead - len;'
        code=once(code,old,block(basecode,'          // Query independence',old)+old)
        write(chain,'traffic.js',code)
        code=read(chain,'traffic_control.js');basecode=read(base,'traffic_control.js')
        old='  function precedes(a,b){'
        code=once(code,old,block(basecode,'  // A projected leader',old)+old)
        code=once(code,'grantOrder:++grantOrder,active:true','grantOrder:++grantOrder,independentOlder:[],active:true')
        old='          if(hit?.following)a.mergeOrders.push({leader,movement:a.movement,leaderMovement:lm});'
        code=once(code,old,old+'\n'+block(basecode,'          // Concurrent signal grants','        }\n        a.exitSlot').rstrip())
        code=once(code,',precedes,mergeBound',',precedes,separatePaths,mergeBound')
        write(chain,'traffic_control.js',code);manifest(chain,parent='src-port',piece='chain-only, no perf-own')
    for label in ['src-port','src-own','src-chain']:
        dump(OUT/(label+'-full-queue.json'),jobs_for(label))

if __name__=='__main__':pieces()
