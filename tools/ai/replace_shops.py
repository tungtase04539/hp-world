"""Replace rejected closed shop bays using the existing budgeted Images CLI."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import subprocess,json
R=Path('C:/Users/Admin/hp-world-work/imga'); D=R/'replacements-A';D.mkdir(exist_ok=True)
rows=[]
for i in range(12):
 color=['ivory','pale blue','ochre','light grey','pale mint','sand'][i%6]
 p=f'Original invented Vietnamese Hai Phong shop floor texture module, flat strictly orthographic front elevation, only ONE floor, full rectangular image filled edge to edge with the facade. {color} plaster side piers and blank unlettered fascia above. One large COMPLETELY OPEN rectangular wall aperture, a clear view into an EMPTY dim tiled interior. The rolling shutter is FULLY RAISED AND INVISIBLE above the fascia. Folding gates are fully retracted OUTSIDE the aperture. NO closed gates, NO closed doors, NO shutter covering any of the opening. Open shop, not a closed storefront. Uniform soft diffuse illumination, no perspective, no side walls, no exterior objects, no people, no plants, no cars, no sky, no ground outside, absolutely NO text, numbers, logos or watermark. Original design variation {i+1}, plain practical finish.'
 f=D/f'shop_open_{i:02}.txt';f.write_text(p,encoding='utf8');rows.append((i,f))
def run(row):
 i,f=row
 existing=list(D.glob(f'*-shop_open_{i:02}-0.png'))
 if len(existing)==1:return dict(id=i,ok=True,skipped=True)
 if existing:raise RuntimeError('Multiple outputs require manual review: '+str(i))
 r=subprocess.run(['node','tools/ai/oa_image.mjs','--prompt-file',str(f),'--size','1024x1024','--quality','medium','--out',str(D),'--tag',f'shop_open_{i:02}','--cap','200'],capture_output=True,text=True)
 (D/f'shop_open_{i:02}.log').write_text(r.stdout+r.stderr,encoding='utf8')
 return dict(id=i,ok=r.returncode==0)
with ThreadPoolExecutor(max_workers=4) as pool:
 for r in pool.map(run,rows):print(json.dumps(r),flush=True)
