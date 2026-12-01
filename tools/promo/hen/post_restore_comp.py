"""Project the approved performance and its wardrobe through G's camera and holdouts."""
import argparse
import json
import subprocess
from functools import lru_cache
import cv2 as cv
import numpy as np
from post_restore import (ACTOR, APPROVED, FF, G, NAMES, OFFSCREEN, PARENT, PHOTOS, SETS, SOURCE,
                          TAKES, W, WORK, decode, mat, rgbfile, rows, saturation, shift, verify, warp)

PERIOD=84   # full left/right stride, measured on the source walk at half speed


def row_for(folder,name,f):
    take=rows(folder,name)
    row=take[f-take[0]['f']]
    if row['f']!=f:
        raise ValueError(f'Sai số khung {name} {f}')
    return row


def matching_walk(f):
    # The frontal turn covers a whole stride, photographed with the loaf and
    # the same walk clock. The higher resolution angle serves G's closer lens.
    return 2769+(f-2769)%PERIOD


@lru_cache(1)
def walk_envelope():
    # The first three quarters of the frontal take show both silhouettes clear
    # of the patterned resident. Their registered union bounds the same jacket
    # during the overlap at the end of this take.
    support=np.zeros((DSIZE[1],DSIZE[0]),'uint8')
    for frame in (2770,2777,2785,2793,2801,2810,2818,2826):
        im,_,_=photo('turn',frame)
        reg=row_for(SOURCE,'turn',frame)['layer']
        x,y,w,h=reg['rect']
        mask=warp(im[:,:,3],DRESS@np.linalg.inv(mat(reg['quad']))@shift(x,y),DSIZE)
        support=np.maximum(support,mask)
    return cv.dilate(support,cv.getStructuringElement(cv.MORPH_ELLIPSE,(27,27)))


def native_photo(name,f):
    layer=row_for(SOURCE,name,f)['layer']
    if not layer['rect']:
        return None
    data=rgbfile(PHOTOS/name/(str(f)+'.png'),True)
    return data,layer['rect'],mat(layer['quad'])


@lru_cache(1)
def profile_bounds():
    bound=np.zeros(DSIZE[::-1],'uint8')
    for f in [3620,3630,3640,3650,3660,3670,3680,3690,3700,311]:
        im,rect,camera=native_photo('arrival' if f==311 else 'wait',f)
        canonical=warp(im[:,:,3],DRESS@np.linalg.inv(camera)@shift(*rect[:2]),DSIZE)
        _,lab,stats,_=cv.connectedComponentsWithStats(np.uint8(canonical>100))
        if len(stats)>1:
            # Only Hến's connected body supplies a walking silhouette. The
            # older lake picture also contains passing residents near his feet.
            body=lab==1+np.argmax(stats[1:,cv.CC_STAT_AREA])
            bound=np.maximum(bound,np.uint8(body)*255)
        if f==311:
            profile,_=project((im,rect,camera),DRESS,DSIZE)
            centre=cap_center(profile)
            hair=cv.erode(canonical,np.ones((5,5),'uint8'))
            hair*=np.uint8((abs(XX-centre[0])<87)&(YY>centre[1]-9)&(YY<centre[1]+110))
    bound=cv.dilate(bound,cv.getStructuringElement(cv.MORPH_ELLIPSE,(29,29)))
    return bound,hair,centre


@lru_cache(8)
def photo(name,f):
    native=native_photo(name,f)
    if native is None:
        return None
    data,rect,camera=native
    x,y,w,h=rect
    if name in ('arrival','wait'):
        bound,hair,ref=profile_bounds()
        to_native=shift(-x,-y)@camera@np.linalg.inv(DRESS)
        data[:,:,3]=np.minimum(data[:,:,3],warp(bound,to_native,(w,h)))
        if name=='wait':
            # Use the calibrated arrival outline only as an interior matte.
            # The actual moving hair RGB comes from this exact flashback frame.
            im,_=project(native,DRESS,DSIZE)
            centre=cap_center(im)
            if centre is not None:
                mask=warp(hair,to_native@shift(*(centre-ref)),(w,h))
                data[:,:,3]=np.maximum(data[:,:,3],mask)
    if name=='turn' and f>=2832:
        bound=warp(walk_envelope(),shift(-x,-y)@camera@np.linalg.inv(DRESS),(w,h))
        data[:,:,3]=np.minimum(data[:,:,3],bound)
    return data,rect,camera


