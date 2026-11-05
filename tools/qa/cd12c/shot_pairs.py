"""Lossless side-by-side RGBA PNGs using only Python's standard library."""
import pathlib,struct,zlib,binascii,json
root=pathlib.Path('/work/evidence/e3/shots');out=pathlib.Path('/work/evidence/quality/e3');out.mkdir(parents=True,exist_ok=True)
def read_png(path):
 raw=path.read_bytes();assert raw[:8]==b'\x89PNG\r\n\x1a\n';pos=8;payload=b''
 while pos<len(raw):
  n=struct.unpack('>I',raw[pos:pos+4])[0];kind=raw[pos+4:pos+8];data=raw[pos+8:pos+8+n];pos+=n+12
  if kind==b'IHDR':w,h,depth,color,comp,filt,interlace=struct.unpack('>IIBBBBB',data);assert depth==8 and color in (2,6) and interlace==0
  if kind==b'IDAT':payload+=data
 channels=3 if color==2 else 4;stride=w*channels;src=zlib.decompress(payload);rows=[];prev=bytearray(stride);pos=0
 for y in range(h):
  f=src[pos];row=bytearray(src[pos+1:pos+1+stride]);pos+=stride+1
  for x in range(stride):
   a=row[x-channels]if x>=channels else 0;b=prev[x];c=prev[x-channels]if x>=channels else 0
   if f==1:v=a
   elif f==2:v=b
   elif f==3:v=(a+b)//2
   elif f==4:
    p=a+b-c;pa,pb,pc=abs(p-a),abs(p-b),abs(p-c);v=a if pa<=pb and pa<=pc else b if pb<=pc else c
   elif f==0:v=0
   else:raise ValueError(f)
   row[x]=(row[x]+v)&255
  rows.append(bytes(row)if channels==4 else b''.join(row[x:x+3]+b'\xff'for x in range(0,stride,3)));prev=row
 return w,h,rows
def write_png(path,w,h,rows):
 def chunk(k,v):return struct.pack('>I',len(v))+k+v+struct.pack('>I',binascii.crc32(k+v)&0xffffffff)
 data=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(b''.join(b'\x00'+r for r in rows),9))+chunk(b'IEND',b'');path.write_bytes(data)
records=[]
for name in ['b7','b9','ref42']:
 a=root/f'e3-base-{name}/01.png';b=root/f'e3-final-{name}/01.png'
 if not a.exists()or not b.exists():continue
 w,h,aa=read_png(a);v,j,bb=read_png(b);assert(w,h)==(v,j)
 target=out/(name+'.png');write_png(target,w*2,h,[a+b for a,b in zip(aa,bb)]);records.append({'spot':name,'left':str(a),'right':str(b),'pair':str(target),'note':'Final is reverted baseline runtime; dynamic traffic/UI and asynchronous assets may differ.'})
(out/'index.json').write_text(json.dumps(records,indent=2));print(json.dumps(records))
