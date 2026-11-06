// Ignore background and the outermost 2% of foreground samples. A silhouette or
// one bright roof pixel must not let an otherwise flat black elevation pass.
export const ELEVATION_RANGE_MIN=.03;
export function elevationLuminance(pixels){
 const values=[];
 for(let i=0;i<pixels.length;i+=4)if(pixels[i]!==pixels[0]||pixels[i+1]!==pixels[1]||pixels[i+2]!==pixels[2])values.push((.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2])/255);
 values.sort((a,b)=>a-b);const low=values[Math.floor(values.length*.02)]??0,high=values[Math.floor((values.length-1)*.98)]??0;
 return {foregroundPixels:values.length,low,high,range:high-low,minimumRange:ELEVATION_RANGE_MIN,ok:values.length>0&&high-low>ELEVATION_RANGE_MIN};
}
