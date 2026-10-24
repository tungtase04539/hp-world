"""Make requested review JPG and labelled MP4s from actual Blender frames."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import subprocess,json,shutil
ROOT=Path('C:/Users/Admin/hp-world-work/char/n2');OUT=ROOT.parent
font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',22);small=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',18)
methods=[('N1','N1 goc'),('B_raw','B: Retexture raw'),('B','B: khoi phuc dau/tay'),('C','C: lop ao roi + rig N1')]
if __name__=='__main__':
 import sys
 if len(sys.argv)>1 and sys.argv[1]=='compare':
  w=4*440;heights=[610,610,610,440]*2;im=Image.new('RGB',(w,sum(heights)+105),(28,30,34));d=ImageDraw.Draw(im)
  d.text((18,14),'N2 / PHUONG DO — same camera, lighting, N1 body and skeleton',font=font,fill='white');d.text((18,50),'B raw shows AI repaint; B restores original identity; C adds fitted garment geometry.',font=small,fill=(220,210,180))
  y=105
  for sex in ['male','female']:
   for view in ['front','q34','back','face']:
    ch=440 if view=='face' else 610
    for k,(method,label) in enumerate(methods):
     pic=Image.open(ROOT/'render'/f'{sex}_{method}'/f'{view}.png').convert('RGB');pic.thumbnail((430,ch-55));x=k*440+(440-pic.width)//2;im.paste(pic,(x,y+40));d.text((k*440+12,y+8),f'{sex} / {view} / {label}',font=small,fill='white')
    y+=ch
  im.save(OUT/'n2_pilot_compare.jpg',quality=93)
  print(OUT/'n2_pilot_compare.jpg')
 else:
  sources={}
  for sex,cid in [('male','Nam'),('female','Nu')]:
   folder=ROOT/'render'/(f'{sex}_C_cpu' if sex=='female' and '--cpu-female' in sys.argv else f'{sex}_C');sources[sex]={'folder':str(folder),'renderer':'Cycles CPU 4 samples' if folder.name.endswith('_cpu') else 'Eevee GPU'};summary=json.loads((folder/'motion.json').read_text());frames=folder/'labelled';frames.mkdir(exist_ok=True)
   for i,clip in enumerate(summary['clips']):
    for j in range(20):
     pic=Image.open(folder/f'anim_{i:02d}_{j:03d}.png').convert('RGB');pic=pic.resize((480,720),Image.Resampling.LANCZOS);d=ImageDraw.Draw(pic);d.rectangle((0,0,480,54),fill=(20,20,24));d.text((12,8),f'{cid} | {i+1}/10 | {clip["name"]}',font=font,fill='white');pic.save(frames/f'{i*20+j:04d}.jpg',quality=93)
   output=OUT/f'n2_PhuongDo_{cid}_dong_tac.mp4'
   subprocess.run(['ffmpeg','-y','-loglevel','error','-framerate','10','-i',str(frames/'%04d.jpg'),'-c:v','libx264','-pix_fmt','yuv420p','-crf','19','-movflags','+faststart',str(output)],check=True)
   print(output)

  (ROOT/'video_sources.json').write_text(json.dumps(sources,indent=2))
  combined=OUT/'n2_PhuongDo_dong_tac.mp4'
  subprocess.run(['ffmpeg','-y','-loglevel','error','-i',str(OUT/'n2_PhuongDo_Nam_dong_tac.mp4'),'-i',str(OUT/'n2_PhuongDo_Nu_dong_tac.mp4'),'-filter_complex','hstack=inputs=2','-c:v','libx264','-pix_fmt','yuv420p','-crf','19','-movflags','+faststart',str(combined)],check=True)
  print(combined)
