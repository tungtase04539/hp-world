"""Conform the repaired head pixels onto the certified C decoder output."""
import hashlib
import json
import shutil
import subprocess
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

cv2.setNumThreads(1)
cv2.ocl.setUseOpenCL(False)

WORK = Path('E/repair').resolve()
JOBS = Path.home() / 'hp-world-work/jobs-out'
FF = str(JOBS/'PROMO_SHARED/bin/ffmpeg')
PROBE = str(JOBS/'PROMO_SHARED/bin/ffprobe')
STEM = 'hen_tap2_picture_1080x1920.mp4'
PARENT = JOBS/'HENEP2C'/STEM
PARENT_SHA = 'bf2e32d3d636db95dad74319a705873b4d88ce7a01bb5b5684c2cb591d07884c'
DEST = JOBS/'HENEP2D'
TOTAL = 4221
W, H = 1080, 1920
SIZE = W*H*3//2
BASE_ARGS = [FF, '-nostdin', '-hide_banner', '-loglevel', 'error', '-xerror', '-y',
             '-threads', '4', '-filter_threads', '2']


def digest(data):
    return hashlib.sha256(data).hexdigest()


def file_digest(path):
    result = hashlib.sha256()
    with path.open('rb') as source:
        for block in iter(lambda: source.read(1024 * 1024), b''):
            result.update(block)
    return result.hexdigest()


def framehash(file):
    text = subprocess.check_output(BASE_ARGS + ['-i', str(file), '-map', '0:v:0', '-vsync', '0',
        '-c:v', 'rawvideo', '-threads:v', '2', '-pix_fmt', 'yuv420p', '-f', 'framehash', '-hash', 'sha256', '-'])
    return [line.split(b',')[-1].strip().decode() for line in text.splitlines() if line and not line.startswith(b'#')]