@lru_cache(1)
def standing():
    im=rgbfile(ACTOR/'standing.png',True)
    h,w=im.shape[:2]
    yy,xx=np.nonzero(im[:,:,3]>96)
    top,bottom=yy.min(),yy.max()
    height=(bottom-top)/1.68
    return im,(0,0,w,h),np.array([[height,0,w*.50],[0,-height,bottom],[0,0,1.]])


def project(src,target,size):
    if src is None:
        return np.zeros((size[1],size[0],4),'float32'),None
    im,(x,y,w,h),camera=src
    transform=target@np.linalg.inv(camera)
    alpha=im[:,:,3].astype('float32')/255
    # Interpolate premultiplied light to keep bright set pixels out of hair edges.
    premul=im.astype('float32')
    premul[:,:,:3]*=alpha[:,:,None]
    patch=warp(premul,transform@shift(x,y),size)
    return patch,transform


def visibility(transform,size,baseline):
    # The parent camera may clip the head as the camera tilts up from the shoes.
    # Use a registered costume angle only where the source aperture runs out.
    inv=np.linalg.inv(transform)
    yy,xx=np.ogrid[:size[1],:size[0]]
    w=inv[2,0]*xx+inv[2,1]*yy+inv[2,2]
    sx=(inv[0,0]*xx+inv[0,1]*yy+inv[0,2])/w
    sy=(inv[1,0]*xx+inv[1,1]*yy+inv[1,2])/w
    coverage=np.minimum.reduce([sx/22,(W-1-sx)/22,sy/32,(baseline-sy)/65])
    return np.clip(coverage,0,1).astype('float32')


# A full-length crop in actor-plane metres. The donor contains the empty plate
# behind the independently moving forearm only where that arm originally stood.
DRESS=np.array([[560.,0,320.],[0,-560.,1000.],[0,0,1.]])
DSIZE=(640,1050)
YY,XX=np.ogrid[:DSIZE[1],:DSIZE[0]]
HEIGHT=(1000.-YY)/560.
SIDE=(XX-320.)/560.


def alpha_image(premul):
    rgb=np.clip(premul[:,:,:3]*255/np.maximum(1,premul[:,:,3:4]),0,255)
    return np.uint8(np.dstack((rgb,premul[:,:,3]))+.49)


@lru_cache(12)
def costume(name,f):
    im,_=project(photo(name,f),DRESS,DSIZE)
    return im


@lru_cache(2)
def long_body(before):
    # The older camera passes the waist on both sides of the bite. Those two
    # instants supply a complete sleeve, hand and intact/bitten loaf at native
    # portrait resolution. The dark trouser seam lies below the jacket hem.
    upper=costume('stepBite',2668 if before else 2760)
    lower=costume('turn',2810)
    weight=np.clip((HEIGHT-.63)/.075,0,1).astype('float32')[:,:,None]
    return upper*weight+lower*(1-weight)


def cap_center(im):
    r,g,b,a=im.transpose(2,0,1)
    red=(r>70)&(r>1.67*g+6)&(r>1.48*b+8)&(a>210)&(HEIGHT>1.43)&(np.abs(SIDE)<.25)
    yy,xx=np.nonzero(red)
    return np.array([np.median(xx),np.median(yy)]) if len(xx)>12 else None


def fit_body_to_head(garment,head):
    centre,ref=cap_center(head),cap_center(garment)
    if centre is None or ref is None:
        return garment
    d=np.clip(centre-ref,[-48,-20],[48,20])
    yy,xx=np.indices(garment.shape[:2],dtype='float32')
    shift_by=np.float32(np.clip((HEIGHT-.22)/1.05,0,1))
    return cv.remap(garment,xx-np.float32(d[0]*shift_by),yy-np.float32(d[1]*shift_by),cv.INTER_LINEAR)


