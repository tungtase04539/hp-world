"""Restore Hến from the photographed F performance in G's screen and depth coordinates."""
from pathlib import Path
from functools import lru_cache
from contextlib import contextmanager
import argparse
import gzip
import hashlib
import json
import subprocess

import cv2 as cv
import numpy as np

cv.setNumThreads(2)
cv.ocl.setUseOpenCL(False)
W, H = 1080, 1920
ROOT = Path.home() / 'hp-world-work'
FILM = 'hen_tap3_picture_1080x1920.mp4'
JOBS = ROOT / 'jobs-out'
FF = str(JOBS / 'PROMO_SHARED/bin/ffmpeg')
F_TAKES = ROOT / 'promo/hen/ep3/src/HENEP3F_takes'
ACTOR = ROOT / 'promo/hen/ep3/src/HENEP2D_actor'
WORK = Path('E/ep3')
PARENT = JOBS / 'HENEP3' / FILM
G = JOBS / 'HENEP3G' / FILM
SOURCE = WORK / 'source-sets'
SETS = WORK / 'g-sets'
PHOTOS = WORK / 'photos'
TAKES = WORK / 'restored'
NAMES = ['arrival','children','grand','scratch','trapped','bread','stepBite','turn','wave','realize',
         'wait','smile','together','lane','watch','farewell']
# These three cast calls put Hến behind the camera or outside its field.
OFFSCREEN = {'grand','smile','watch'}
APPROVED = 'fdcf8f1c90ec011533874f235ba423bff9ef576b9bbaf679a1f6901f9e3315e0'


def verify(file, digest):
    h = hashlib.sha256()
    with file.open('rb') as stream:
        for chunk in iter(lambda: stream.read(2**20), b''):
            h.update(chunk)
    if h.hexdigest() != digest:
        raise ValueError(f'Sai nguồn {file.name}')


@lru_cache(80)
def record(path):
    with gzip.open(path, 'rt') as stream:
        return json.load(stream)


def rows(root, name):
    return record(root/name/'take.json.gz')['frames']


def rgbfile(path, alpha=False):
    im = cv.imread(str(path), cv.IMREAD_UNCHANGED if alpha else cv.IMREAD_COLOR)
    if im is None:
        raise ValueError(f'Thiếu {path}')
    return cv.cvtColor(im, cv.COLOR_BGRA2RGBA if alpha else cv.COLOR_BGR2RGB)


def save_rgba(path, image):
    if not cv.imwrite(str(path), cv.cvtColor(image, cv.COLOR_RGBA2BGRA), [cv.IMWRITE_PNG_COMPRESSION, 2]):
        raise IOError(path)


@contextmanager
def decode(file, start, count):
    args = [FF,'-nostdin','-v','error','-xerror','-threads','3','-ss',str(max(0,(start-.1)/30)),
            '-i',str(file),'-frames:v',str(count),'-an','-filter_threads','2','-vf',
            'scale=in_color_matrix=bt709:flags=accurate_rnd+full_chroma_int','-pix_fmt','rgb24','-f','rawvideo','-']
    proc = subprocess.Popen(args, stdout=subprocess.PIPE)
    def frames():
        for _ in range(count):
            data = proc.stdout.read(W*H*3)
            if len(data) != W*H*3:
                raise ValueError(f'Khung thiếu ở {file}')
            yield np.frombuffer(data,'uint8').reshape(H,W,3)
    try:
        yield frames()
    except BaseException:
        proc.stdout.close();proc.wait()
        raise
    finally:
        was_open=not proc.stdout.closed
        proc.stdout.close()
        if proc.wait() and was_open:
            raise ValueError(f'Giải mã {file}')


def shift(x,y):
    return np.array([[1.,0.,x],[0.,1.,y],[0.,0.,1.]])


def warp(src, matrix, size, interpolation=cv.INTER_LINEAR):
    return cv.warpPerspective(src, matrix, size, flags=interpolation, borderMode=cv.BORDER_CONSTANT)