def apply_tile(frame, row):
    x,y,w,h = row['rect']
    tile = np.array(Image.open(WORK/'render'/f"{row['frame']}.png").convert('RGBA'), 'float32')
    if tile.shape != (h,w,4):
        raise ValueError('Tile geometry')
    # Extend to the MPEG chroma lattice. Luma and the two chroma planes are
    # otherwise kept in their original limited-range 8-bit representation.
    x0,y0 = x & ~1, y & ~1
    x1,y1 = (x+w+1)&~1, (y+h+1)&~1
    tile = np.pad(tile, ((y-y0,y1-y-h), (x-x0,x1-x-w), (0,0)))
    r,g,b,a = tile.transpose(2,0,1)
    a = a/255
    luma = .2126*r+.7152*g+.0722*b
    def avg(block):
        height,width = block.shape
        return block.reshape(height//2,2,width//2,2).mean(axis=(1,3))
    size=W*H
    channels = [frame[:size].reshape(H,W)[y0:y1,x0:x1],
                frame[size:size+size//4].reshape(H//2,W//2)[y0//2:y1//2,x0//2:x1//2],
                frame[size+size//4:].reshape(H//2,W//2)[y0//2:y1//2,x0//2:x1//2]]
    coverage=avg(a)
    changes=[]
    for i,(old,new) in enumerate(zip(channels,(
            16+219/255*luma, 128+112/(255*(1-.0722))*(b-luma), 128+112/(255*(1-.2126))*(r-luma)))):
        dst = (1-(coverage if i else a))*old+(avg(a*new) if i else a*new)
        changes.append(np.uint8(np.rint(np.clip(dst,0,255))))
    # A barely visible difference in the rerender is not a reason to replace a
    # healthy wide frame. Require a connected visible defect on the head matte.
    if row['frame']>=3742 and row['frame']<3931:
        delta=np.abs(changes[0].astype('int16')-channels[0])
        _,_,stats,_=cv2.connectedComponentsWithStats((delta>=9).astype('uint8'))
        if not any(stats[1:,cv2.CC_STAT_AREA]>=3):
            return None
    # Independently localise actual differences, including chroma support.
    difference = channels[0]!=changes[0]
    for before,after in zip(channels[1:],changes[1:]):
        difference |= (before!=after).repeat(2,axis=0).repeat(2,axis=1)
    if not difference.any():
        return None
    ys,xs=np.nonzero(difference)
    bounds=[int(x0+xs.min()),int(y0+ys.min()),int(x0+xs.max()+1),int(y0+ys.max()+1)]
    if bounds[3]>H*.70:
        raise ValueError('Caption band: '+str(bounds))
    for old,new in zip(channels,changes):
        old[:]=new
    return bounds


def finish():
    if file_digest(PARENT)!=PARENT_SHA:
        raise ValueError('Wrong C picture')
    work=WORK/'edit'
    work.mkdir(parents=True,exist_ok=True)
    rows={}
    for key in ('15','16','17'):
        rec=json.loads((WORK/'render'/f'b{key}.json').read_text())
        if [r['frame'] for r in rec['frames']]!=list(range(rec['start'],rec['end'])):
            raise ValueError('Missing stage frames')
        rows.update({r['frame']:r for r in rec['frames']})
    movie=work/STEM
    # A single AVC configuration lets both VideoToolbox and browser players
    # seek to any frame. Lossless coding preserves every untouched YUV sample.
    source=BASE_ARGS+['-i',str(PARENT),'-map','0:v:0','-vsync','0','-threads:v','2',
                      '-pix_fmt','yuv420p','-f','rawvideo','-']
    encode=BASE_ARGS+['-f','rawvideo','-pix_fmt','yuv420p','-s:v','1080x1920','-framerate','30','-i','-',
        '-an','-vf','setsar=1','-threads:v','4','-c:v','libx264','-preset','fast','-crf','0','-g','60',
        '-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-color_range','tv',
        '-video_track_timescale','15360','-movflags','+faststart',str(movie)]
    before,expected,bounds=[],[],{}
    with subprocess.Popen(source,stdout=subprocess.PIPE) as reader, subprocess.Popen(encode,stdin=subprocess.PIPE) as writer:
        try:
            for f in range(TOTAL):
                buf=bytearray(reader.stdout.read(SIZE))
                if len(buf)!=SIZE:
                    raise ValueError(f'Incomplete source frame {f}')
                before.append(digest(buf))
                if f in rows:
                    box=apply_tile(np.frombuffer(buf,'uint8'),rows[f])
                    if box:
                        bounds[f]=box
                expected.append(digest(buf) if f in bounds else before[-1])
                writer.stdin.write(buf)
            if reader.stdout.read(1):
                raise ValueError('Extra source frames')
        finally:
            writer.stdin.close()
            reader.stdout.close()
        if reader.wait() or writer.wait():
            raise ValueError('Lossless encode')
    after=framehash(movie)
    if after!=expected:
        raise ValueError('Decoded frame mismatch '+str(next((i for i,(a,b) in enumerate(zip(after,expected)) if a!=b),len(after))))
    info=json.loads(subprocess.check_output([PROBE,'-v','error','-show_streams','-show_entries',
        'packet=pts,duration','-show_packets','-of','json',str(movie)]))
    stream,=info['streams']
    wanted=dict(codec_name='h264',width=W,height=H,pix_fmt='yuv420p',color_space='bt709',r_frame_rate='30/1',
                avg_frame_rate='30/1',time_base='1/15360',nb_frames=str(TOTAL),
                sample_aspect_ratio='1:1',display_aspect_ratio='9:16')
    if any(stream.get(k)!=v for k,v in wanted.items()):
        raise ValueError('Stream format '+str({k:stream.get(k) for k in wanted}))
    packets=sorted(info['packets'],key=lambda p:int(p['pts']))
    if len(packets)!=TOTAL or any(int(p['pts'])!=i*512 or int(p['duration'])!=512 for i,p in enumerate(packets)):
        raise ValueError('Packet timing')
    docs=DEST/'docs'
    docs.mkdir(parents=True,exist_ok=True)
    table=docs/'HENEP2D_FRAME_SHA256.tsv'
    with table.open('w') as out:
        out.write('frame\tC_yuv420p_sha256\tD_yuv420p_sha256\tchanged\tx0\ty0\tx1_exclusive\ty1_exclusive\n')
        for f,(a,b) in enumerate(zip(before,after)):
            if (f in bounds)!=(a!=b):
                raise ValueError('Difference map')
            box='\t'.join(map(str,bounds[f])) if f in bounds else '\t\t\t'
            out.write(f'{f}\t{a}\t{b}\t{int(a!=b)}\t{box}\n')
    (work/'bounds.json').write_text(json.dumps(bounds))
    picture_hash=file_digest(movie)
    (work/'conform.json').write_text(json.dumps({
        'source':PARENT_SHA, 'picture':picture_hash, 'frames':digest(table.read_bytes()),
        'records':{k:digest((WORK/'render'/f'b{k}.json').read_bytes()) for k in ('15','16','17')}
    }))
    tmp=DEST/(STEM+'.partial')
    shutil.copyfile(movie,tmp)
    tmp.replace(DEST/STEM)
    print(f'{TOTAL} frames, {len(bounds)} changed, {TOTAL-len(bounds)} identical. {picture_hash}',flush=True)


if __name__=='__main__':
    finish()