def striped_body(pose,raised=False):
    # Hến's left sleeve holds the loaf. The same track jacket's opposite side
    # supplies the cloth underneath when the photographed forearm lifts.
    body=pose.copy()
    mirror=cv.flip(pose,1)
    boundary=np.interp(HEIGHT[:,0],[.59,.82,1.02,1.27,1.43],[.14,.161,.17,.176,.12])[:,None]
    cloth=np.clip((SIDE-.025)/.022,0,1)*np.clip((HEIGHT-.62)/.05,0,1)
    if raised:
        mirror=mirror*np.float32(np.clip((boundary-SIDE)/.012,0,1))[:,:,None]
    body=body*(1-cloth[:,:,None])+mirror*cloth[:,:,None]
    return body.astype('float32')


def compact(rgb):
    alpha=rgb[:,:,3]
    x,y,w,h=cv.boundingRect(np.uint8(alpha>1))
    if not w or not h:
        return None
    roi=alpha_image(rgb[y:y+h,x:x+w])
    return roi,(x,y,w,h),DRESS


@lru_cache(2)
def scratch_base(raised):
    # The stationary episode-two photograph has both cuffs and the complete
    # waist. Its neutral shirt sets the studio-to-daylight white balance.
    neutral,_=project(standing(),DRESS,DSIZE)
    neutral[:,:,:3]=np.minimum(neutral[:,:,3:4],neutral[:,:,:3]*np.float32([1.07,1.15,1.25]))
    r,g,b=neutral[:,:,:3].transpose(2,0,1)
    shirt=np.float32((np.abs(SIDE)<.16)&(HEIGHT>.82)&(HEIGHT<1.41)&(g>90)&(b>.78*r)&(neutral[:,:,3]>200))
    shirt=cv.GaussianBlur(shirt,(9,9),2)[:,:,None]
    neutral[:,:,:3]+=shirt*(np.float32([113,106,97])-.46*neutral[:,:,:3])
    if raised:
        edge=np.interp(HEIGHT[:,0],[.58,.81,1.03,1.29,1.43],[-.17,-.183,-.185,-.19,-.158])[:,None]
        remove=np.clip((edge-SIDE)/.012,0,1)*np.clip((HEIGHT-.62)/.06,0,1)
        neutral*=np.float32(1-remove)[:,:,None]
    # The daylight shot has a cream-white shirt and a neutral black jacket.
    return compact(neutral)


def loaf_tip(im):
    y,x=np.indices(im.shape[:2])
    r,g,b=im[:,:,:3].transpose(2,0,1)
    crust=(r>65)&(r>1.26*g)&(g>1.63*b)&(g>.35*r)&(g<.78*r)&(im[:,:,3]>175)&(x>240)&(y>115)&(y<555)
    n,lab,stats,_=cv.connectedComponentsWithStats(np.uint8(crust))
    if n<2:
        return None
    mask=lab==1+np.argmax(stats[1:,cv.CC_STAT_AREA])
    if mask.sum()<160:
        return None
    top=np.quantile(y[mask],.013)
    return np.array([np.median(x[mask&(y<top+8)]),top])


