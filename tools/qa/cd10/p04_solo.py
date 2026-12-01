"""Reconstruct P0-4 independently: its first probe included rejected P0-1."""
from common import *
import shutil,subprocess,gzip
source=SOURCES/'p04-solo';base=SOURCES/'base-repro'
assert not (source/'manifest.json').exists()
shutil.copytree(base/'js',source/'js',dirs_exist_ok=True)
path=source/'js/traffic.js';s=path.read_text()
anchor="  function courtWait(a,c,mouth){\n    a.v=0;\n"
assert s.count(anchor)==1
s=s.replace(anchor,anchor+'''    const ref=a.e*2+a.dir;
    if(a.walkWaitAt==null||a.walkWaitRef!==ref){a.walkWaitAt=logicMs;a.walkWaitRef=ref;}
    if(logicMs-a.walkWaitAt>=90000){
      // End demand at the corner that is actually waiting, never mid-block.
      const e=edges[a.e];a.walkWaitAt=null;a.roundWaitAt=null;a.crossDone=true;
      a.dir^=1;a.s=Math.max(0,e.L-a.s);a.side=-a.side;a.latCur=-a.latCur;
      a.prev=null;a.next=null;a.h+=Math.PI;return true;
    }
''')
changes={
 'const replanDue=(' : "const replanDue=a.type!=='walk'&&(",
 'a.mouthCross={e:a.e,c,margin};s.pedestrians.set(a,arm);':'a.mouthCross={e:a.e,c,margin};a.walkWaitAt=null;s.pedestrians.set(a,arm);',
 'a.crossing={start:a.latCur,end:-a.latCur,t:0,duration};':'a.crossing={start:a.latCur,end:-a.latCur,t:0,duration};a.walkWaitAt=null;',
 'a.crossDone = false; a.s -= e.L;':'a.crossDone = false; a.walkWaitAt=null; a.s -= e.L;'}
for old,new in changes.items():
    assert s.count(old)==1,old
    s=s.replace(old,new)
path.write_text(s)
manifest={'label':'p04-solo','base':'base-repro','commit':'3860c13','note':'P0-4-only textual changes; no P0-1 policy',
          'files':{str(p.relative_to(source)):digest(p) for p in (source/'js').rglob('*.js')}}
save(source/'manifest.json',manifest);save(OUT/'p04-solo/source-manifest.json',manifest)
patch=subprocess.run(['git','diff','--no-index','--',str(base/'js/traffic.js'),str(path)],capture_output=True,check=False)
assert patch.returncode==1
text=patch.stdout.decode().replace(str(base)+'/', '').replace(str(source)+'/', '')
with gzip.open(OUT/'p04-solo/source.patch.gz','wt') as f:f.write(text)
print(source)
