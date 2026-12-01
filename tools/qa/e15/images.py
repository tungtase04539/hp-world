"""Dependency-free PNG reads/crops and lens-footprint metrics (Chrome PNG, 8-bit RGB/RGBA)."""
import json, struct, zlib, math
from pathlib import Path

def read_png_slow(path):
    data=Path(path).read_bytes(); pos=8; chunks=[]
    while pos<len(data):
        n=struct.unpack('>I',data[pos:pos+4])[0];kind=data[pos+4:pos+8];p=data[pos+8:pos+8+n];pos+=n+12
        if kind==b'IHDR': w,h,depth,color,*_=struct.unpack('>IIBBBBB',p)
        if kind==b'IDAT':chunks.append(p)
    assert depth==8 and color in (2,6),(depth,color)
    bpp=3 if color==2 else 4;raw=zlib.decompress(b''.join(chunks));stride=w*bpp;rows=[];prev=bytearray(stride);o=0
    for y in range(h):
        filt=raw[o];row=bytearray(raw[o+1:o+1+stride]);o+=stride+1
        for x in range(stride):
            a=row[x-bpp] if x>=bpp else 0;b=prev[x];c=prev[x-bpp] if x>=bpp else 0
            if filt==1:v=a
            elif filt==2:v=b
            elif filt==3:v=(a+b)//2
            elif filt==4:
                p=a+b-c;pa=abs(p-a);pb=abs(p-b);pc=abs(p-c);v=a if pa<=pb and pa<=pc else b if pb<=pc else c
            else:v=0
            row[x]=(row[x]+v)&255
        rows.extend(tuple(row[x:x+3]) for x in range(0,stride,bpp));prev=row
    return w,h,rows

# Debian's system libpng avoids a Python loop over every compressed scanline.
# No pip dependency and no copied library code.
import ctypes, ctypes.util
class PNGImage(ctypes.Structure):
    _fields_=[('opaque',ctypes.c_void_p),('version',ctypes.c_uint32),('width',ctypes.c_uint32),('height',ctypes.c_uint32),('format',ctypes.c_uint32),('flags',ctypes.c_uint32),('colormap_entries',ctypes.c_uint32),('warning_or_error',ctypes.c_uint32),('message',ctypes.c_char*64)]
def read_png(path):
    name=ctypes.util.find_library('png16')
    if not name:return read_png_slow(path)
    lib=ctypes.CDLL(name);im=PNGImage();im.version=1
    lib.png_image_begin_read_from_file.argtypes=[ctypes.POINTER(PNGImage),ctypes.c_char_p]
    lib.png_image_finish_read.argtypes=[ctypes.POINTER(PNGImage),ctypes.c_void_p,ctypes.c_void_p,ctypes.c_int32,ctypes.c_void_p]
    lib.png_image_free.argtypes=[ctypes.POINTER(PNGImage)]
    assert lib.png_image_begin_read_from_file(ctypes.byref(im),str(path).encode()),im.message
    im.format=2;buf=ctypes.create_string_buffer(im.width*im.height*3)
    assert lib.png_image_finish_read(ctypes.byref(im),None,buf,0,None),im.message
    w,h=im.width,im.height;lib.png_image_free(ctypes.byref(im));raw=buf.raw
    return w,h,list(zip(raw[0::3],raw[1::3],raw[2::3]))

def write_png(path,w,h,pixels):
    def chunk(k,p):return struct.pack('>I',len(p))+k+p+struct.pack('>I',zlib.crc32(k+p)&0xffffffff)
    raw=b''.join(b'\0'+bytes(v for p in pixels[y*w:(y+1)*w] for v in p) for y in range(h))
    Path(path).write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(raw,6))+chunk(b'IEND',b''))

def raster(polys,w,h,offset=(.5,.5)):
    mask=set()
    for poly in polys:
        (ax,ay),(bx,by),(cx,cy)=poly;d=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy)
        if abs(d)<1e-10:continue
        for y in range(max(0,math.floor(min(ay,by,cy))),min(h,math.ceil(max(ay,by,cy)))):
            for x in range(max(0,math.floor(min(ax,bx,cx))),min(w,math.ceil(max(ax,bx,cx)))):
                u=((by-cy)*(x+offset[0]-cx)+(cx-bx)*(y+offset[1]-cy))/d;v=((cy-ay)*(x+offset[0]-cx)+(ax-cx)*(y+offset[1]-cy))/d
                if u>=0 and v>=0 and u+v<=1:mask.add(y*w+x)
    return mask

