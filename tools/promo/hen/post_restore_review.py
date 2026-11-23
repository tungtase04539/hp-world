"""Audit the encoded H delivery against the G edit and the approved F close-up."""
import argparse
import json
import re
import subprocess
from itertools import groupby
from pathlib import Path

import cv2 as cv
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from post_restore import FF, FILM, F_TAKES, G, H, JOBS, SETS, SOURCE, W, WORK, decode, maps_to_f, mat, record, rgbfile, saturation, shift, verify, warp
from post_restore_comp import DRESS, TAKES, XX, YY, cap_center, costume, mapped_layer, matching_walk, row_for

OUT=JOBS/'HENEP3H'
MOVIE=OUT/FILM
F_FILM=JOBS/'HENEP3F'/FILM
PAIR_SECONDS=[10,42,50,82,88,96,105,115,135,145]


def save(name,data):
    (WORK/(name+'.json')).write_text(json.dumps(data,indent=2))


def hashes(movie):
    log=subprocess.check_output([FF,'-nostdin','-v','error','-xerror','-threads','3','-i',str(movie),
                                 '-map','0:v:0','-an','-threads','1','-f','framemd5','-'],text=True)
    return [line.rsplit(',',1)[1].strip() for line in log.splitlines() if line and not line.startswith('#')]


def packet_hashes(movie):
    probe=str(Path(FF).with_name('ffprobe'))
    result=json.loads(subprocess.check_output([probe,'-v','error','-select_streams','v:0','-show_packets','-show_data_hash','sha256',
                                               '-show_entries','packet=pts,data_hash','-of','json',str(movie)]))
    return [p['data_hash'] for p in sorted(result['packets'],key=lambda p:int(p['pts']))]


def frame_audit():
    before,after=hashes(G),hashes(MOVIE)
    if len(before)!=4416 or len(after)!=4416:
        raise ValueError('Thiếu khung khi so pixel')
    same=[a==b for a,b in zip(before,after)]
    runs=[(v,[i for i,_ in group]) for v,group in groupby(enumerate(same),key=lambda p:p[1])]
    gb,hb=packet_hashes(G),packet_hashes(MOVIE)
    packet_same=[a==b for a,b in zip(gb,hb)]
    diffs=[[idx[0],idx[-1]] for equal,idx in runs if not equal]
    edits=json.loads((WORK/'edit.json').read_text())
    painted={p.stem for p in TAKES.glob('*.json')}
    for s in edits:
        if s['name'] not in painted and not all(same[s['start']:s['end']]):
            raise ValueError('Thay pixel bên ngoài cảnh Hến '+s['name'])
    crf=[float(n) for n in re.findall(rb'crf=(\d+(?:\.\d+)?)',MOVIE.read_bytes())]
    if len(packet_same)!=4416 or not crf or max(crf)>16:
        raise ValueError('Sai gói hoặc CRF')
    result={'decodedEqual':sum(same),'packetsEqual':sum(packet_same),'changed':diffs,'crf':sorted(set(crf)),
            'crfRecords':len(crf),'shotCount':len(edits),'total':len(same)}
    print(json.dumps(result),flush=True)
    save('restore-frame-audit',result)


def frame(path,f):
    with decode(path,f,1) as pictures:
        return next(pictures)


def largest_cap(rgb):
    r,g,b=rgb.astype('float32').transpose(2,0,1)
    red=np.uint8((r>58)&(r>g*1.72+7)&(r>b*1.62+7))
    _,labels,stats,_=cv.connectedComponentsWithStats(red)
    return labels==1+np.argmax(stats[1:,cv.CC_STAT_AREA])


def luma(rgb):
    return rgb.astype('float32')@np.float32([.2126,.7152,.0722])