def trim_bent_sleeve(main,target,f):
    # The original close-up cuts through the far elbow during the lift. The
    # intact shoulder and wrist bound the underside of the folded black sleeve.
    # Track it with the scored crust. That same crust remains in front of it.
    strength=np.clip((15-abs(f-2687))/4,0,1)
    if not strength:
        return
    tip=loaf_tip(costume('stepBite',f))
    if tip is None:
        return
    x=XX-(tip[0]-342)*.40
    y=YY-(tip[1]-184)*.76
    edge=np.interp(x,[390,405,419,442,458,469,480,491,498,505],
                     [266,269,282,294,299,298,290,273,255,235])
    outside=np.clip((y-edge+.7)/1.4,0,1)*np.clip((x-400)/6,0,1)*np.clip((411-y)/25,0,1)
    view=target@np.linalg.inv(DRESS)
    weight=warp(np.float32(outside),view,main.shape[1::-1])
    # The old foreground segmentation loses a few pixels of dark cloth against
    # a dark resident. Close those narrow notches with adjacent sleeve pixels.
    elbow=warp(np.uint8((x>396)&(x<508)&(y>218)&(y<edge+1))*255,view,main.shape[1::-1])
    ex,ey,ew,eh=cv.boundingRect(elbow)
    if ew and eh:
        part=main[ey:ey+eh,ex:ex+ew]
        cloth=np.uint8((part[:,:,3]>210)&(part[:,:,:3].max(2)<92))
        if cloth.any():
            diameter=max(5,int(ew*.32)//2*2+1)
            closed=cv.morphologyEx(cloth,cv.MORPH_CLOSE,cv.getStructuringElement(cv.MORPH_ELLIPSE,(diameter,diameter)),
                                   borderType=cv.BORDER_CONSTANT,borderValue=0)
            dist,labels=cv.distanceTransformWithLabels(1-cloth,cv.DIST_L2,5,labelType=cv.DIST_LABEL_PIXEL)
            samples=np.zeros((labels.max()+1,3),'float32')
            samples[labels[cloth>0]]=part[:,:,:3][cloth>0]*255/part[:,:,3:4][cloth>0]
            fill=(1-part[:,:,3]/255)*strength*(elbow[ey:ey+eh,ex:ex+ew]/255)*closed*(dist<.5*diameter)
            part[:,:,:3]+=samples[labels]*fill[:,:,None]
            part[:,:,3]+=255*fill
    r,g,b=main[:,:,:3].transpose(2,0,1)
    bread=np.float32((r>1.23*g+6)&(g>1.34*b+3))
    bread=cv.GaussianBlur(cv.dilate(bread,np.ones((3,3),'uint8')),(3,3),.6)
    main*=np.float32(1-strength*weight*(1-bread))[:,:,None]


def bite_costume(f):
    body=costume('turn',matching_walk(f))
    amount=max(0,1-abs(f-2687)/18)
    if amount<=0:
        return photo('turn',matching_walk(f))
    grip=costume('stepBite',2668) if f<2687 else costume('turn',2810)
    target=costume('stepBite',f)
    a,b=loaf_tip(grip),loaf_tip(target)
    if a is None or b is None:
        return photo('turn',matching_walk(f))
    delta=np.clip(b-a,[-180,-280],[80,50])
    # Keep the real cloth, hand and scored crust together. The top of the
    # ORIGINAL loaf measures the translation even when its heel leaves the gate.
    shirt_edge=np.interp(HEIGHT[:,0],[.78,.96,1.14,1.31,1.40],[.17,.182,.146,.137,.102])[:,None]
    piece=np.clip((SIDE-shirt_edge+.012)/.024,0,1)*np.clip((HEIGHT-.79)/.034,0,1)*np.clip((1.43-HEIGHT)/.035,0,1)
    arm=warp(grip*np.float32(piece)[:,:,None],shift(*delta),DSIZE)
    strength=min(1,amount*4)
    neutral=striped_body(body,raised=True)
    # Remove only the loaded side. Both legs and the resting hand are live.
    neutral=neutral*(1-arm[:,:,3:4]/255)+arm
    return compact(strength*neutral+(1-strength)*body)


def stitch(main,base,weight,transform,src,target,baseline):
    # Register jacket sides AND the white shirt at the last intact source rows.
    # Let the correction die out before the shoes, which keep their ground mark.
    x0,y0,_,_=src[1]
    m=transform@np.array([x0+src[1][2]*.5,baseline-72,1.])
    seam=int(m[1]/m[2])
    h,w=weight.shape
    if seam<3 or seam>=h-2:
        return base
    heights=np.array([[0,.0,1],[0,1.0,1]]).T
    q=target@heights
    per_m=abs(q[1,1]/q[2,1]-q[1,0]/q[2,0])
    ys=slice(max(0,seam-max(2,int(.022*per_m))),min(h,seam+3))
    def anchors(im):
        line=im[ys]; a=line[:,:,3]>185
        axis=np.flatnonzero(a.sum(0)>max(1,.28*a.shape[0]))
        if len(axis)<8:
            return None
        left,right=axis[0],axis[-1]
        if right-left<12:
            return None
        central=np.arange(w)
        white=(line[:,:,0]>108)&(line[:,:,1]>99)&(line[:,:,2]>88)&a
        white&=(central>left+.18*(right-left))&(central<left+.80*(right-left))
        shirt=np.flatnonzero(white.sum(0)>max(1,.27*a.shape[0]))
        if len(shirt)<4:
            return None
        return np.array([left,shirt[0],shirt[-1],right],dtype='float32')
    a,b=anchors(main),anchors(base)
    if a is None or b is None:
        return base
    yy,xx=np.indices((h,w),dtype='float32')
    correction=np.clip(b-a,-.10*per_m,.10*per_m)
    displacement=np.interp(np.arange(w),a,correction)
    decay=np.clip(1-abs(yy-seam)/max(30,.62*per_m),0,1)
    return cv.remap(base,np.float32(xx+displacement*decay),yy,cv.INTER_LINEAR)


def mapped_layer(name,f,target,size):
    thermal=1.
    donor=None
    key=name
    source_f=f
    if name=='wave':
        key='turn'
        source_f=f if f<2858 else matching_walk(f)
    elif name=='scratch':
        t=(f-1507)/30
        def smooth(x):
            x=np.clip(x,0,1);return x*x*(3-2*x)
        lift=smooth(t/.9)*(1-smooth((t-2.83)/1.2))
        donor=scratch_base(lift>.32)
    elif name in ('trapped','bread','realize','together'):
        body=fit_body_to_head(long_body(f<2687),costume(key,f))
        donor=compact(body)
    elif name=='stepBite':
        donor=bite_costume(f)
    src=photo(key,source_f)
    main,transform=project(src,target,size)
    if src is None:
        return main,key,source_f
    if donor is not None:
        base,_=project(donor,target,size)
        baseline=1296 if key in ('scratch','realize','stepBite') else 1246
        weight=visibility(transform,size,baseline)
        if key in ('trapped','bread','realize','together'):
            # Retain the actual head turn and collar, with one complete, unbroken
            # carrying arm below. No splice crosses the hand or the crust.
            inv=np.linalg.inv(target)
            yy,xx=np.ogrid[:size[1],:size[0]]
            ht=(inv[1,0]*xx+inv[1,1]*yy+inv[1,2])/(inv[2,0]*xx+inv[2,1]*yy+inv[2,2])
            weight*=np.float32(np.clip((ht-1.285)/.085,0,1))
        elif not (key=='stepBite' and abs(f-2687)<18):
            base=stitch(main,base,weight,transform,src,target,baseline)
        main=main*weight[:,:,None]+base*(1-weight[:,:,None])
    if name=='stepBite':
        trim_bent_sleeve(main,target,f)
        # A detached shoulder of the old background must never travel with him.
        a=np.uint8(main[:,:,3]>24)
        count,lab,stats,_=cv.connectedComponentsWithStats(a)
        if count>1:
            big=stats[1:,cv.CC_STAT_AREA].max()
            keep=np.r_[False,stats[1:,cv.CC_STAT_AREA]>max(10,big*.015)]
            main*=cv.dilate(np.float32(keep[lab]),np.ones((3,3),'uint8'))[:,:,None]
    if name in ('trapped','bread','stepBite','turn','wave','realize','together','lane','farewell'):
        # Normalize the older 1.22 exposure to G's 0.91 exposure in linear light.
        thermal=(.91/1.22)**(1/2.2)
        if name in ('together','lane','farewell'):
            thermal*=.98
        main[:,:,:3]*=thermal
    return main,key,source_f


def paint(background,name,f,source_name,source_f):
    night_sets=WORK/'g-sets-night'
    set_root=night_sets if (night_sets/source_name/'take.json.gz').exists() else SETS
    layer=row_for(set_root,source_name,source_f)['layer']
    info={'f':f,'performanceFrame':source_f}
    if not layer['rect']:
        return background,info
    # A marked but fully obscured actor can enter a few pixels before his double.
    # The holdout from the actual camera accounts for this on the lake entrances.
    x,y,w,h=layer['rect'];size=(w,h)
    folder=set_root/source_name
    plate=rgbfile(folder/(str(source_f)+'.png'))
    hold=rgbfile(folder/(str(source_f)+'-hold.png'))
    target=shift(-x,-y)@mat(layer['quad'])
    actor,key,chosen=mapped_layer(source_name,source_f,target,size)
    if source_name=='wait':
        plate=saturation(plate,.84)
        actor[:,:,:3]=np.clip((actor[:,:,:3]@np.float32([.2126,.7152,.0722]))[:,:,None]*.16+actor[:,:,:3]*.84,0,255)
    # Black in the depth pass means a resident, a prop or the actual city surface
    # stands in front of Hến. Keep the original G pixel in that region.
    cover=np.clip((hold[:,:,1].astype('float32')-100)/150,0,1)
    actor*=cover[:,:,None]
    a=actor[:,:,3:4]/255
    remove=cv.dilate(hold[:,:,0],cv.getStructuringElement(cv.MORPH_ELLIPSE,(11,11)))
    remove=cv.GaussianBlur(remove,(7,7),1.5).astype('float32')[:,:,None]/255
    original=background[y:y+h,x:x+w]
    room=original*(1-remove)+plate*remove
    output=background.copy()
    output[y:y+h,x:x+w]=np.uint8(np.clip(actor[:,:,:3]+room*(1-a)+.5,0,255))
    info.update({'angle':key,'angleFrame':chosen,'pixels':int((a>.45).sum()),
                 'removed':layer['pixels'],'quad':layer['quad']})
    return output,info


def run(name,selected=None):
    shots=json.loads((WORK/'edit.json').read_text())
    s=next(s for s in shots if s['name']==name)
    src=s.get('source',name);start=s['start'];end=s['end']
    first=s.get('sourceFrame',start)
    TAKES.mkdir(exist_ok=True)
    if selected:
        for f in selected:
            with decode(G,f,1) as seq:
                pic,info=paint(next(seq),name,f,src,first+f-start)
            cv.imwrite(str(WORK/'review'/('h'+str(f)+'.jpg')),cv.cvtColor(pic,cv.COLOR_RGB2BGR),[cv.IMWRITE_JPEG_QUALITY,96])
        return
    prefix=json.loads((WORK/'g-cut/prefix.json').read_text()).get(name,0)
    output=TAKES/(name+'.partial.mp4')
    args=[FF,'-nostdin','-v','error','-xerror','-y','-f','rawvideo','-pixel_format','rgb24','-video_size','1080x1920',
          '-framerate','30','-i','-','-an','-threads','4','-filter_threads','2','-vf',
          'scale=1080:1920:flags=accurate_rnd+full_chroma_int:in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p',
          '-c:v','libx264','-preset','veryfast','-crf','15','-profile:v','high','-pix_fmt','yuv420p',
          '-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-color_range','tv','-video_track_timescale','15360',str(output)]
    encoder=subprocess.Popen(args,stdin=subprocess.PIPE)
    metadata=[]
    try:
        with decode(G,start,end-start) as seq:
            for f,pic in zip(range(start,end),seq):
                result,info=paint(pic,name,f,src,first+f-start)
                if f<start+prefix:
                    if not np.array_equal(result,pic):
                        raise ValueError(f'Hến xuất hiện ở đầu cuộn {f}')
                else:
                    encoder.stdin.write(result.tobytes())
                metadata.append(info)
    finally:
        encoder.stdin.close()
        if encoder.wait():
            raise ValueError(f'Mã hoá {name}')
    output.replace(TAKES/(name+('-tail' if prefix else '')+'.mp4'))
    (TAKES/(name+'.json')).write_text(json.dumps(metadata))


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--shots',default=','.join(n for n in NAMES+['memorySquare'] if n not in OFFSCREEN))
    p.add_argument('--frames',help='Render just these timeline frames to the local review folder')
    args=p.parse_args()
    verify(PARENT,APPROVED);verify(G,'3d9bddda38427ae0da9abdb73c102c4796bf9a907ea6281bc37693db2dc2c106')
    shots=json.loads((WORK/'edit.json').read_text())
    if args.frames:
        for f in map(int,args.frames.split(',')):
            shot=next(s for s in shots if s['start']<=f<s['end'])
            run(shot['name'],[f])
    else:
        for name in args.shots.split(','):
            print('Ghép',name,flush=True)
            run(name)
