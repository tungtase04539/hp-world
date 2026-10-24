"""Owner-approved concept crops, no image generation or invented turnaround views."""
from pathlib import Path
from PIL import Image
import shutil,json,hashlib
root=Path('C:/Users/Admin/hp-world-work/char/n2');root.mkdir(parents=True,exist_ok=True)
assert shutil.disk_usage('C:/').free>45*1024**3,'C: must retain >45 GiB before asset work'
source=Path('C:/Users/Admin/hp-world-work/imgb/final/phuong_do-0.png');im=Image.open(source);assert im.size==(1536,1024)
boxes={'male':[235,0,495,500],'female':[140,505,585,1024]}
for sex,box in boxes.items():im.crop(box).save(root/f'{sex}_reference.png')
(root/'reference_crops.json').write_text(json.dumps({'source':str(source),'boxes':boxes,'image_generation_usd':0},indent=2))

source_dir=root/'source';source_dir.mkdir(exist_ok=True);manifest=[]
for sex,cid in [('male','Nam'),('female','Nu')]:
 target=source_dir/f'N1_{cid}.glb'
 if not target.exists():shutil.copyfile(Path('C:/Users/Admin/hp-world-work/meshy/web/full')/target.name,target)
 manifest.append({'sex':sex,'file':str(target),'bytes':target.stat().st_size,'sha256':hashlib.sha256(target.read_bytes()).hexdigest()})
(source_dir/'manifest.json').write_text(json.dumps(manifest,indent=2))