def identity():
    verify(F_FILM,'2b221638be61f9a3b417f66d15e7f3c8dccfb3dc1d78f34eeb91eda574f673c8')
    f=2508
    name='trapped'
    trace=record(F_TAKES/(name+'.json.gz'))
    gate=maps_to_f(trace['frames'][f-trace['start']]['picture'])
    layer=row_for(SETS,name,f)['layer']
    matrix=mat(layer['quad'])@np.linalg.inv(mat(row_for(SOURCE,name,f)['layer']['quad']))@np.linalg.inv(gate)
    reference=frame(F_FILM,f)
    final=frame(MOVIE,f)
    aligned=warp(final,np.linalg.inv(matrix),(W,H))
    caps=[im[126:303,67:429] for im in [reference,aligned]]
    masks=[largest_cap(im) for im in caps]
    common=masks[0]&masks[1]
    cap_iou=common.sum()/(masks[0]|masks[1]).sum()
    hsv=[cv.cvtColor(np.float32(c)/255,cv.COLOR_RGB2HSV) for c in caps]
    hue=float(np.median(np.abs((hsv[0][:,:,0][common]-hsv[1][:,:,0][common]+180)%360-180)))
    faces=[luma(im) for im in [reference,aligned]]
    correlation={}
    for key,(x,y,w,h) in {'leftLens':(123,355,107,98),'rightLens':(220,357,113,98),
                          'hair':(108,299,285,77),'mouth':(181,458,96,48)}.items():
        a,b=(im[y:y+h,x:x+w].ravel() for im in faces)
        correlation[key]=float(np.corrcoef(a,b)[0,1])
    stripes=[]
    for im in faces:
        line=np.median(im[696:701],axis=0)
        jacket=float(np.median(np.r_[line[454:468],line[521:531]]))
        stripes.append([round(float(np.quantile(line[a:b],.90)-jacket),1) for a,b in [(489,516),(534,553)]])
    x,y,w,h=layer['rect']
    target=shift(-x,-y)@mat(layer['quad'])
    src=WORK/'g-sets-night'/name
    actor,_,_=mapped_layer(name,f,target,(w,h))
    alpha=actor[:,:,3]
    hold=rgbfile(src/(str(f)+'-hold.png'))
    remove=cv.dilate(hold[:,:,0],cv.getStructuringElement(cv.MORPH_ELLIPSE,(11,11)))
    remove=cv.GaussianBlur(remove,(7,7),1.5).astype('float32')[:,:,None]/255
    room=frame(G,f)[y:y+h,x:x+w]*(1-remove)+rgbfile(src/(str(f)+'.png'))*remove
    region=np.zeros((H,W),'uint8')
    region[281:432,68:441]=1
    band=warp(region,shift(-x,-y)@matrix,(w,h))>0
    dist=cv.distanceTransform(np.uint8(alpha<12),cv.DIST_L2,5)
    band&=(dist>=2)&(dist<=5)&(hold[:,:,1]>245)
    outer=luma(final[y:y+h,x:x+w])-luma(room)
    edge={'pixels':int(band.sum()),'p95AbsLuma':round(float(np.quantile(abs(outer[band]),.95)),2),
          'brighterOver20':int((outer[band]>20).sum())}
    if cap_iou<.90 or hue>8 or min(correlation.values())<.93 or np.min(stripes)<40:
        raise ValueError('Sai nhận dạng f2508 '+str([cap_iou,hue,correlation,stripes]))
    docs=OUT/'docs'
    docs.mkdir(exist_ok=True)
    proof=Image.new('RGB',(860,686),'#172127')
    draw=ImageDraw.Draw(proof)
    label=ImageFont.load_default(size=19)
    for i,(im,title) in enumerate([(reference,'HENEP3F'),(aligned,'HENEP3H')]):
        p=Image.fromarray(im).crop((5,117,595,985)).resize((410,605),Image.Resampling.LANCZOS)
        proof.paste(p,(12+426*i,45))
        draw.text((12+426*i,12),title+'  /  f2508',font=label,fill='#f7ead5')
    draw.text((12,656),'83.600 s   /   HENEP3F camera coordinates',font=label,fill='#e7c383')
    proof.save(docs/'hen_face_2508.jpg',quality=95,subsampling=0)
    result={'capIoU':round(float(cap_iou),5),'capHueDifferenceDeg':round(hue,2),'correlation':correlation,
            'stripeContrastF_H':stripes,'hairOutside':edge}
    print(json.dumps(result),flush=True)
    save('restore-identity',result)


def cheek(im):
    cap=cap_center(im)
    if cap is None:
        return None
    cx,cy=cap
    r,g,b,a=im.transpose(2,0,1)
    skin=(a>235)&(r>58)&(r>g+7)&(g>b+4)&(b>.40*r)&(r<2.08*g)&(abs(XX-cx)<53)&(YY>cy+48)&(YY<cy+94)
    radius=cv.distanceTransform(np.uint8(skin),cv.DIST_L2,5)
    score=radius*np.exp(-((YY-(cy+72))/26)**2-((XX-(cx+16))/42)**2)
    y,x=np.unravel_index(score.argmax(),score.shape)
    return (int(x),int(y),float(radius[y,x])) if radius[y,x]>=3 else None