def mat(quad):
    # Metres on the camera-facing plane -> native pixels, including the moving editorial gate.
    return cv.getPerspectiveTransform(np.float32([[-.5,0],[.5,0],[.5,1.68],[-.5,1.68]]),np.float32(quad))


def saturation(rgb, value):
    y = rgb.astype('float32') @ np.float32([.2126,.7152,.0722])
    return np.uint8(np.clip(y[:,:,None]+value*(rgb-y[:,:,None]),0,255)+.5)


def foreground(photo, plate, rect, quad, name, f):
    x,y,w,h = rect
    if name in ('wait','smile'):
        plate = saturation(plate,.84)
    # Fit the foreground to both the photographed colour and a nearby clean-set
    # pixel. The local search accommodates the one-pixel shimmer of the old trees.
    diff=np.max(cv.absdiff(photo,plate),axis=2)
    for dx,dy in [(-2,0),(2,0),(0,-2),(0,2)]:
        other=np.roll(plate,(dy,dx),axis=(0,1))
        diff=np.minimum(diff,np.max(cv.absdiff(photo,other),axis=2))
    yy,xx=np.indices((h,w),dtype='float32')
    inv=np.linalg.inv(mat(quad))@shift(x,y)
    denom=inv[2,0]*xx+inv[2,1]*yy+inv[2,2]
    side=(inv[0,0]*xx+inv[0,1]*yy+inv[0,2])/denom
    ht=(inv[1,0]*xx+inv[1,1]*yy+inv[1,2])/denom
    width=np.interp(ht,[-.1,.12,.70,1.21,1.40,1.78],[.31,.34,.38,.52,.40,.28])
    if name=='scratch':
        width=np.maximum(width,.59)
    allowed=(np.abs(side)<width)&(ht>-.07)&(ht<1.82)&(yy+y<1341)
    r,g,b=photo.transpose(2,0,1).astype('int16')
    green=(g>r*1.015)&(g>b*1.19)&(g>28)
    red=(r>60)&(r>1.72*g+8)&(r>1.6*b+8)&(ht>1.28)&(np.abs(side)<.25)&allowed
    red=cv.morphologyEx(np.uint8(red),cv.MORPH_OPEN,np.ones((3,3),'uint8'))
    if red.any():
        _,_,red_stats,_=cv.connectedComponentsWithStats(red)
        cap=red_stats[1+np.argmax(red_stats[1:,cv.CC_STAT_AREA])]
        if cap[cv.CC_STAT_AREA]>16:
            high=cap[cv.CC_STAT_TOP]
            if name=='scratch':
                allowed&=(yy>=high-3)|((side<-.01)&(yy>high-.16*(quad[0][1]-quad[3][1])))
            else:
                allowed&=yy>=high-3
    # Fit at a bounded size, then restore individual hair and bill edges at the
    # native resolution from the clean-set difference.
    size=(max(1,round(w*min(1,520/max(w,h)))),max(1,round(h*min(1,520/max(w,h)))))
    small=cv.resize(photo,size,interpolation=cv.INTER_AREA)
    residual=cv.resize(diff,size,interpolation=cv.INTER_AREA)
    ok=cv.resize(np.uint8(allowed&~green),size,interpolation=cv.INTER_NEAREST)>0
    core=np.uint8((residual>19)&ok)
    core=cv.morphologyEx(core,cv.MORPH_OPEN,cv.getStructuringElement(cv.MORPH_ELLIPSE,(5,5)))
    connect=cv.morphologyEx(core,cv.MORPH_CLOSE,cv.getStructuringElement(cv.MORPH_ELLIPSE,(13,13)))
    count,lab,stats,_=cv.connectedComponentsWithStats(connect)
    if count<=1:
        return np.zeros((h,w),'uint8'),diff
    largest=stats[1:,cv.CC_STAT_AREA].max()
    keep=np.r_[False,stats[1:,cv.CC_STAT_AREA]>=max(7,largest*.018)]
    main=np.uint8(keep[lab])
    wide=cv.dilate(main,cv.getStructuringElement(cv.MORPH_ELLIPSE,(23,23)))>0
    init=np.full(core.shape,cv.GC_BGD,'uint8')
    init[wide&ok]=cv.GC_PR_BGD
    init[wide&ok&((residual>14)|(main>0))]=cv.GC_PR_FGD
    init[(core>0)&(main>0)&(residual>30)]=cv.GC_FGD
    if not (init==cv.GC_FGD).any():
        init[(core>0)&(main>0)]=cv.GC_FGD
    if not (init==cv.GC_FGD).any():
        return np.zeros((h,w),'uint8'),diff
    prior=vision_prior(name,f,size)
    if prior is not None:
        # Low-contrast black trousers against the paving and the jacket against
        # the tree can have almost the same RGB as the clean set. Vision supplies
        # their interiors. The registered difference protects hair, fingers and
        # the divided gap between the shoes.
        tight=cv.erode(prior,np.ones((3,3),'uint8'))>168
        near=cv.dilate(prior,np.ones((9,9),'uint8'))>40
        small_ht=cv.resize(ht,size,interpolation=cv.INTER_LINEAR)
        small_side=cv.resize(side,size,interpolation=cv.INTER_LINEAR)
        small_rgb=small.astype('int16')
        dark=(small_rgb.max(2)<110)&(small_rgb.max(2)-small_rgb.min(2)<43)
        feet=(small_ht<.17)&(np.abs(small_side)<.34)
        clothes=dark&((small_ht<1.30)|(np.abs(small_side)<.16))
        recover=tight&ok&(clothes|feet)&(small_ht<1.43)
        init[~near]=cv.GC_BGD
        init[(prior>85)&ok&(clothes|feet)]=cv.GC_PR_FGD
        init[recover]=cv.GC_FGD
    if not ((init&1)==1).any():
        return np.zeros((h,w),'uint8'),diff
    if not ((init&1)==0).any():
        init[0,0]=cv.GC_BGD
    bg,fg=np.zeros((1,65)),np.zeros((1,65))
    cv.setRNGSeed(412)
    cv.grabCut(small,init,None,bg,fg,2,cv.GC_INIT_WITH_MASK)
    fitted=np.uint8((init&1)*255)
    contours,hier=cv.findContours(fitted,cv.RETR_CCOMP,cv.CHAIN_APPROX_SIMPLE)
    if hier is not None:
        for idx,contour in enumerate(contours):
            if hier[0,idx,3]>=0 and cv.contourArea(contour)<max(12,.011*largest):
                cv.drawContours(fitted,contours,idx,255,cv.FILLED)
    mask=cv.resize(fitted,(w,h),interpolation=cv.INTER_LINEAR)
    narrow=cv.getStructuringElement(cv.MORPH_ELLIPSE,(5,5))
    edge=(cv.dilate(mask,narrow)>15)&(cv.erode(mask,narrow)<230)
    mask[edge]=np.uint8(255*np.clip((diff[edge].astype('float32')-3)/15,0,1))
    if prior is not None:
        near=cv.resize(cv.dilate(prior,np.ones((7,7),'uint8')),(w,h),interpolation=cv.INTER_LINEAR)
        mask[near<30]=0
    mask[~allowed|green]=0
    # Small islands left by a different pose of a tree or a passing boat never
    # contain a supported piece of costume. Retain detached shoes near the floor.
    n,lab,stats,_=cv.connectedComponentsWithStats(np.uint8(mask>75))
    if n>1:
        size=stats[1:,cv.CC_STAT_AREA]
        keep=np.r_[False,size>max(10,size.max()*.012)]
        mask[~(cv.dilate(np.uint8(keep[lab]),np.ones((3,3),'uint8'))>0)]=0
    return mask,diff