def image_metrics(folder):
    rows=json.loads((Path(folder)/'metrics.json').read_text())
    for r in rows:
        w,h,p=read_png(Path(folder)/(r['name']+'.png'));all_lens=set()
        for roi in r['rois']:all_lens |= raster(roi['polygons']['lens'],w,h)
        dilated=set()
        for i in all_lens:
            y,x=divmod(i,w)
            for dy in range(-4,5):
                for dx in range(-4,5):
                    if 0<=x+dx<w and 0<=y+dy<h:dilated.add((y+dy)*w+x+dx)
        r['saturatedOutside']=sum(min(v)>=250 and i not in dilated for i,v in enumerate(p))
        for roi in r['rois']:
            core=raster(roi['polygons']['core'],w,h);interior=core.copy()
            for offset in [(0,0),(1,0),(0,1),(1,1)]:interior &= raster(roi['polygons']['core'],w,h,offset)
            for key in ['lens','core','surround']:
                mask=raster(roi['polygons'][key],w,h)
                if key=='surround':mask-=core
                if key=='core':mask=interior
                roi[key]={'pixels':len(mask),'mean':sum(.2126*p[i][0]+.7152*p[i][1]+.0722*p[i][2] for i in mask)/max(1,len(mask)),'max':max((max(p[i]) for i in mask),default=0),'linearMean':sum(sum(weight*((p[i][j]/255)/12.92 if p[i][j]<=10.31475 else ((p[i][j]/255+.055)/1.055)**2.4) for j,weight in enumerate([.2126,.7152,.0722])) for i in mask)/max(1,len(mask))}
            roi.pop('saturatedOutside',None)
    return rows

def compare(base,after,out):
    # Re-rasterize the named input; an adjacent cache may belong to another revision.
    b=image_metrics(base);a=image_metrics(after);bm={r['name']:r for r in b};results=[]
    expected={f't{t}_{kind}_{side}_{mode}' for t in [1,3] for kind in ['sedan','hatch','suv','mpv','van','truck','scooter','underbone','bigscooter'] for side in ['front','rear'] for mode in ['day','night','night_parked']}
    assert len(b)==len(a)==108 and set(bm)=={r['name'] for r in a}==expected,'incomplete/duplicate 108-case matrix'
    for r in a:
        old=bm[r['name']]
        assert len(old['rois'])==len(r['rois'])==(1 if r['type'] in ['scooter','underbone','bigscooter'] else 2),'missing lamp ROI'
        for i,(x,y) in enumerate(zip(old['rois'],r['rois'])):
            assert y['core']['pixels']>0 and y['surround']['pixels']>0,'empty core/surround'
            gates={}
            if r['night'] and not r['parked']:
                gates={'core_at_least_base':y['core']['mean']>=x['lens']['mean'],'contrast':y['core']['mean']>=1.3*y['surround']['mean'],'glare':r['saturatedOutside']<=old['saturatedOutside']*1.25}
            elif not r['night']:gates={'day_no_glow':y['lens']['max']<=x['lens']['max']+12}
            else:gates={'parked_zero_emission':r.get('parkedEmissionMax')==0}
            results.append({'name':r['name'],'lamp':i,'roi_base':x['box'],'roi_after':y['box'],'base':{k:v for k,v in x.items() if k!='polygons'},'after':{k:v for k,v in y.items() if k!='polygons'},'saturated_outside':[old['saturatedOutside'],r['saturatedOutside']],'gates':gates})
    payload={'method':'Rec.709 display RGB, pixel-centre raster of projected lens triangles; union of all visible lenses dilated 4px (Chebyshev). Core ROI requires all four pixel corners inside its projected polygons, avoiding partial edge coverage; all core pixels excluded from surround. Linear Rec.709 is also reported alongside the stricter display-RGB contrast gate. Whole frame outside the union for saturation. No timing measurements.','base':str(base),'after':str(after),'rows':results,'failed':[{'name':r['name'],'lamp':r['lamp'],'gates':[k for k,v in r['gates'].items() if not v]} for r in results if not all(r['gates'].values())]}
    Path(out).write_text(json.dumps(payload,indent=2));return payload

def crop_pair(base,after,out,roi,reference=None):
    x,y,w,h=roi;images=[]
    for f in [base,after]+([reference] if reference else []):
        iw,ih,p=read_png(f);scale=iw/640
        # Audit reference at 1280x720: same normalized ROI, reduced to 640 before crop.
        images.append([p[min(ih-1,int((y+j)*scale))*iw+min(iw-1,int((x+i)*scale))] for j in range(h) for i in range(w)])
    dst=[]
    for j in range(h*2):
        for im in images:
            for i in range(w*2):dst.append(im[(j//2)*w+i//2])
    write_png(out,w*2*len(images),h*2,dst)

if __name__=='__main__':
    import sys
    if sys.argv[1]=='compare':
        result=compare(*sys.argv[2:5]);print(json.dumps({'rows':len(result['rows']),'failed':len(result['failed']),'examples':result['failed'][:12]}))
        sys.exit(bool(result['failed']))