def warmth():
    shots=json.loads((WORK/'edit.json').read_text())
    samples=[]
    for shot in shots:
        trace=TAKES/(shot['name']+'.json')
        if not trace.exists():
            continue
        name=shot.get('source',shot['name'])
        first=shot.get('sourceFrame',shot['start'])
        markers=json.loads(trace.read_text())
        with decode(MOVIE,shot['start'],shot['end']-shot['start']) as pictures:
            for i,(marker,im) in enumerate(zip(markers,pictures)):
                f=shot['start']+i
                if not marker.get('pixels'):
                    continue
                angle=marker['angle'];actual=marker['angleFrame']
                crop=costume(angle,actual)
                point=cheek(crop)
                if point is None and angle=='stepBite':
                    point=cheek(costume('turn',matching_walk(actual)))
                if point is None:
                    continue
                x,y,inside=point
                target=mat(marker['quad'])@np.linalg.inv(DRESS)
                def screen(cx,cy):
                    q=target@np.array([cx,cy,1.])
                    return q[:2]/q[2]
                xy=screen(x,y)
                radius=max(1,min(8,int(.34*inside*np.linalg.norm(screen(x+1,y)-xy))))
                xx,yy=np.rint(xy).astype(int)
                if not (radius<=xx<W-radius and radius<=yy<H-radius):
                    continue
                source_f=first+i
                night=WORK/'g-sets-night'
                folder=night if (night/name/'take.json.gz').is_file() else SETS
                layer=row_for(folder,name,source_f)['layer']
                rx,ry,rw,rh=layer['rect']
                if not (rx+radius<=xx<rx+rw-radius and ry+radius<=yy<ry+rh-radius):
                    continue
                hold=rgbfile(folder/name/(str(source_f)+'-hold.png'))
                if np.min(hold[yy-ry-radius:yy-ry+radius+1,xx-rx-radius:xx-rx+radius+1,1])<246:
                    continue
                patch=im[yy-radius:yy+radius+1,xx-radius:xx+radius+1]
                rgb=np.median(patch.reshape(-1,3),axis=0).astype(int).tolist()
                samples.append({'f':f,'shot':shot['name'],'xy':[int(xx),int(yy)],'rgb':rgb,'R-B':rgb[0]-rgb[2]})
    by_shot={s['shot']:min(v['R-B'] for v in samples if v['shot']==s['shot']) for s in samples}
    print(json.dumps({'count':len(samples),'min':min(v['R-B'] for v in samples),'byShot':by_shot}),flush=True)
    save('restore-skin',samples)
    if len(by_shot)!=14 or any(v['R-B']<20 for v in samples):
        raise ValueError('Nhiệt da ngoài ngưỡng')


def background():
    # Compare the untouched city in the two *deliveries*, outside an additional
    # 12-pixel guard around either silhouette. Include every photographed setup.
    selected=[275,311,376,1260,1396,1507,1575,2450,2508,2580,2640,2668,2687,2760,2810,2850,
              2880,2940,3150,3476,3528,3650,3703,4050,4110,4170,4230,4350]
    cut=json.loads((WORK/'edit.json').read_text())
    result=[]
    for f in selected:
        shot=next(s for s in cut if s['start']<=f<s['end'])
        name=shot.get('source',shot['name']);n=shot.get('sourceFrame',shot['start'])+f-shot['start']
        night=WORK/'g-sets-night'
        folder=night if (night/name/'take.json.gz').is_file() else SETS
        layer=row_for(folder,name,n)['layer']
        g,h=frame(G,f),frame(MOVIE,f)
        touched=np.zeros((H,W),'uint8')
        hair_edge=[]
        if layer['rect']:
            x,y,w,hh=layer['rect']
            hold=rgbfile(folder/name/(str(n)+'-hold.png'))
            camera=shift(-x,-y)@mat(layer['quad'])
            actor,angle,actual=mapped_layer(name,n,camera,(w,hh))
            centre=cap_center(costume(angle,actual))
            if centre is not None:
                face=(np.abs(XX-centre[0])<100)&(YY>centre[1]+20)&(YY<centre[1]+91)
                band=warp(np.uint8(face),camera@np.linalg.inv(DRESS),(w,hh))>0
                dist=cv.distanceTransform(np.uint8(actor[:,:,3]<12),cv.DIST_L2,5)
                band&=(dist>=2)&(dist<=5)&(hold[:,:,1]>245)
                if band.any():
                    remove=cv.dilate(hold[:,:,0],cv.getStructuringElement(cv.MORPH_ELLIPSE,(11,11)))
                    remove=cv.GaussianBlur(remove,(7,7),1.5).astype('float32')[:,:,None]/255
                    plate=rgbfile(folder/name/(str(n)+'.png'))
                    if name=='wait':
                        plate=saturation(plate,.84)
                    room=g[y:y+hh,x:x+w]*(1-remove)+plate*remove
                    hair_edge=(luma(h[y:y+hh,x:x+w])-luma(room))[band]
            affected=(hold[:,:,0]>0)|((actor[:,:,3]>1)&(hold[:,:,1]>100))
            touched[y:y+hh,x:x+w]=affected
        free=cv.dilate(touched,cv.getStructuringElement(cv.MORPH_ELLIPSE,(25,25)))==0
        diff=abs(luma(h)-luma(g))[free]
        result.append({'f':f,'pixels':int(free.sum()),'p95':round(float(np.quantile(diff,.95)),2),
                       'p99':round(float(np.quantile(diff,.99)),2),'hairEdgePixels':len(hair_edge),
                       'hairAbove20':int(np.count_nonzero(np.asarray(hair_edge)>20)),'PSNR':round(float(10*np.log10(255**2/np.mean(diff**2))),2)})
    save('restore-background',result)
    print(json.dumps({'samples':len(result),'pixels':sum(x['pixels'] for x in result),'maxP95':max(x['p95'] for x in result),
                      'maxP99':max(x['p99'] for x in result),'minPSNR':min(x['PSNR'] for x in result)}),flush=True)