def maps_to_f(picture):
    gate=picture['gate']
    if not gate:
        return shift(0,-picture['shift'])
    sx,sy=W/gate['width'],H/gate['height']
    return np.diag([sx,sy,1])@shift(-gate['left'],-gate['top'])


def extract(name, selection=None):
    src=rows(SOURCE,name)
    f_rec=record(F_TAKES/(name+'.json.gz'))
    if f_rec['pictureSource']['sha256']!=APPROVED:
        raise ValueError(f'Sai chứng nhận bản F {name}')
    out=PHOTOS/name
    out.mkdir(parents=True,exist_ok=True)
    # G shortens 'smile' and 'turn'. Source records keep their full original lengths.
    start=src[0]['f']
    ids=range(start,src[-1]['f']+1) if selection is None else selection
    if selection is not None:
        for f in ids:
            with decode(PARENT,f,1) as orig, decode(F_TAKES/(name+'.mp4'),f-start,1) as released:
                extract_frame(name,src[f-start],f_rec['frames'][f-start],next(orig),next(released),out)
        return
    with decode(PARENT,start,len(src)) as orig, decode(F_TAKES/(name+'.mp4'),0,len(src)) as released:
        for row,meta,frame,approved in zip(src,f_rec['frames'],orig,released):
            extract_frame(name,row,meta,frame,approved,out)


