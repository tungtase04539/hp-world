"""Private pixel measurements and original/final sheets; stdlib + macOS sips.

Inputs are the five specifically attached originals and this job's raw PNGs.
Nothing produced by this tool is a runtime asset or belongs in a commit.
"""
import argparse, json, math, statistics, struct, subprocess, zlib
from pathlib import Path

p=argparse.ArgumentParser();p.add_argument('--out',type=Path,required=True);a=p.parse_args();E=a.out

class Bitmap:
    def __init__(self,path):
        target=path.with_suffix('.bmp')
        if path.suffix!='.bmp':subprocess.run(['sips','-s','format','bmp',str(path),'--out',str(target)],check=True,timeout=30,stdout=subprocess.DEVNULL)
        b=target.read_bytes();self.data=b;self.off=struct.unpack_from('<I',b,10)[0]
        self.w,self.h=struct.unpack_from('<ii',b,18);self.bits=struct.unpack_from('<H',b,28)[0];assert self.bits in (24,32)
        self.stride=((self.w*self.bits+31)//32)*4
    def pixel(self,x,y):
        x=max(0,min(self.w-1,round(x)));y=max(0,min(abs(self.h)-1,round(y)))
        q=self.off+(abs(self.h)-1-y if self.h>0 else y)*self.stride+x*(self.bits//8)
        return list(self.data[q:q+3][::-1])
    def patch(self,x,y,r=3):
        points=[self.pixel(x+dx,y+dy) for dx in range(-r,r+1) for dy in range(-r,r+1)]
        return [statistics.median(p[i] for p in points) for i in range(3)]
    def rgb(self):
        out=bytearray(self.w*abs(self.h)*3)
        for y in range(abs(self.h)):
            for x in range(self.w):
                q=(y*self.w+x)*3;out[q:q+3]=bytes(self.pixel(x,y))
        return out

def png(path,w,h,data):
    def chunk(k,d):return struct.pack('>I',len(d))+k+d+struct.pack('>I',zlib.crc32(k+d))
    raw=b''.join(b'\0'+data[y*w*3:(y+1)*w*3] for y in range(h))
    path.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(raw))+chunk(b'IEND',b''))

def lab(rgb):
    c=[v/255 for v in rgb];c=[v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in c]
    xyz=[sum(c[i]*row[i] for i in range(3))/white for row,white in [([.4124564,.3575761,.1804375],.95047),([.2126729,.7151522,.072175],1),([.0193339,.119192,.9503041],1.08883)]]
    f=[v**(1/3) if v>.008856 else 7.787*v+16/116 for v in xyz]
    return [116*f[1]-16,500*(f[0]-f[1]),200*(f[1]-f[2])]
def delta(a,b):return math.dist(lab(a),lab(b))
def med(rows):return [statistics.median(r[i] for r in rows) for i in range(3)]

def floorProject(x,z):
    length=math.hypot(3.36,6.5);dy=-3.36;dz=z-6.5
    depth=-3.36/length*dy-6.5/length*dz;up=6.5/length*dy-3.36/length*dz
    focal=600/math.tan(math.radians(65/2));return (800+focal*x/depth,600-focal*up/depth)

native=json.loads((E/'native-all.json').read_text());survey=json.loads((E/'survey.json').read_text())
captures=[r for r in native['runs'] if 'shots' in r]
measurements={'private':True,'source':'five owner originals only; raw native Metal screenshots','sheets':[], 'views':[], 'renderedFloor':[]}
for name in ['N000','N010','N001','N003','N005']:
    original=Bitmap(E/(name+'.bmp'));images=[original,Bitmap(E/('final-T1-'+name+'.png')),Bitmap(E/('final-T3-'+name+'.png'))]
    width,height=4800,1200;data=bytearray(width*height*3)
    for j,image in enumerate(images):
        pixels=image.rgb()
        for y in range(height):data[(y*width+j*1600)*3:(y*width+j*1600+1600)*3]=pixels[y*4800:(y+1)*4800]
    sheet='private-'+name+'-photo-T1-T3.png';png(E/sheet,width,height,data);measurements['sheets'].append({'file':sheet,'order':['original','final T1','final T3']})
    for tier in [1,3]:
        row=next(r for r in captures if r['kind']=='final' and r['tier']==tier)
        projected=row['shotMetrics'][name]['projectedTies'];ties=[]
        if name=='N005':
            ring=[floorProject(3.2*math.cos(i*math.pi/360),3.2*math.sin(i*math.pi/360)) for i in range(720)]
            projected={'ringFar':min(ring,key=lambda p:p[1]),'ringNear':max(ring,key=lambda p:p[1]),'ringLeft':min(ring,key=lambda p:p[0]),'ringRight':max(ring,key=lambda p:p[0]),'medallion':floorProject(0,0)}
        for key,want in survey['views'][name]['tiePoints'].items():
            if key in projected:
                err=math.dist(projected[key],want);ties.append({'key':key,'original':want,'finalProjectedGeometry':projected[key],'errorPx':err,'limitPx':100,'pass':err<=100})
        # These are geometric projections, never a claim that an occluded point
        # is visible. Silhouette/occlusion is scored separately by image review.
        measurements['views'].append({'view':name,'tier':tier,'tiePoints':ties,'withinTolerance':sum(t['pass'] for t in ties),
            'visibilityCaveat':'projected geometry may be hidden by the eave; no visible tie-point certificate follows'})