def sheets():
    def thumb(movie,f,w,h):
        raw=subprocess.check_output([FF,'-nostdin','-v','error','-threads','2','-filter_threads','1','-ss',str(max(0,(f-.1)/30)),
                                     '-i',str(movie),'-frames:v','1','-vf',f'scale={w}:{h}:flags=lanczos','-pix_fmt','rgb24','-f','rawvideo','-'])
        return np.frombuffer(raw,'uint8').reshape(h,w,3)
    def psnr(tile,ref):
        mse=np.mean((luma(tile)-luma(ref))**2)
        return 10*np.log10(255**2/max(1e-9,mse))
    contact=np.asarray(Image.open(OUT/'hen_tap3_contact.jpg'))
    pairs=np.asarray(Image.open(OUT/'before_after.jpg'))
    checks={'contact':[],'G':[],'H':[]}
    for i,f in enumerate(range(0,4416,75)):
        x,y=22+i%10*160,82+i//10*295
        checks['contact'].append(psnr(contact[y:y+256,x:x+144],thumb(MOVIE,f,144,256)))
    for i,t in enumerate(PAIR_SECONDS):
        x,y=22+i%5*444,102+i//5*438
        for k,p,dx in [('G',G,0),('H',MOVIE,213)]:
            checks[k].append(psnr(pairs[y:y+368,x+dx:x+dx+207],thumb(p,t*30,207,368)))
    result={k:{'count':len(v),'minPSNR':round(float(min(v)),2)} for k,v in checks.items()}
    print(json.dumps(result),flush=True)
    if min(x['minPSNR'] for x in result.values())<39:
        raise ValueError('Ô ảnh sai nguồn')
    save('restore-sheets',result)


def red_gallery():
    folder=WORK/'sign-review'
    tracks=json.loads((folder/'tracks.json').read_text())['tracks']
    groups=json.loads((folder/'groups.json').read_text())
    panels=set(json.loads((folder/'panels.json').read_text()))
    chosen=[]
    for beat in dict.fromkeys(g['beat'] for g in groups):
        shortlist=[tracks[g['first']] for g in groups if g['beat']==beat]
        def score(item):
            box=item['best']
            return ((item['id'] in panels),min(3.5,box['width']/box['height'])*box['count']**.6)
        ordered=sorted(shortlist,key=score,reverse=True)
        picks=[]
        for track in ordered:
            if all(abs(track['bestFrame']-t['bestFrame'])>12 or
                   abs(track['best']['x']-t['best']['x'])>18 or abs(track['best']['y']-t['best']['y'])>18 for t in picks):
                picks.append(track)
                if len(picks)==4:
                    break
        chosen.extend(t['id'] for t in picks)
    for start in range(0,len(chosen),48):
        sheet=Image.new('RGB',(8*113,6*73),'#141414')
        for j,id in enumerate(chosen[start:start+48]):
            with Image.open(folder/('signs-%03d.jpg'%(id//81))) as page:
                x,y=id%9*113,id%81//9*73
                sheet.paste(page.crop((x,y,x+113,y+73)),(j%8*113,j//8*73))
        sheet.save(folder/f'restore-red-{start//48}.jpg',quality=95,subsampling=0)
    result={'tracks':len(tracks),'groups':len(groups),'panels':len(panels),'inspected':chosen}
    save('restore-red',result)
    print(len(chosen),'ô ưu tiên',flush=True)


if __name__=='__main__':
    actions={'frames':frame_audit,'identity':identity,'skin':warmth,'sheets':sheets,'red':red_gallery,'background':background}
    parser=argparse.ArgumentParser()
    parser.add_argument('check',choices=actions)
    actions[parser.parse_args().check]()
