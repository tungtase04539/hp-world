// Ignore background and the outermost 2% of foreground samples. A silhouette or
// one bright roof pixel must not let an otherwise flat black elevation pass.
export const ELEVATION_RANGE_MIN=.03;
export const OPENING_LUMA_MIN=.03;
// A depth-tested part mask excludes background and occluders. Erode one pixel
// so triangle edges and neighbouring materials cannot decide the opening gate.
export function openingLuminance(pixels,mask,width,height){
 const values=[],raw=[],linear=v=>{
  v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
 };
 for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
  const p=y*width+x;
  if([p,p-1,p+1,p-width,p+width].some(i=>mask[i*4]<128))continue;
  const i=p*4;
  raw.push((.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2])/255);
  // PNG is written with ImageData (no conversion from the linear target).
  // Decode the saved screenshot's sRGB bytes for its displayed luminance.
  values.push(.2126*linear(pixels[i])+.7152*linear(pixels[i+1])+.0722*linear(pixels[i+2]));
 }
 values.sort((a,b)=>a-b);
 const minimum=values[0]??null,low=values[Math.floor(values.length*.02)]??null;
 const belowFloor=values.filter(v=>v<OPENING_LUMA_MIN).length;
 return {foregroundPixels:values.length,minimum,low,belowFloor,
  rawMinimum:raw.length?Math.min(...raw):null,
  colourSpace:'sRGB-decoded PNG',floor:OPENING_LUMA_MIN,ok:belowFloor===0};
}
export function elevationLuminance(pixels){
 const values=[];
 for(let i=0;i<pixels.length;i+=4)if(pixels[i]!==pixels[0]||pixels[i+1]!==pixels[1]||pixels[i+2]!==pixels[2])values.push((.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2])/255);
 values.sort((a,b)=>a-b);const low=values[Math.floor(values.length*.02)]??0,high=values[Math.floor((values.length-1)*.98)]??0;
 return {foregroundPixels:values.length,low,high,range:high-low,minimumRange:ELEVATION_RANGE_MIN,ok:values.length>0&&high-low>ELEVATION_RANGE_MIN};
}
