from pathlib import Path
from PIL import Image, ImageDraw
import json

out = Path('C:/Users/Admin/hp-world-work/phaseD/fix-ride-ref/after')
views = ['top', 'side', 'front', 'rear']
rows = [(q,g,s) for q in ['full','lite'] for g in ['male','female'] for s in ['idle','moving','turn','pillion']]
sheet = Image.new('RGB',(1280, len(rows)*166),(240,243,247))
d = ImageDraw.Draw(sheet)
for row,(quality,gender,state) in enumerate(rows):
    y=row*166
    d.text((4,y+2), f'{quality} / {gender} / {state}    BEFORE (left 4) | AFTER (right 4)', fill='black')
    for col,(phase,view) in enumerate((p,v) for p in ['before','after'] for v in views):
        p=out/f'{phase}_{quality}_{gender}_{state}_{view}.png'
        if p.exists():
            im=Image.open(p).convert('RGB'); im.thumbnail((158,138));sheet.paste(im,(col*160,y+25))
        d.text((col*160+4,y+14),view,fill='black')
sheet.save(out/'fixride_quickview.jpg',quality=92)
outfits = ['phuong_do','hai_dang','long_van','anh_trang_bien','pho_cang','cong_so','tet','trung_thu']
wardrobe = Image.new('RGB',(720,16*180),(240,243,247))
w = ImageDraw.Draw(wardrobe)
for row,(quality,key) in enumerate((q,k) for q in ['full','lite'] for k in outfits):
    w.text((4,row*180+2),f'{quality} / {key}',fill='black')
    for col,(gender,view) in enumerate((g,v) for g in ['male','female'] for v in ['side','front']):
        p=out/f'outfit_{quality}_{gender}_{key}_{view}.png'
        if p.exists():
            im=Image.open(p).convert('RGB');im.thumbnail((178,156));wardrobe.paste(im,(col*180,row*180+20))
wardrobe.save(out/'wardrobe_quickview.jpg',quality=92)
html='''<!doctype html><meta charset="utf-8"><title>FIX-RIDE before / after</title>
<style>body{font:16px system-ui;background:#eef1f5;margin:20px}select{font:inherit;padding:8px}#grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}img{width:100%}figure{margin:0}figcaption{padding:8px;background:white}</style>
<h1>FIX-RIDE: before / after</h1><p>Four views: top, side, front, rear. Baseline 4c29ddea; same GLB, light and camera. Pose fixtures cover stationary, speed 5 m/s, steering + lean and passenger; game_*.png adds the running game check. <a href="wardrobe_quickview.jpg">All 8 outfits, male/female, full/lite</a>.</p>
<select id=q><option>full</option><option>lite</option></select><select id=g><option>male</option><option>female</option></select><select id=s><option>idle</option><option>moving</option><option>turn</option><option>pillion</option></select><p id=measurement></p><div id=grid></div>
<script>const data=DATA;function show(){grid.innerHTML='';for(const p of ['before','after'])for(const v of ['top','side','front','rear'])grid.innerHTML+=`<figure><figcaption>${p}: ${v}</figcaption><a href="${p}_${q.value}_${g.value}_${s.value}_${v}.png"><img src="${p}_${q.value}_${g.value}_${s.value}_${v}.png"></a></figure>`;let r=data[q.value]?.results[g.value+'_'+s.value];measurement.textContent=r?`After: palm errors ${r.palmCm.map(v=>v.toFixed(3)).join(' / ')} cm; hip heading ${r.hipDegrees.toFixed(3)} degrees; JS errors ${data[q.value].errors.length}`:'';}for(const e of [q,g,s])e.onchange=show;show();</script>'''
data={q:json.loads((out/f'after_{q}.json').read_text()) for q in ['full','lite']}
(out/'quick_review.html').write_text(html.replace('DATA',json.dumps(data)),encoding='utf-8')
print('Saved quick_review.html and fixride_quickview.jpg')
