"""Export inherited repairs when the box import omitted their commit objects.

These are ordinary applicable diffs, explicitly not original format-patches.
New commits in this continuation always retain git format-patch output instead.
"""
from common import *
import gzip,subprocess,shutil,json

base=SOURCES/'cd9-runtime';pose=SOURCES/'inherited-pose-export'
shutil.copytree(base/'js',pose/'js',dirs_exist_ok=True)
for name in ['traffic.js','traffic_pose.js','npc4.js']:
    shutil.copyfile(SOURCES/'p05/js'/name,pose/'js'/name)
p=pose/'js/npc4.js'
s=p.read_text().replace('a.speed=agent.v??agent.walkV??1.25','a.speed=agent.v||agent.walkV||1.25')
s=s.replace("      a.walking=a.speed>.05;a.state=a.walking?'COMMUTE':'BREAK';\n",'')
p.write_text(s)
rows=[]
for name,before,after in [('00-inherited-pose',base,pose),('00-inherited-idle',pose,SOURCES/'p05')]:
    r=subprocess.run(['git','diff','--no-index','--',str(before/'js'),str(after/'js')],capture_output=True)
    assert r.returncode==1
    patch=r.stdout.replace((str(before)+'/').encode(),b'').replace((str(after)+'/').encode(),b'')
    dest=OUT/'pieces'/(name+'.patch.gz')
    with gzip.open(dest,'wb') as f:f.write(patch)
    rows.append({'file':str(dest.relative_to(OUT)),'kind':'reconstructed ordinary diff; original commit object unavailable',
                 'sha256':digest(dest),'baseManifest':'base-repro/source-manifest.json'})
save(OUT/'pieces/inherited-export.json',rows)
print(rows)
