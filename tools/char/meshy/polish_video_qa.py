"""Verify rebuilt MP4s against rendered clip frame counts; decode CPU contact sheets."""
import json,subprocess,sys
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
ROOT=Path('C:/Users/Admin/hp-world-work/meshy/video')
BIN=Path('C:/Users/Admin/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-8.1.1-full_build/bin')
OUT=ROOT/'qa_polish';OUT.mkdir(exist_ok=True)
report={};allshots=[]
font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',20)
characters=sys.argv[1:] or ['Nam','Nu']
assert all(c in ['Nam','Nu'] for c in characters)
for cid in characters:
 video=ROOT/f'N1_{cid}_dong_tac.mp4';summary=json.loads((ROOT/f'frames_{cid}/render_summary.json').read_text());assert summary['fps']==30 and len(summary['clips'])==10
 fitted={}
 for clip in summary['clips']:
  if clip['name'] not in ['Wave','WalkHappy']:continue
  fit=clip['fit'];assert fit['frames_measured']==clip['end']-clip['start']+1
  low,high=fit['projected_bounds'];assert low[0]>=.08 and high[0]<=.92 and low[1]>=.08 and high[1]<=.87
  fitted[clip['name']]=fit
 assert len(fitted)==2
 meta=json.loads(subprocess.check_output([str(BIN/'ffprobe.exe'),'-v','error','-show_streams','-show_format','-of','json',str(video)]));stream=next(s for s in meta['streams'] if s['codec_type']=='video')
 assert stream['codec_name']=='h264' and (stream['width'],stream['height'])==(720,1080) and stream['r_frame_rate']=='30/1'
 segments=[];time=0
 for directory in sorted((ROOT/f'frames_{cid}').iterdir()):
  if not directory.is_dir():continue
  action=directory.name.split('_',1)[1];frames=len(list(directory.glob('*.png')));assert frames>0
  loops={'Walk':2,'Run':4}.get(action,1);duration=frames*loops/30
  label=(ROOT/f'label_{cid}_{action}.txt').read_text(encoding='utf-8');assert label.strip()
  sample=time+duration*.5;dest=OUT/f'{cid}_{action}.jpg';subprocess.run([str(BIN/'ffmpeg.exe'),'-y','-loglevel','error','-ss',str(sample),'-i',str(video),'-frames:v','1','-q:v','2',str(dest)],check=True)
  segments.append(dict(action=action,png_frames=frames,loops=loops,start=time,duration=duration,sample=sample,label=label));time+=duration;allshots.append((cid,action,dest))
 assert len(segments)==10 and abs(float(meta['format']['duration'])-time)<.05
 report[cid]={'video':str(video),'duration':float(meta['format']['duration']),'expected_duration':time,'codec':'h264','resolution':[720,1080],'fps':30,'fitted_clips':fitted,'segments':segments}
canvas=Image.new('RGB',(5*288,4*472),(35,38,43));draw=ImageDraw.Draw(canvas)
for i,(cid,action,file) in enumerate(allshots):
 x=(i%5)*288;y=(i//5)*472;draw.text((x+8,y+5),f'{cid} / {action}',font=font,fill='white');canvas.paste(Image.open(file).resize((288,432),Image.Resampling.LANCZOS),(x,y+36))
canvas.save(OUT/'decoded_contact.jpg',quality=91);(OUT/'video_validation.json').write_text(json.dumps(report,indent=2,ensure_ascii=False),encoding='utf-8');print(json.dumps({cid:{k:v for k,v in r.items() if k!='segments'} for cid,r in report.items()}))
