"""Export a complete independent Git tree for whole-suite validation."""
from common import *
import argparse,io,zipfile,subprocess
p=argparse.ArgumentParser();p.add_argument('destination');p.add_argument('--revision',default='HEAD');a=p.parse_args()
target=Path(a.destination);assert not target.exists();target.mkdir()
revision=subprocess.check_output(['git','rev-parse',a.revision],cwd=ROOT,text=True).strip()
archive=subprocess.check_output(['git','archive','--format=zip',revision],cwd=ROOT)
with zipfile.ZipFile(io.BytesIO(archive)) as z:
    z.extractall(target)
    for entry in z.infolist():
        path=target/entry.filename
        if path.is_file():os.chmod(path,(entry.external_attr>>16)&0o777 or 0o644)
subprocess.run(['git','init','-q'],cwd=target,check=True)
subprocess.run(['git','add','.'],cwd=target,check=True)
subprocess.run(['git','-c','user.name=CD10 validation','-c','user.email=cd10@local','commit','-qm','Isolated validation source '+revision],cwd=target,check=True)
save(OUT/'continuation'/(target.name+'-selection.json'),{'commit':revision,'testCopy':str(target),
    'runtime':{str(p.relative_to(target)):digest(p) for p in (target/'js').rglob('*.js')}})
print(target)
