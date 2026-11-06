// Geometry constants: binding values cite the design; other choices are explicitly provisional.
export const KIT_RENDER=Object.freeze({
 positionRepairs:{f10_suburban:{'window:2':[.6,1.5,.15]},f11_estate:{'balcony:2':['w/2',1.12,'d']}}, // XD2-F10-12 authoring kits.mjs:179,245: b(position,...,{p:probability}) overwrites the JSON position; retain both authored values here.
 shopDefaults:{frame:'frame.silver',frameSign:'frame.black',paintMetal:'paint.grey',paintWood:'wood.teal',step:'step.granite',clad:'clad.cream',ton:'m.steel'}, // provisional (XB2a): first neutral/declared D3-K colour where no seeded palette selector was supplied.
 streetWidthFallback:10, // provisional (XB2a): only for synthetic records with no road/front-distance measurement.
 layoutSidewalkWidth:3, // XB1 grammar.layout default; measured xsection width is stored separately to preserve layout parity.
 cellM:300, // XB2 cell contract / DET_TILE.
 windowSill:.9, // provisional (XB2a): f123 single-window sill, reused where the module has no sill field.
 wallThickness:.2, // XD2 default for modules without a thickness.
 roofThickness:.08, // provisional (XB2a): simplest closed roof shell; XD2 leaves thickness unspecified.
 roofPitch:27, // provisional (XB2a): f123 French shophouse pitch when an RB roof pin supplies no pitch.
 mansardPitch:70, // provisional (XB2a): midpoint of the F11 source range 65-75 degrees when no draw is supplied.
 sawtoothSpan:8,sawtoothShallow:20,sawtoothSteep:60, // XD2-f456 §4.
 templeRise:.45, // provisional (XB2a): midpoint of XD2-f789 depth x .38-.52.
 roofFlare:.6,roofSag:.175,roofLift:.7, // provisional (XB2a): fallback within XD2-f789 ranges; sampled params take precedence.
 aoRatioLow:.5,aoRatioHigh:3, // XB2 canyon AO contract.
 aoMax:.38, // provisional (XB2a): maximum canyon darkening, pending XB10.
 aoSide:.5, // XB2 side/rear/party half-strength contract.
 revealAO:.72, // provisional (XB2a): fixed reveal factor, pending XB10.
 shelter:.8, // XD6 §5.1 range .7-.9; balcony/awning/slab coverage uses its midpoint.
 shelterNormalMin:.4,shelterStoreys:1, // provisional (XB2a): a face within one ground-storey under a cover with |normal.y|>.4 receives shelter.
 hipSubdivisions:4, // provisional (XB2a): finite-edge-distance roof sampling; pending a straight-skeleton replacement.
 capReferenceFrontageM:40, // provisional (XB2a): F789 frontage scaling reference until DESIGN supplies a separate reference span per family.
 roofSegments:{T3:[14,6],T2:[14,6],T2M:[10,4],T1:[7,3]}, // provisional (XB2a): subdivision reduction of js/lm/kit.js vnRoof's authored 14x6 reference.
 emitInset:.05, // XD2-f123 §6.
 interiorDark:'#172126', // provisional (XB2a): unlit interior token in token-only previews, pending XB10.
 duskStart:17+40/60,duskEnd:18.5, // D3-K §7 / XD1 dusk curve.
 dawnStart:5.5,dawnEnd:6.5, // provisional (XB2a): mirrored one-hour dawn transition; XB4 supplies the final curve.
 nightChurn:.15, // XD2-f123 §6: fraction re-sampled, not fraction of boolean states flipped.
 nightCurtain:[.4,1],nightTV:.02, // XD2-f123 §6.
 nightColours:{warm:'#FFD9A0',cool:'#E8F4FF',tv:'#BFE6FF'}, // XD2-f123 §6.
 shopLuxGain:[0,.55,.8,1.1],shopSecurityGain:.15,shopSignGain:.9, // D3-K §7 interior/sign gain, closed perforated/glass security glow.
 cylinderSegments:{T3:12,T2:10,T2M:6,T1:6}, // XD2-f123 §7, temple column 12/8/6; T2 provisional (XB2a) interpolation.
 clutterLimit:{T3:Infinity,T2:Infinity,T2M:3,T1:1,T0:0}, // XD2-f123 §7.
 fragmentation:.3, // XB2 batch contract.
 partyTolerance:.3, // XB1 adjacency contract.
 seamTolerance:.001, // XB2 wall acceptance.
 coplanarGridM:8, // provisional (XB2a): spatial lookup size only; polygon subtraction and resulting geometry are independent of this value.
 roofClearance:.6,roofTankRearProbability:.7, // XD2-f123 roofSet.clutter.placement.
 gutterWidth:.08, // provisional (XB2a): only used for prose-only gutter placement.
 moduleDefaults:{bay:4,depth:1.1,length:6,canopyH:2.8,columnR:.15,span:10,rise:2,monitorW:3,windowW:1.4}, // provisional (XB2a): safe reference-expression context where a family has no sampled field.
 podium:{area:900,floors:12,probability:.6,min:3,max:6}, // XD2-f456 §3, tower setback above podium.
 siteInfill:.65, // provisional (XB2a): midpoint of F12 brick-infill .3-1.0, until an occupancy draw is supplied.
 f12ForecourtMargin:3, // XD2-F10-12 petrol ground margin.
 kioskFrontInset:.02, // provisional (XB2a): separate front card from shell; opening replaces that shell region.
 panelThickness:.06, // F12 hoarding module size, reused for blank fascia side panels.
 f12Placement:{columnRun:.35,islandRun:.3,shopDepth:.75,totemSide:.45}, // provisional (XB2a): symmetric distribution of authored free-standing modules on the surveyed lot.
 temporaryPitch:9, // provisional (XB2a): midpoint of F12 shack roof 6-12 degrees, when no pitch is sampled.
 shadow:{T3:{live:2,radius:120,cached:1,cachedRadius:250},T2:{live:2,radius:150,cached:0},T2M:{live:1,radius:60,cached:0},T1:{live:0,radius:0,cached:0},T0:{live:0,radius:0,cached:0}}, // GFX_BUILD_PLAN §3, supplied XB2 task.
});
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
/** Fifth argument is the encoded attribute; omitted for ordinary LOD-only calculations. */
export function kitDitherKeep(k,L,x,y,kitBld=4+k){
 if(Math.floor(kitBld/4)===0)return true;
 if(!Number.isFinite(L)||L>=3||k<0||k>2||Math.abs(L-k)>=1)return false;
 if(L===k)return true;const phase=BAYER[((Math.floor(y)%4+4)%4)*4+(Math.floor(x)%4+4)%4],threshold=(phase+.5)/16;
 return L>k?threshold>=L-k:threshold<1-(k-L);
}
export const KIT_DITHER_GLSL=/* glsl */`
uniform sampler2D kitFade;
uniform float kitFadeWidth;
float kitBayer(vec2 pixel) {
 ivec2 p=ivec2(mod(floor(pixel),4.0));
 int b[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);
 return (float(b[p.y*4+p.x])+0.5)/16.0;
}
bool kitDitherKeep(float k,float L,vec2 pixel) {
 if(L>=3.0 || abs(L-k)>=1.0 || k>2.0)return false;
 if(L==k)return true;
 float threshold=kitBayer(pixel);
 return L>k ? threshold>=L-k : threshold<1.0-(k-L);
}
bool kitFadeKeep(float encoded,vec2 pixel) {
 int b=int(floor(encoded/4.0));
 if(b==0)return true;
 ivec2 size=textureSize(kitFade,0);
 int width=max(1,min(size.x,int(kitFadeWidth+0.5)));
 b=clamp(b,0,width*size.y-1);
 ivec2 tc=clamp(ivec2(b%width,b/width),ivec2(0),size-ivec2(1));
 float L=texelFetch(kitFade,tc,0).r*3.0;
 return kitDitherKeep(mod(encoded,4.0),L,pixel);
}
`;
