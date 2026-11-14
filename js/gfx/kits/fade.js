import {KIT_DITHER_GLSL} from './render_consts.js';

// Building identity is constant on every primitive. Fetch its fade once in
// the vertex stage; only the screen-space Bayer comparison stays per pixel.
export const KIT_FADE_VERTEX_GLSL=/* glsl */`
uniform sampler2D kitFade;
uniform float kitFadeWidth;
vec2 kitFadeAt(float encoded) {
 int b=int(floor(encoded/4.0));
 if(b==0)return vec2(-1.0,0.0);
 ivec2 size=textureSize(kitFade,0);
 int width=max(1,min(size.x,int(kitFadeWidth+0.5)));
 b=clamp(b,0,width*size.y-1);
 ivec2 tc=clamp(ivec2(b%width,b/width),ivec2(0),size-ivec2(1));
 return vec2(mod(encoded,4.0),texelFetch(kitFade,tc,0).r*3.0);
}
`;
export const KIT_FADE_FRAGMENT_GLSL=KIT_DITHER_GLSL.slice(KIT_DITHER_GLSL.indexOf('float kitBayer'),KIT_DITHER_GLSL.indexOf('bool kitFadeKeep'))+/* glsl */`
bool kitFadeKeep(vec2 fade,vec2 pixel) {
 if(fade.x<0.0)return true;
 return kitDitherKeep(fade.x,fade.y,pixel);
}
`;
