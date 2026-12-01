// One collision budget for every label on a map frame. Coordinates are canvas pixels.
export function createLabelPlacer(width,height,ppm,measure,exclusions=[]) {
  const boxes=[...exclusions], identities=new Set();
  return {
    claim(text,x,y,size=11,key=text,bounds) {
      if(!text || identities.has(key))return false;
      const metric=measure?.(text),measured=bounds?{...metric,...bounds}:metric;
      const half=measured?measured.width/2:Math.max(20,text.length*size*.29), h=measured?.height??size+5;
      if(x-half<4||x+half>width-4||y-h/2<4||y+h/2>height-4)return false;
      if(boxes.some(b=>x-half<b[2]&&x+half>b[0]&&y-h/2<b[3]&&y+h/2>b[1]))return false;
      boxes.push([x-half,y-h/2,x+half,y+h/2]);identities.add(key);return true;
    },
    showMinor:ppm>=.55,
    showStreet:ppm>=.35,
  };
}
