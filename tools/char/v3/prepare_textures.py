"""Prepare this run's retained GPT outputs; originals remain untouched."""
from pathlib import Path
from PIL import Image
import argparse, json, shutil

p=argparse.ArgumentParser(); p.add_argument('directory'); a=p.parse_args()
r=Path(a.directory)
for name in ('male','female','hair'):
    files=sorted(r.glob('*-'+name+'-0.png'))
    if not files: raise FileNotFoundError('No original GPT output for '+name)
    source=files[-1]
    if name=='hair':
        im=Image.open(source)
        if im.mode!='RGBA' or im.getchannel('A').getextrema()[0]==255:
            raise ValueError('Hair needs true transparent alpha')
        # Calibrated single-clump crop for the retained 1024-square output.
        im.crop((240,0,735,1024)).save(r/'hair.png')
    else:
        shutil.copyfile(source,r/(name+'.png'))
        values=dict(source_top=.11,source_chin=.667 if name=='male' else .685,
                    front_center=.255 if name=='male' else .25,front_width=.40,
                    profile_center=.75,profile_width=.47,profile_nose_left=False)
        (r/(name+'.json')).write_text(json.dumps(values,indent=2),encoding='utf8')
