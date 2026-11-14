"""Private, offline survey of the five owner originals; no image enters the game.

Usage: python3 survey.py --photos <PHOTOREF_1411> --out <job evidence>
Only the five explicitly named JPEGs are opened. Uses macOS sips and stdlib.
Metric scale is an estimate, not a measured site survey.
"""
import argparse, hashlib, json, math, struct, subprocess, zlib
from pathlib import Path

p = argparse.ArgumentParser()
p.add_argument('--photos', type=Path, required=True)
p.add_argument('--out', type=Path, required=True)
a = p.parse_args()
a.out.mkdir(parents=True, exist_ok=True)

def png(path, w, h, data):
    def chunk(k, d):
        return struct.pack('>I', len(d)) + k + d + struct.pack('>I', zlib.crc32(k+d))
    raw = b''.join(b'\0'+data[y*w*3:(y+1)*w*3] for y in range(h))
    path.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(raw))+chunk(b'IEND',b''))

def bmp(name):
    target = a.out / (name+'.bmp')
    source = a.photos / (name+'.jpg')
    subprocess.run(['sips','-s','format','bmp',str(source),'--out',str(target)],check=True,timeout=30,stdout=subprocess.DEVNULL)
    b=target.read_bytes(); off=struct.unpack_from('<I',b,10)[0]
    w,h=struct.unpack_from('<ii',b,18); bits=struct.unpack_from('<H',b,28)[0]
    assert bits in (24,32)
    stride=((w*bits+31)//32)*4
    def pixel(x,y):
        x=max(0,min(w-1,round(x))); y=max(0,min(abs(h)-1,round(y)))
        q=off+(abs(h)-1-y if h>0 else y)*stride+x*(bits//8)
        return list(b[q:q+3][::-1])
    return pixel, hashlib.sha256(source.read_bytes()).hexdigest()

images={n:bmp(n) for n in ['N000','N001','N003','N005','N010']}
patches={
 'shafts':('N000',[(605,800),(611,890),(940,817)]),
 'cream':('N000',[(705,681),(817,693),(1040,701)]),
 'tiles':('N000',[(717,572),(814,577),(891,587)]),
 'red':('N005',[(771,903),(1283,833),(355,697)]),
 'grey':('N005',[(602,506),(402,802),(1164,640)]),
 'floorCream':('N005',[(803,593),(1065,814),(551,831)]),
 'black':('N005',[(703,1013),(1430,871),(217,689)]),
 'granito':('N005',[(651,1110),(92,982),(1461,1100)])}

def lab(rgb):
    c=[v/255 for v in rgb]; c=[v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in c]
    xyz=[sum(c[i]*row[i] for i in range(3)) / white for row,white in [([.4124564,.3575761,.1804375],.95047),([.2126729,.7151522,.072175],1),([.0193339,.119192,.9503041],1.08883)]]
    f=[v**(1/3) if v>.008856 else 7.787*v+16/116 for v in xyz]
    return [116*f[1]-16,500*(f[0]-f[1]),200*(f[1]-f[2])]

palette={}
for key,(name,coords) in patches.items():
    samples=[]
    for x,y in coords:
        values=[images[name][0](x+dx,y+dy) for dx in range(-3,4) for dy in range(-3,4)]
        rgb=[sorted(v[i] for v in values)[len(values)//2] for i in range(3)]
        samples.append({'xy':[x,y],'rgb':rgb,'Lab':lab(rgb)})
    palette[key]={'photo':name+'.jpg','patchRadius':3,'samples':samples}

# Perspective rectification: the projected medallion centre is not the ellipse
# centre. Fit the outer ring's far/near extrema and left/right tangencies.
# x' = 850 + (600*x - 25*z)/(1+.496*z),
# y' = 620 - 224*z/(1+.496*z); outer ring radius = 1.
size=1024; pixels=bytearray(size*size*3)
for y in range(size):
    for x in range(size):
        u=(x-size/2)/(size*.46); v=(size/2-y)/(size*.46)
        d=1+.496*v
        q=images['N005'][0](850+(600*u-25*v)/d,620-224*v/d)
        at=(y*size+x)*3; pixels[at:at+3]=bytes(q)
png(a.out/'N005-rectified.png',size,size,pixels)

ties={
 'N000':{'lowerLeft':[246,650],'lowerRight':[1254,684],'upperLeft':[423,449],'upperRight':[1096,487],'peak':[751,288],'deckCentre':[752,1048]},
 'N010':{'lowerLeft':[490,590],'lowerRight':[1241,610],'upperLeft':[613,455],'upperRight':[1106,468],'peak':[855,335],'deckCentre':[865,875]},
 'N001':{'lowerLeft':[926,576],'lowerRight':[1535,580],'upperLeft':[1005,464],'upperRight':[1429,442],'peak':[1224,346],'deckCentre':[1211,775]},
 'N003':{'lowerLeft':[0,443],'lowerRight':[593,495],'upperLeft':[44,335],'upperRight':[514,365],'peak':[305,234],'deckCentre':[275,706]},
 'N005':{'ringFar':[833,470],'ringNear':[900,1065],'ringLeft':[158,768],'ringRight':[1542,768],'medallion':[850,620]}}
survey={
 'frozenBeforeBuild':True,'date':'2026-11-14','units':'metres',
 'origin':{'anchor':'LM.nhaken','xz':[475,-153],'y':'groundHeightNoDeck at unchanged anchor'},
 'orientation':{'front':'N010 entrance','localZ':[.631,.775],'localX':[.775,-.631],'theta':math.atan2(.631,.775)},
 'scaleEvidence':'Metric scale is estimated from the mapped 12 m fabric clearance and three ordinary approach risers. No tape measurement or photogrammetric scale marker exists. Original photos constrain ratios; uncertainty is explicit.',
 'dimensions':{'deckRadius':5.2,'deckY':.54,'riser':.18,'tread':.35,'approachWidth':3.2,'columnRadius':4.8,'shaftRadius':.255,'capitalY':4.35,'entablatureTop':4.72,'lowerSpan':12.6,'lowerEave':4.85,'lowerTop':5.85,'drumTop':6.70,'upperSpan':8.82,'upperEave':6.86,'upperPeak':8.28,'finialTop':8.64,'railHeight':.65},
 'bays':{'columns':8,'spacingDegrees':45,'roofPlanesPerLevel':8,'ventOpeningsPerSide':3},
 'ratios':{'upperToLowerSpan':.70,'clearColumnToLowerSpan':(4.35-.54)/12.6,'visibleDrumToLowerSpan':.85/12.6},
 'photoRatioProof':{'N000':{'rawUpperToLowerSpan':(1096-423)/(1254-246),'perspectiveCorrection':'upper roof is farther from eye than lower near eave; corrected estimate .70','correctedRange':[.68,.74]},'N010':{'rawUpperToLowerSpan':(1106-613)/(1241-490),'correctedRange':[.68,.74]},'N001':{'rawUpperToLowerSpan':424/609,'correctedRange':[.68,.75]},'N003':{'note':'left lower eave clips source; constrains drum and column ratios, not full width'}},
 'uncertainty':{'absoluteScaleFraction':.15,'roofRatioFraction':.04,'deckHeightMetres':.09,'railHeightMetres':.06,'reason':'Single-camera originals with unknown lens/pose, vegetation occlusion, no surveyed scale'},
 'frozenAcceptance':{'dimensionFraction':.05,'ratioFraction':.05,'equalSideFraction':.02,'angleDegrees':1,'tiePointDiagonalFraction':.05,'paletteDeltaE76':15,'ringCircularityFraction':.03},
 'views':{n:{'source':n+'.jpg','size':[1600,1200],'sha256':images[n][1],'tiePoints':t} for n,t in ties.items()},
 'floorRectification':{'method':'plane homography estimated from circular black border and central medallion; independent layout reference, not a game texture','matrix':[[600,397.6,850],[0,83.52,620],[0,.496,1]],'output':'N005-rectified.png','notMetricSurvey':True},
 'palette':palette}
(a.out/'survey.json').write_text(json.dumps(survey,ensure_ascii=False,indent=2))
(a.out/'palette-photo.json').write_text(json.dumps(palette,indent=2))
print('SURVEY_FROZEN ratios=.70/.30238/.06746 deckY=.54; five originals; metric scale ESTIMATED')