def extract_frame(name,row,meta,frame,approved,out):
    f=row['f']
    if f!=meta['picture']['sourceFrame']:
        raise ValueError(f'Lệch khung bản F {f}')
    rect=row['layer']['rect']
    if not rect:
        return
    x,y,w,h=rect
    photo=frame[y:y+h,x:x+w]
    clean=rgbfile(SOURCE/name/(str(f)+'.png'))
    alpha,diff=foreground(photo,clean,rect,row['layer']['quad'],name,f)
    if name in ('trapped','bread','realize','together','scratch','stepBite'):
        # A person behind the elbow can be part of the same Vision instance.
        # The actual clean exposure decides this boundary. Fill only enclosed
        # holes so opaque dark cloth survives a similarly coloured floor.
        change=np.uint8((cv.medianBlur(diff,5)>9)&(cv.dilate(alpha,np.ones((9,9),'uint8'))>32))*255
        change=cv.morphologyEx(change,cv.MORPH_CLOSE,cv.getStructuringElement(cv.MORPH_ELLIPSE,(9,9)))
        contours,_=cv.findContours(change,cv.RETR_EXTERNAL,cv.CHAIN_APPROX_SIMPLE)
        support=np.zeros_like(alpha)
        if contours:
            area=max(cv.contourArea(c) for c in contours)
            for c in contours:
                if cv.contourArea(c)>max(50,.014*area):
                    cv.drawContours(support,[c],0,255,cv.FILLED)
        support=cv.dilate(support,np.ones((3,3),'uint8'))
        alpha=cv.bitwise_and(alpha,support)
    # Remap F into the native, uncropped projection, so cuts from its old aperture
    # never move the actor on G's mark. Recover out-of-gate pixels from F's parent.
    to_f=maps_to_f(meta['picture'])@shift(x,y)
    valid=cv.warpPerspective(np.full((H,W),255,'uint8'),to_f,(w,h),flags=cv.INTER_NEAREST|cv.WARP_INVERSE_MAP)
    rgb=cv.warpPerspective(approved,to_f,(w,h),flags=cv.INTER_LINEAR|cv.WARP_INVERSE_MAP)
    if name=='together' or (valid==0).any():
        yy,xx=np.indices((h,w),dtype='float32')
        yy+=y+.5;xx+=x+.5
        inner=.24*W;span=.70*H-inner;dy=.04*H
        bb=2*(inner*span+(yy-.35*H)*dy)
        cc=inner*inner-(xx-.48*W)**2-(yy-.35*H)**2
        aa=span*span-dy*dy
        vig=1/(1-.23*np.clip((-bb+np.sqrt(np.maximum(0,bb*bb-4*aa*cc)))/(2*aa),0,1))
        q=(yy/H-.63)/.37
        shade=np.clip(np.where(q<.1,1.30*q,.13+(q-.10)*.87/.09),0,.98)
        tint=np.mean(frame[1348,32::64],axis=0)
        value=(photo.astype('float32')-shade[:,:,None]*tint)/(1-shade[:,:,None])
        value=value*vig[:,:,None]-(vig[:,:,None]-1)*np.array([13,17,23])
        recovered=np.uint8(np.clip(value,0,255))
        pick=valid==0
        if name=='together':
            # F moved grandfather in front of part of this shoulder. Recover
            # that piece of Hến from the identical frame of the approved parent.
            pick|=np.max(cv.absdiff(rgb,recovered),axis=2)>15
        rgb[pick]=recovered[pick]
    if name not in ('scratch','realize','stepBite'):
        # The wide F join eases into its clean set over the last 44 rows.
        baseline=1249
    else:
        baseline=1301
    # Attenuate only the portrait source's unavailable lower rows. A registered
    # costume photograph continues them in shots exposing more of Hến in G.
    fade=np.clip((baseline+35-np.arange(y,y+h))/35.,0,1)
    alpha=np.uint8(alpha.astype('float32')*fade[:,None])
    # Remove the outer mixed set pixel. A small soft edge preserves fine hair
    # without carrying any of the old bright sky into G's night background.
    edge=cv.erode(alpha,cv.getStructuringElement(cv.MORPH_ELLIPSE,(3,3)))
    alpha=cv.GaussianBlur(np.uint8(.80*edge+.20*alpha),(3,3),.49)
    save_rgba(out/(str(f)+'.png'),np.dstack((rgb,alpha)))


