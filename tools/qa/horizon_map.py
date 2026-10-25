"""Internal geographic reference: independent OSM centerlines over ESA WorldCover.
No commercial imagery. Output stays outside the code tree.
"""
import argparse,pathlib,json,math
from PIL import Image,ImageDraw,ImageFont
import numpy as np
p=argparse.ArgumentParser();p.add_argument('--out',required=True);a=p.parse_args()
root=pathlib.Path(__file__).resolve().parents[2];src=root.parent/'horizon-source'
ux=111320*math.cos(math.radians(20.8575))
classes=np.array(Image.open(src/'cover.png'))
palette={10:(65,99,57),20:(104,121,68),30:(118,139,76),40:(142,151,89),50:(156,151,139),60:(159,146,111),70:(210,210,210),80:(62,104,112),90:(92,122,85),95:(68,110,75),100:(135,139,98)}
rgb=np.zeros((*classes.shape,3),dtype='u1')
for k,c in palette.items():rgb[classes==k]=c
reference=Image.fromarray(rgb);draw=ImageDraw.Draw(reference)
font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',28)
def xy(lon,lat):return (((lon-106.68182)*ux+30000)/20,(-(lat-20.8575)*110574+15000)/20)
seen=set();anchors=[]
for file in ['osm_rivers.json','osm_roads_region.json','osm_lm_geom.json']:
    data=json.loads((pathlib.Path('C:/Users/Admin/hp-world/tools')/file).read_text(encoding='utf8'))
    for item in data['elements']:
        name=item.get('tags',{}).get('name','');geom=item.get('geometry',[])
        if len(geom)<2:continue
        pts=[xy(v['lon'],v['lat']) for v in geom]
        isriver=file=='osm_rivers.json';draw.line(pts,fill=(40,195,230) if isriver else (230,208,146),width=2)
        if any(v in name.lower() for v in ['cấm','lạch tray','tam bạc','bạch đằng','tân vũ','bính','hoàng văn thụ']):
            x,y=pts[len(pts)//2]
            if name not in seen and 1160<x<4000 and 400<y<2100:
                seen.add(name);draw.text((x,y),name,font=font,fill='white',stroke_width=2,stroke_fill='black');anchors.append(dict(name=name,lon=geom[len(pts)//2]['lon'],lat=geom[len(pts)//2]['lat']))
draw.ellipse((1492,742,1508,758),fill='red');draw.text((1510,750),'Nhà hát lớn / origin',font=font,fill='white',stroke_width=2,stroke_fill='black')
# WORLD crop, plus a modest context margin.
box=(1050,350,4000,2100)
left=reference.crop(box).resize((1180,700));right=Image.open(root/'assets/horizon/land.png').convert('RGB').crop(box).resize((1180,700))
canvas=Image.new('RGB',(2360,740),'#17212a');canvas.paste(left,(0,40));canvas.paste(right,(1180,40));d=ImageDraw.Draw(canvas)
d.text((10,8),'REFERENCE: ESA WorldCover 2021 + independent OSM lines',fill='white',font=font)
d.text((1190,8),'BAKED: Overture roofs + roads + WorldCover',fill='white',font=font)
target=pathlib.Path(a.out);target.parent.mkdir(parents=True,exist_ok=True);canvas.save(target,quality=92)
target.with_suffix('.json').write_text(json.dumps(anchors,ensure_ascii=False,indent=2),encoding='utf8')
