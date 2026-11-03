"""Small stdlib-only PNG reader/cropper for unretouched evidence pixels (8-bit RGB/RGBA)."""
import struct, zlib, binascii

def read_png(path):
    data=open(path,'rb').read(); assert data[:8]==b'\x89PNG\r\n\x1a\n'
    at=8; compressed=b''
    while at<len(data):
        n=struct.unpack('>I',data[at:at+4])[0];kind=data[at+4:at+8];chunk=data[at+8:at+8+n];at+=12+n
        if kind==b'IHDR':
            w,h,depth,color,_,_,interlace=struct.unpack('>IIBBBBB',chunk);assert depth==8 and color in (2,6) and not interlace
        if kind==b'IDAT':compressed+=chunk
    bpp=3 if color==2 else 4;stride=w*bpp;raw=zlib.decompress(compressed);out=bytearray(h*stride)
    for y in range(h):
        mode=raw[y*(stride+1)];line=raw[y*(stride+1)+1:(y+1)*(stride+1)]
        for x,value in enumerate(line):
            left=out[y*stride+x-bpp] if x>=bpp else 0;up=out[(y-1)*stride+x] if y else 0;corner=out[(y-1)*stride+x-bpp] if y and x>=bpp else 0
            if mode==1:value+=left
            elif mode==2:value+=up
            elif mode==3:value+=(left+up)//2
            elif mode==4:
                p=left+up-corner;a=abs(p-left);b=abs(p-up);c=abs(p-corner);value+=left if a<=b and a<=c else up if b<=c else corner
            out[y*stride+x]=value&255
    return w,h,bpp,out

def write_png(path,w,h,bpp,pixels):
    def chunk(kind,payload):return struct.pack('>I',len(payload))+kind+payload+struct.pack('>I',binascii.crc32(kind+payload)&0xffffffff)
    rows=b''.join(b'\0'+bytes(pixels[y*w*bpp:(y+1)*w*bpp]) for y in range(h))
    open(path,'wb').write(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2 if bpp==3 else 6,0,0,0))+chunk(b'IDAT',zlib.compress(rows,9))+chunk(b'IEND',b''))

def crop(source,target,box,scale=1):
    w,h,bpp,data=read_png(source);x0,y0,x1,y1=[round(n) for n in box];x0=max(0,x0);y0=max(0,y0);x1=min(w,x1);y1=min(h,y1);cw=(x1-x0)*scale;ch=(y1-y0)*scale;out=bytearray(cw*ch*bpp)
    for y in range(ch):
        for x in range(cw):
            origin=((y0+y//scale)*w+x0+x//scale)*bpp;dest=(y*cw+x)*bpp;out[dest:dest+bpp]=data[origin:origin+bpp]
    write_png(target,cw,ch,bpp,out)

if __name__=='__main__':
    import sys
    crop(sys.argv[1],sys.argv[2],[float(x) for x in sys.argv[3].split(',')],int(sys.argv[4]) if len(sys.argv)>4 else 1)