PRIORS=WORK/'native-mattes'


@lru_cache(12)
def prior_image(name,f):
    return cv.imread(str(PRIORS/name/(str(f)+'-alpha.png')),cv.IMREAD_GRAYSCALE)


def vision_prior(name,f,size):
    image=prior_image(name,f) if (PRIORS/name/(str(f)+'-alpha.png')).is_file() else None
    if image is None:
        return None
    return cv.resize(image,size,interpolation=cv.INTER_LINEAR)


def make_priors():
    PRIORS.mkdir(parents=True,exist_ok=True)
    ids=[]
    for name in NAMES:
        if name in OFFSCREEN or name=='wave':
            continue
        folder=PRIORS/name
        folder.mkdir(exist_ok=True)
        data=rows(SOURCE,name)
        start=data[0]['f']
        with decode(PARENT,start,len(data)) as frames:
            for row,frame in zip(data,frames):
                f=row['f']
                rect=row['layer']['rect']
                if not rect:
                    continue
                x,y,w,h=rect
                orig=frame[y:y+h,x:x+w]
                clean=rgbfile(SOURCE/name/(str(f)+'.png'))
                if name=='wait':
                    clean=saturation(clean,.84)
                delta=np.max(cv.absdiff(orig,clean),axis=2)
                size=(max(1,round(w*min(1,820/max(w,h)))),max(1,round(h*min(1,820/max(w,h)))))
                rgb=cv.resize(orig,size,interpolation=cv.INTER_AREA)
                weight=np.uint8(np.clip(delta.astype('float32')*2-26,0,255))
                cv.imwrite(str(folder/(str(f)+'.jpg')),cv.cvtColor(rgb,cv.COLOR_RGB2BGR),[cv.IMWRITE_JPEG_QUALITY,94])
                (folder/(str(f)+'.bin')).write_bytes(cv.resize(weight,(128,128),interpolation=cv.INTER_AREA).tobytes())
                ids.append(f'{name}/{f}')
    (PRIORS/'frames.txt').write_text('\n'.join(ids)+'\n')
    print(len(ids),'contours',flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('command',choices=['extract','priors'])
    parser.add_argument('--shots',default=','.join(n for n in NAMES if n not in OFFSCREEN and n!='wave'))
    parser.add_argument('--frames')
    args=parser.parse_args()
    verify(PARENT,APPROVED)
    if args.command=='priors':
        make_priors()
        raise SystemExit
    for name in args.shots.split(','):
        print(args.command,name,flush=True)
        extract(name,[int(f) for f in args.frames.split(',')] if args.frames else None)
