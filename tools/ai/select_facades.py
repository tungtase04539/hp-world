"""Persist the manually reviewed architectural selection and crop coordinates."""
from pathlib import Path
import json,shutil
R=Path('C:/Users/Admin/hp-world-work/imga')
choices=[
 ('U_SLIDE0','concrete_00',None,[(.15,.35,.64,.77),(.72,.30,.84,.61)]),
 ('U_SLIDE1','concrete_09',None,[(.14,.45,.65,.87)]),
 ('U_BALC0','tube_00',(0,0,1024,560),[(.20,.22,.80,.65)]),
 ('U_BALC1','tube_08',(0,0,1024,560),[(.20,.22,.80,.65)]),
 ('U_CAGE','apartments_01',None,[(.18,.29,.81,.63)]),
 ('U_LOG','apartments_00',None,[(.20,.22,.80,.60)]),
 ('U_SHUT0','colonial_00',(0,0,1024,890),[]),
 ('U_SHUT1','colonial_06',(0,0,1024,890),[]),
 ('U_ARCH','old_09',(0,0,1024,560),[]),
 ('U_BALU','apartments_06',None,[]),
 ('U_KTT0','apartments_03',None,[(.17,.3,.8,.60)]),
 ('U_LOUV_RAIL','tube_07',(0,0,1024,560),[]),
 ('U_FRENCH','colonial_10',(0,0,1024,900),[]),
 ('U_LOUV_TUBE','old_07',None,[]),
 ('U_RIB','glass_03',(0,0,1024,500),[(.14,.18,.86,.85)]),
 ('U_VILLA','colonial_04',(0,0,1024,900),[]),
 ('U_CIVIC','concrete_10',None,[(.16,.40,.64,.86)]),
 ('U_COL0','colonial_09',(0,0,1024,900),[]),
 ('U_COL1','colonial_07',(0,0,1024,900),[]),
 ('U_NEO','colonial_01',(0,0,1024,940),[]),
 ('U_TEN','apartments_11',None,[(.14,.33,.82,.58)]),
 ('U_CURT2','glass_09',(0,0,1024,500),[(.15,.17,.86,.87)]),
 ('U_CURT3','glass_11',(0,0,1024,510),[(.17,.18,.83,.87)]),
 ('U_ACP','glass_10',(0,0,1024,990),[(.16,.35,.83,.9)]),
 ('U_TOWER','tube_09',(0,0,1024,560),[(.20,.25,.81,.65)]),
 ('U_HOTEL','glass_05',(0,0,1024,500),[(.18,.20,.82,.87)]),
 ('U_COL2','colonial_08',(0,0,1024,900),[]),
 ('U_VILLA2','colonial_11',(0,0,1024,900),[]),
 ('U_ARCH_LOUV','old_05',(0,0,1024,540),[]),
]
review=dict(selected=[dict(cell=n,file=f'batch-A/{s}-0.png',crop=c,glass=g) for n,s,c,g in choices],rejected=[dict(file=f'batch-A/shop_{i:02}-0.png',reason='closed gate instead of requested open shop') for i in range(12)],checks='All 96 images visually inspected in four 24-image sheets: no legible text, logos, or skewed facade axes. Repeated upper/ground floors cropped separately. Shallow moulding shadows retained; directional deep shadows excluded by selection. Shop replacements retained in final source pool; runtime shop signs/opening geometry remain procedural.')
final=R/'final-A'; final.mkdir(exist_ok=True)
for f in (R/'batch-A').glob('*-0.png'):
 if not f.name.startswith('shop_'):shutil.copy2(f,final/f.name)
for i in range(12):
 f=list((R/'replacements-A').glob(f'*-shop_open_{i:02}-0.png'))
 if len(f)==1:
  shutil.copy2(f[0],final/f'shop_{i:02}-0.png')
  review['rejected'][i]['replacement']=str(f[0].relative_to(R))
review['accepted_sources']=len(list(final.glob('*.png')))
assert review['accepted_sources']==96 and all('replacement' in r for r in review['rejected']),'Finish and review all 12 shop replacements first'
(R/'A_review.json').write_text(json.dumps(review,indent=2)+'\n',encoding='utf8')
