"""Approved front concept crops only; no image generation or portrait replacement."""
from pathlib import Path
from PIL import Image
import json, hashlib, shutil
ROOT=Path('C:/Users/Admin/hp-world-work/char/n2_b2')
assert shutil.disk_usage('C:/').free>45*1024**3
out=ROOT/'references';out.mkdir(parents=True,exist_ok=True)
rows=[]
for file in sorted(Path('C:/Users/Admin/hp-world-work/imgb/final').glob('*.png')):
    outfit=file.stem.removesuffix('-0');im=Image.open(file);assert im.size==(1536,1024)
    for sex,box in [('male',(140,0,590,505)),('female',(100,505,615,1024))]:
        target=out/f'{outfit}_{sex}.png';im.crop(box).save(target)
        rows.append(dict(outfit=outfit,sex=sex,source=str(file),source_sha256=hashlib.sha256(file.read_bytes()).hexdigest(),box=box,file=str(target)))
(ROOT/'reference_crops.json').write_text(json.dumps(rows,indent=2),encoding='utf-8')
print(f'{len(rows)} approved reference crops; image spend $0')
