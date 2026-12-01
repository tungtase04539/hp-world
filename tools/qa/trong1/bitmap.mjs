// Read-only photographic measurement helpers. Outputs belong outside the repo.
import fs from 'node:fs';
export function readBmp(file){const b=fs.readFileSync(file),offset=b.readUInt32LE(10),width=b.readInt32LE(18),height=Math.abs(b.readInt32LE(22)),down=b.readInt32LE(22)<0,bits=b.readUInt16LE(28),stride=Math.ceil(width*bits/32)*4;if(bits!==24||b.readUInt32LE(30)!==0)throw Error('24-bit uncompressed BMP required');
  const get=(x,y)=>{x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=width||y>=height)return [0,0,0];const i=offset+(down?y:height-y-1)*stride+x*3;return [b[i+2],b[i+1],b[i]];};
  const set=(x,y,rgb)=>{x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=width||y>=height)return;const i=offset+(down?y:height-y-1)*stride+x*3;b[i]=rgb[2];b[i+1]=rgb[1];b[i+2]=rgb[0];};
  const line=(a,c,rgb)=>{const n=Math.ceil(Math.hypot(c[0]-a[0],c[1]-a[1]));for(let i=0;i<=n;i++)set(a[0]+(c[0]-a[0])*i/n,a[1]+(c[1]-a[1])*i/n,rgb);};
  const digits=['111101101101111','010110010010111','111001111100111','111001111001111','101101111001001','111100111001111','111100111101111','111001001001001','111101111101111','111101111001111'];
  const label=(value,x,y,rgb=[255,0,0])=>{for(const d of String(value)){const glyph=digits[Number(d)];if(glyph)for(let j=0;j<15;j++)if(glyph[j]==='1')for(let a=0;a<2;a++)for(let c=0;c<2;c++)set(x+(j%3)*2+a,y+Math.floor(j/3)*2+c,rgb);x+=8;}};
  return {width,height,get,set,line,label,save:file=>fs.writeFileSync(file,b)};
}