# Independent rectification of rendered N005 pixels using the frozen real
# perspective camera. This is deliberately separate from the native canvas.
for tier in [1,3]:
    image=Bitmap(E/('final-T'+str(tier)+'-N005.png'));size=1024;data=bytearray(size*size*3)
    for y in range(size):
        for x in range(size):
            px,py=floorProject((x-size/2)/(size*.46)*3.2,(y-size/2)/(size*.46)*3.2)
            q=(y*size+x)*3;data[q:q+3]=bytes(image.pixel(px,py))
    name='rendered-floor-T'+str(tier)+'-rectified.png';png(E/name,size,size,data)
    def at(radius,angle):
        return image.patch(*floorProject(3.2*radius*math.cos(angle),3.2*radius*math.sin(angle)),r=2)
    red=[]
    for i in range(1024):
        rgb=at(.84,i*math.pi/512);red.append(rgb[0]>1.27*max(1,rgb[1]) and rgb[0]>1.30*max(1,rgb[2]))
    # Median over neighbouring angular samples removes single grain pixels.
    red=[sum(red[(i+j)%1024] for j in range(-2,3))>=3 for i in range(1024)]
    redRuns=sum(red[i] and not red[(i-1)%1024] for i in range(1024))
    radii=[]
    for i in range(180):
        angle=i*math.pi/90;best=None
        for j in range(31):
            r=.97+j*.002
            diff=sum(at(r+.008,angle))/3-sum(at(r-.008,angle))/3
            if best is None or diff>best[0]:best=(diff,r)
        radii.append(best[1])
    error=(max(radii)-min(radii))/statistics.mean(radii)
    measurements['renderedFloor'].append({'tier':tier,'file':name,'outerRedTips':redRuns,'requiredTips':16,'ringCircularityError':error,'limit':.03,'pass':redRuns==16 and error<=.03})

# Explicit corrected patch annotations: the first coarse survey annotations
# crossed coloured brackets / neighbouring floor cells. Keep survey.json intact
# and disclose the correction; do not change any frozen acceptance threshold.
orig0=Bitmap(E/'N000.bmp');orig5=Bitmap(E/'N005.bmp')
photo={'shafts':('N000',[(605,800),(611,890),(940,817)]),'cream':('N000',[(666,517),(768,519),(864,520)]),'tiles':('N000',[(717,572),(814,577),(891,587)])}
def originalFloor(x,y):
    u=(x-512)/(1024*.46);v=(512-y)/(1024*.46);d=1+.496*v
    return [850+(600*u-25*v)/d,620-224*v/d]
for key,points in {'red':[(490,854),(760,754),(240,768)],'grey':[(310,745),(720,640),(640,290)],'floorCream':[(450,450),(575,450),(440,570)],'black':[(512,35),(980,512),(512,980)]}.items():
    photo[key]=('N005',[originalFloor(*q) for q in points])
photo['granito']=('N005',[(100,800),(1300,1050),(600,1100)])
patchData={'annotationCorrection':'Original survey.json is retained. These manual class annotations replace coarse patches that hit brackets or a neighbouring cell. Threshold remains median deltaE76 <= 15.','photo':{}}
for key,(name,points) in photo.items():
    im=orig0 if name=='N000' else orig5
    patchData['photo'][key]={'photo':name+'.jpg','samples':[{'xy':q,'rgb':im.patch(*q),'Lab':lab(im.patch(*q))} for q in points]}
finalPoints={'shafts':('N000',[(504,600),(500,700),(489,800)]),'cream':('N000',[(650,445),(750,445),(850,445)]),'tiles':('N001',[(1150,484),(1200,480),(1250,484)])}
# Actual rendered-floor points picked in local metres and projected from the
# frozen camera; three samples per class, with colour/light differences exposed.
for key,points in {'red':[(0,-2.7),(-2.1,1.3),(2.1,1.3)],'grey':[(-1.2,-1.8),(1.2,-1.8),(1.8,.4)],'floorCream':[(-.4,-.4),(.4,-.4),(-.4,.4)],'black':[(0,-3.1),(-3.1,0),(0,3.1)],'granito':[(-3.7,0),(3.7,0),(0,3.7)]}.items():
    finalPoints[key]=('N005',[floorProject(*q) for q in points])
patchData['comparisons']=[]
photoCream=med([s['rgb'] for s in patchData['photo']['cream']['samples']])
for tier in [1,3]:
    creamImage=Bitmap(E/('final-T'+str(tier)+'-N000.png'));finalCream=med([creamImage.patch(*q) for q in finalPoints['cream'][1]])
    # Exposure is a single luminance multiplier, not a channel-wise colour fit.
    exposure=sum(photoCream)/sum(finalCream)
    for key,(name,points) in finalPoints.items():
        im=Bitmap(E/('final-T'+str(tier)+'-'+name+'.png'));samples=[]
        ref=med([s['rgb'] for s in patchData['photo'][key]['samples']])
        for q in points:
            rgb=im.patch(*q);normal=[max(0,min(255,v*exposure)) for v in rgb]
            samples.append({'xy':q,'rgb':rgb,'Lab':lab(rgb),'normalisedRGB':normal,'normalisedLab':lab(normal),'deltaE76':delta(normal,ref)})
        value=statistics.median(s['deltaE76'] for s in samples)
        patchData['comparisons'].append({'tier':tier,'class':key,'view':name,'exposureToCreamTrim':exposure,'samples':samples,'medianDeltaE76':value,'limit':15,'pass':value<=15})
(E/'palette-measured.json').write_text(json.dumps(patchData,indent=2))
measurements['palettePass']=all(v['pass'] for v in patchData['comparisons'])
(E/'image-measurements.json').write_text(json.dumps(measurements,indent=2))
print(json.dumps({'privateSheets':len(measurements['sheets']),'renderedFloor':measurements['renderedFloor'],'palettePass':measurements['palettePass']},indent=2))
