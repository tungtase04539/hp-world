"""Deterministic calls and ray-certified night pixels; Python standard library only."""
import argparse, hashlib, json, statistics, struct, zlib
from pathlib import Path

def png(path):
    data=path.read_bytes();assert data[:8]==b'\x89PNG\r\n\x1a\n'
    offset=8;packed=bytearray()
    while offset<len(data):
        size=struct.unpack_from('>I',data,offset)[0];kind=data[offset+4:offset+8];chunk=data[offset+8:offset+8+size];offset+=12+size
        if kind==b'IHDR':
            w,h,depth,color,compression,filtering,interlace=struct.unpack('>IIBBBBB',chunk)
            assert depth==8 and color in (2,6) and interlace==0
        elif kind==b'IDAT':packed.extend(chunk)
    channels=3 if color==2 else 4;stride=w*channels;raw=zlib.decompress(packed);rows=[];previous=bytearray(stride)
    def paeth(a,b,c):
        p=a+b-c;dist=[abs(p-a),abs(p-b),abs(p-c)];return [a,b,c][dist.index(min(dist))]
    for y in range(h):
        at=y*(stride+1);kind=raw[at];row=bytearray(raw[at+1:at+stride+1])
        for x in range(stride):
            left=row[x-channels] if x>=channels else 0;up=previous[x];corner=previous[x-channels] if x>=channels else 0
            add=0 if kind==0 else left if kind==1 else up if kind==2 else (left+up)//2 if kind==3 else paeth(left,up,corner)
            row[x]=(row[x]+add)&255
        rows.append(row);previous=row
    def sample(x,y,rx,ry):
        x,y=round(x),round(y)
        values=[rows[dy][dx*channels:dx*channels+3] for dy in range(y-ry,y+ry+1) for dx in range(x-rx,x+rx+1)]
        return [statistics.median(p[c] for p in values) for c in range(3)]
    return sample

def luma(rgb):
    values=[v/255 for v in rgb];linear=[v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in values]
    return sum(a*b for a,b in zip(linear,[.2126,.7152,.0722]))

def main():
    p=argparse.ArgumentParser();p.add_argument('--evidence',type=Path,required=True);a=p.parse_args();e=a.evidence
    source=e/'native-captures.json';data=json.loads(source.read_text());result={'source':str(source),'sourceSHA256':hashlib.sha256(source.read_bytes()).hexdigest(),'measurement':'deterministic whole-frame calls; WCAG sRGB relative luminance without exposure normalization','calls':[],'night':[]}
    for tier in (1,3):
        base=next(r for r in data['runs'] if r['kind']=='base' and r['tier']==tier)
        final=next(r for r in data['runs'] if r['kind']=='final' and r['tier']==tier)
        for view,m in base['shotMetrics'].items():
            before=m['costs']['calls']['p50'];after=final['shotMetrics'][view]['costs']['calls']['p50']
            assert m['worldEye']==final['shotMetrics'][view]['worldEye']
            assert m['worldTarget']==final['shotMetrics'][view]['worldTarget']
            result['calls'].append(dict(tier=tier,pose=view,base=before,final=after,delta=after-before,passGate=after<=before))
        sample=png(e/f'final-T{tier}-night.png');rows=[]
        for point in final['night']:
            assert point.get('distance',100)<.10,point
            role=point['role'];rgb=sample(*point['xy'],1,0 if role=='rail' else 1)
            if role in ('rail','shaft','lens'):assert point['material']=='nhaken_atlas'
            rows.append(dict(**point,rgb=rgb,luminance=luma(rgb)))
        frames={-1:next(r for r in rows if r['role']=='frame' and r['local'][0]<0),1:next(r for r in rows if r['role']=='frame' and r['local'][0]>0)}
        for row in rows:
            if row['role'] not in ('shaft','rail'):continue
            frame=frames[-1 if row['local'][0]<0 else 1];hi,lo=sorted([row['luminance'],frame['luminance']],reverse=True)
            row['contrastToFrame']=(hi+.05)/(lo+.05)
        ratios=[r['contrastToFrame'] for r in rows if 'contrastToFrame' in r]
        result['night'].append(dict(tier=tier,patches=rows,minContrast=min(ratios),threshold=4.5,passGate=min(ratios)>=4.5))
    result['passGate']=all(r['passGate'] for r in result['calls']+result['night'])
    (e/'deterministic-metrics.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps({'calls':result['calls'],'night':[{k:r[k] for k in ('tier','minContrast','passGate')} for r in result['night']],'passGate':result['passGate']}))
    raise SystemExit(0 if result['passGate'] else 1)

if __name__=='__main__':main()
