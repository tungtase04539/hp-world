"""Measure paired facial skin on the decoded masters and make delivery sheets."""
import colorsys
import json
import math
import subprocess

import cv2 as cv
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from repair_finish import BASE_ARGS, DEST, H, JOBS, PARENT, STEM, W, WORK

cv.setNumThreads(1)
cv.ocl.setUseOpenCL(False)
MOVIE=DEST/STEM
FONT='/System/Library/Fonts/Helvetica.ttc'
V4=JOBS.parent/'promo/hen/ep2/v4'
FRAMES=[3668,3678,3688,3700,3709,3719,3729,3740,3750,3760]
# Source-registered cheek centre, radius and cap height in full-resolution C
# pixels. The end frames use the wide lens. Both editions use identical masks.
LANDMARKS=[(463,598,10,5,74),(439,614,8,4,60),(456,593,9,5,67),(483,592,9,5,66),
           (451,596,9,5,71),(444,591,9,5,65),(454,593,10,5,73),(499,595,9,5,68),
           (490,902,5,2,36),(493,905,5,3,36)]
DETAIL={3700:(406,476,602,672),3740:(425,476,621,672),3950:(328,685,477,834),
        4130:(129,706,337,914),4200:(129,706,337,914)}


def rgb(file,frame):
    data=subprocess.check_output(BASE_ARGS+['-ss',str(max(0,(frame-.02)/30)),'-i',str(file),
        '-frames:v','1','-threads:v','1','-pix_fmt','rgb24','-f','rawvideo','-'])
    return np.frombuffer(data,'uint8').reshape(H,W,3)


def hue(rgb_mean):
    return float(360*colorsys.rgb_to_hsv(*(rgb_mean/255))[0])


def masks(source,landmark):
    x,y,rx,ry,height=landmark
    dx,dy=np.meshgrid(np.arange(W)-x,np.arange(H)-y,sparse=True)
    cheek=(dx/rx)**2+(dy/ry)**2<=1
    # Follow both cheeks, nose and lower jaw. The parent cheek's chromaticity
    # separates exposed skin from the black frame of the glasses and the shop.
    # Freeze this selection before reading the repaired picture.
    poly=np.array([[-.24,-.13],[-.11,-.28],[.03,-.27],[.20,-.16],[.46,-.24],[.62,-.19],
                   [.54,.05],[.38,.25],[.23,.29],[-.02,.18],[-.19,.04]])
    points=np.int32(np.rint(poly*height+[x,y]))
    region=np.zeros((H,W),'uint8')
    cv.fillPoly(region,[points],1)
    pixels=source[region>0].astype('float32')
    ref=source[cheek].mean(axis=0)
    chroma=pixels/np.maximum(1,pixels.sum(axis=1,keepdims=True))
    light=pixels @ np.array([.2126,.7152,.0722])
    ref_light=ref @ np.array([.2126,.7152,.0722])
    chosen=(np.linalg.norm(chroma-ref/ref.sum(),axis=1)<.075)&(light>.55*ref_light)&(light<1.55*ref_light)
    mask=region.astype(bool)
    mask[mask]=chosen
    if mask.sum()<70:
        raise ValueError('Too little exposed facial skin')
    return cheek,mask


def review():
    evidence={}
    ref=rgb(PARENT,4053)
    yy,xx=np.ogrid[:H,:W]
    def ellipse(image,x,y,rx,ry):
        return image[((xx-x)/rx)**2+((yy-y)/ry)**2<=1].mean(axis=0)
    refmean=ellipse(ref,602,653,47,24)
    streetref=ellipse(rgb(PARENT,2538),472,546,15,7)
    evidence['reference16b']=[*refmean,hue(refmean)]
    evidence['reference10b']=[*streetref,hue(streetref)]
    samples=[]
    for f,landmark in zip(FRAMES,LANDMARKS):
        old=rgb(PARENT,f)
        cheek,skin=masks(old,landmark)
        new=rgb(MOVIE,f)
        a,b=old[skin].mean(axis=0),new[skin].mean(axis=0)
        cheekmean=new[cheek].mean(axis=0)
        delta=abs((hue(b)-hue(refmean)+180)%360-180)
        if b[0]-b[2]<20 or cheekmean[0]-cheekmean[2]<20 or delta>10:
            raise ValueError(f'Skin check at {f}: {b}, hue delta {delta}')
        samples.append(dict(frame=f,pixels=int(skin.sum()),before=a.tolist(),after=b.tolist(),
                            hue_before=hue(a),hue_after=hue(b),hue_delta=delta,cheek_after=cheekmean.tolist()))
    evidence['face']=samples
    evidence['references']={'10b':[2538,472,546,15,7],'16b':[4053,602,653,47,24]}
    (WORK/'edit/colour.json').write_text(json.dumps(evidence,indent=2))
    return evidence


def fit(image,size):
    return image.resize(size,Image.Resampling.LANCZOS)


def sheets():
    timeline=json.loads((V4/'timeline.json').read_text())
    views=[159,237,393,578,880,1114,1359,1571,1743,1854,1952,2127,
           2408,2537,2655,2791,2925,3110,3364,3614,3700,3950,4062,4200]
    contact=Image.new('RGB',(6*226,4*423),'#172128')
    draw=ImageDraw.Draw(contact)
    for i,(shot,f) in enumerate(zip(timeline['beats'][:-1],views)):
        stop=timeline['beats'][i+1]['t']
        assert math.ceil(shot['t']*30-.000001)<=f<math.ceil(stop*30-.000001)
        x,y=(i%6)*226,(i//6)*423
        contact.paste(fit(Image.fromarray(rgb(MOVIE,f)),(216,384)),(x+5,y))
        label='CẢNH '+shot['desc'].split(' ')[0]+'    '+f"{shot['t']:.2f}".replace('.',',')+' s'
        draw.text((x+10,y+391),label,font=ImageFont.truetype(FONT,16),fill='#ffe9c9')
    contact.save(DEST/'hen_tap2_contact.jpg',quality=94,subsampling=0)

    panelw=458
    sheet=Image.new('RGB',(2*panelw+48,70+5*333),'#172128')
    draw=ImageDraw.Draw(sheet)
    for j,label in enumerate(['HENEP2C  ·  TRƯỚC','HENEP2D  ·  SAU']):
        draw.text((20+j*(panelw+8),18),label,font=ImageFont.truetype(FONT,24),fill='#ffe9c9')
    for i,(f,box) in enumerate(DETAIL.items()):
        top=62+333*i
        for j,file in enumerate((PARENT,MOVIE)):
            left=20+j*(panelw+8)
            original=Image.fromarray(rgb(file,f))
            sheet.paste(fit(original,(162,288)),(left,top))
            sheet.paste(fit(original.crop(box),(266,266)),(left+173,top+11))
            beat='15' if f<3873 else '16' if f<4106 else '17'
            draw.text((left,top+294),f'Cảnh {beat}    ·    Khung {f}    ·    '+f'{f/30:.2f}'.replace('.',',')+' s',
                      font=ImageFont.truetype(FONT,17),fill='#f1dbba')
    sheet.save(DEST/'before_after.jpg',quality=95,subsampling=0)


if __name__=='__main__':
    data=review()
    sheets()
    for sample in data['face']:
        print(sample['frame'],sample['pixels'],np.round(sample['before'],1),
              np.round(sample['after'],1),round(sample['hue_after'],2))
