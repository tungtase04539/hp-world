// Geometry constants: binding values cite the design; other choices are explicitly provisional.
export const KIT_RENDER=Object.freeze({
 artTemple:{mieuDepth:4,mieuYard:2,mieuH:3,hallDepth:8.5,modernDepth:10,frontDepth:6,
  sanctuaryDepth:6,linkDepth:3,linkWidth:3,linkWidthFraction:.22,sanctuaryWidth:.35,
  yardDepth:4,gateDepth:3,gateWidth:9,gateH:5.2,modernGateH:7,ancestorsDepth:5,gardenDepth:4,
  hallWidthFraction:.74,podiumMin:.9,podiumMax:1.5,yardH:.04,sideBarM:3,sideBarHeight:.7,
  bellM:3.2,bellH:3.2,sideWidthFraction:.2,bonsaiFraction:.32,statueM:1.6,statueH:3.6,
  stupaM:2.2,stupaTierH:.9,stupaTaper:.83,stupaTierWeights:[.35,.45,.2],stupaPlanWeights:[.65,.2,.15],
  skirtH:1.1,skirtInset:.6,pillarM:.8,gateBeamH:.7,bellRadius:.45,bellMetalH:.9,statueWhite:'#ECE8DE',pondDepth:.3},
 // provisional (XB2aART), XD2-f789 §4: zone minima/fractions and uniform packing;
 // source modules supply gate/bell/stupa/skirt/statue sizes and authored tier/plan weights.
 artHighrise:{roofForm:'flat',parapetH:1.2,frameH:3.6,memberM:.4,frameSpan:6,frameBeamH:.45,
  finH:[4,8],finSpacing:1.5,finWidth:.55,finDepth:.9,slopedH:[6,9],slopeDegrees:[25,35],
  barSetback:2,canopyH:.2,barTreeAnchors:4,screenArea:[.3,.6],screenH:[3,4.5],
  tanks:[2,6],tankR:.5,tankH:2.5,bmuH:.15,antennas:3,antennaH:3,antennaWidth:.08,antennaSpacing:1.2,
  chamferM:1.5,glazedCornerM:2,glazedRevealM:.25},
 // provisional (XB2aART), XD2-f456 §3 and highrise_new roof/crown modules: member width,
 // frame span, fin width, canopy and antenna spacing; the remaining ranges are authored.
 artScreenClipIterations:24, // provisional (XB2aART), XD2-f456 §3: numerical fit to 30–60% of the actual roof polygon.
 artCivic:{schoolDepth:7.8,hospitalDepth:12,maxBarFraction:.28,minPlanWidth:15,minPlanDepth:12,
  linkFraction:.45,projection:.9,extraH:1.2,joinM:.1,stairWidthFraction:.2,stairExtraH:1.2,
  crownWidth:12,crownDepth:12,crownFraction:.4,crownBaseH:.6,crownPitch:29,
  arcSegments:{T3:12,T2:10,T2M:8,T1:6},gallerySlabMaxH:.3,surveyRoofStep:.35},
 // provisional (XB2aART), XD2-f789 §2: minimum hosts, fractions and arc tessellation;
 // school depth, hospital depth, projection/extra height and crown dimensions follow prose/modules.
 artIdentityStride:1024, // provisional (XB2aART), XD2-f123 §3: stable bay range per massing component.
 artFrench:{minWidth:7,minDepth:5,barFraction:.65,wingFraction:.36,avantDepth:.6,
  avantMin:.8,avantMax:1.5,towerM:3,addedSetbackM:1.05,minAddedArea:4,cantedBayM:2.5},
 // provisional (XB2aART), XD2-f123 §3 fr_shop/fr_villa: composition fractions/minimum host sizes;
 // projection, tower, setback and canted-bay sizes are the cited authored dimensions.
 artRetrofit:{awningDepth:1.3,awningThickness:.08,awningPitch:10,awningFraction:.8,acCount:3,closedWidth:3.8,closedH:2.4,closedDepth:1.1},
 // provisional (XB2aART), XD2-f123 §3 fr_shop: dimensions only where the authored module has no field.

 cardBudgetMiB:{T3:24,T2:24,T2M:8,T1:4}, // GFX_BUILD_PLAN XB2 acceptance; T0 uses T1 (XB2b decision).
 cardDensity:{T3:64,T2:64,T2M:32,T1:16,T0:16}, // T3/T2/T1: XB2b binding floor in px/metre; T2M provisional (XB2b).
 cardDimensionBlock:16, // provisional (XB2b): FULL/LITE/T1 base dimensions all divisible by compressed block width.
 cardAlphaBias:128,cardAlphaTint:16,cardAlphaClass:32, // provisional (XB2b): data alpha avoids zero-alpha RGB loss at generated mips.
 cardTintAlphaOn:240,cardEmitAlpha:192, // XB2bcFU: three separated classes; live emit identity stays in float metadata.
 cardFallbackSize:64,cardMaxLayers:256, // XB2b fallback contract; WebGL2 minimum array depth.
 cardAO:.6, // XD1 §8: AO approximation strength, no baked sunlight.
 cardInsetM:.5,cardWindowRect:[.18,.22,.64,.58], // provisional (XB2b): token fallback only; baked windows use assembler rectangles.
 cardParallaxSteps:8,cardParallaxFade:1.5,cardRoomDepth:[2.5,4], // XB2b program contract.
 cardLodCellM:450, // provisional (XB2b); cost tool compares 300/450 before integration.
 cardMaxWindowCells:8, // provisional (XB2b): catalogue rectangles per bay; overflow rejects the card.
 cardFaceMaxWindows:512,cardFaceMaxPatches:512, // XB2bcFU: per-face float metadata, bounded loops; no bitmap ID interpolation.
 cardFaceMaxMaterials:256,
 cardArrayBanks:4, // XB2bcFU: eight map samplers plus metadata/env/shadow slots fit WebGL2's minimum 16 units.
 cardNumericEncoder:{level:4,rdo:false}, // provisional (XB2b): retry precision using X0e's unchanged encoder/verifier APIs.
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
 hipSubdivisions:4, // provisional fallback for footprints the exact wavefront cannot resolve.
 capBayWidth:3.8, // provisional (XB2a): French bay fallback; sampled bayW takes precedence.
 capReferenceFrontageM:40, // provisional (XB2a): F789 frontage scaling reference until DESIGN supplies a separate reference span per family.
 roofSegments:{T3:[14,6],T2:[14,6],T2M:[10,4],T1:[7,3]}, // provisional (XB2a): subdivision reduction of js/lm/kit.js vnRoof's authored 14x6 reference.
 emitInset:.05, // XD2-f123 §6.
 interiorDark:'#808182', // XB2aFUFU: neutral linear albedo .219; small headroom above the .03 decoded PNG floor.
 warehousePanelToken:{uid:'XD2-F10-12/f10_wall_render_raw',paint:'#7B7C7D'},
 // XB2aFUFU: an untextured corrugated-metal wall reflects black in the token
 // sheet. A dielectric preview retains the interior tone until art ingestion.
 materialTokenFallbacks:{
  'f12.container':{uid:'XD2-F10-12/f10_wall_render_raw',paint:'#82999C'},
  'f12.hoarding':{uid:'XD2-F10-12/f10_wall_render_raw',paint:'#7B927D'},
  'f12.shutter':{uid:'XD2-F10-12/f10_wall_render_raw',paint:'#A0A5AA'},
  'x.matte':{uid:'XD2-F10-12/f10_roof_fibrocement',paint:'#A7A398'},
 }, // provisional XB2aFU preview: painted panels are dielectric, unlike the catalogue's bare galvanised-metal token. Disable with budget.tokenFallbacks=false when authored art is available.
 duskStart:17+40/60,duskEnd:18.5, // D3-K §7 / XD1 dusk curve.
 dawnStart:5.5,dawnEnd:6.5, // provisional (XB2a): mirrored one-hour dawn transition; XB4 supplies the final curve.
 nightChurn:.15, // XD2-f123 §6: fraction re-sampled, not fraction of boolean states flipped.
 nightCurtain:[.4,1],nightTV:.02, // XD2-f123 §6.
 nightColours:{warm:'#FFD9A0',cool:'#E8F4FF',tv:'#BFE6FF'}, // XD2-f123 §6.
 nightTemperatures:{warm2700:'#FFD1A3',cool5000:'#F3F5FF',cool6000:'#F1F6FF',
  office4000:'#FFF1DB',altar:'#FF3020'}, // XB2aFUFU: token approximations for XD2-f456 §3/4; not measured lamp spectra.
 groundNight:{openGain:.8,leakGain:.15,bulbShare:.25,slitWidth:.08}, // f123 night.groundShop; leakage gain/slot width provisional token previews.
 nightTVHz:.3, // XD2-f123 night.common.
 nightBands:{
  house:[[0,5,.08],[5,6,.25],[18,19,.45],[19,22,.7],[22,24,.4]],
  civicOffice:[[18,20,.18],[20,22,.08],[22,24,.03]],
  civicSchool:[[18,21.5,.25],[21.5,24,.02]],civicGallery:[[18,21.5,.7]],
  civicHospital:[[0,18,.45],[18,22,.65],[22,24,.5]],
  marketTrade:[[18,22,1]],marketNight:[[17.5,22,1]],marketDay:[[18,18.5,.6]],
  temple:[[17.5,21.5,1]],warehouse:[[0,6,1],[18,24,1]],
  suburban:[[0,5,.08],[5,6,.4],[19,22,.75],[22,23,.35],[23,24,.08]],
  estate:[[0,5,.1],[18.5,22,.85],[22,23.5,.5],[23.5,24,.1]],
  roadside:[[0,6,.08],[18,20,1],[20,24,.45]],
 }, // XD2 family night prose; F4/F5 numeric JSON remains authoritative.
 secondaryNight:{
  gate:{bands:[[0,5,.8],[18,24,.8]],gain:1},veranda:{bands:[[18,24,.5]],gain:1}, // f123 villa.night
  crown:{bands:[[18,24,1]],gain:.7},bar:{bands:[[18,23,.9]],gain:.9},obstacle:{bands:[[0,6,1],[18,24,1]],gain:1,animation:'blink'}, // XD2-f456 crown/hotel
  hall:{bands:[[17.5,21.5,1]],gain:.35},lantern:{bands:[[18,22,1]],gain:1},festivalHall:{bands:[[0,6,1],[17.5,24,1]],gain:.6},festivalLantern:{bands:[[0,6,1],[18,24,1]],gain:1},
  flood:{bands:[[18.5,23,1]],gain:1},candle:{bands:[[0,6,1],[18,24,1]],gain:1,animation:'candle'}, // XD2-f789 night
  porch:{bands:[[0,6,.55],[18,24,.55]],gain:1},estateGate:{bands:[[0,6,.7],[18,24,.7]],gain:1},cove:{bands:[[18,24,.35]],gain:1}, // XD2-F10-12 §9
 },
 villaOfficeCutoff:19,templeFlood:{modern:.8,chua:.2,dinh:.15,mieu:0},civicFlood:{fr:.45,xhcn:.1,moi:.3}, // authored family night prose
 secondarySize:.16,secondaryInset:.01, // provisional XB2aFU: tiny emit fixtures, metres; no PointLights.
 lanternHeight:2.2,candleHeight:.8,secondarySideFraction:.25, // provisional XB2aFU fixture positions, not light-grid radii.
 obstacleHeight:45,obstacleHz:1,obstacleDuty:.5, // XD2-f456 crown; T1 steady.
 shopChaseMps:.6,shopChasePeriodM:.5,shopChaseDuty:.6,shopChaseDim:.2, // D3-K §7; period/duty are provisional XB2aFU dash shape.
 shopPicks:{attempts:64,repeatPrevious:4,repeatMax:2,storageWeight:.08,clad:.5,led:.35,ledBusy:.7,subLine:.35,shutter:.4,crops:4}, // D3-K §5 probabilities; attempts/storage/clad are named XB2a provisional selectors.
 shopTier:{T0:0,T1:1,T2M:2,T2:2,T3:3},shopCylinderSegments:{T0:6,T1:6,T2M:8,T2:10,T3:12}, // D3-K reference self-check; T2 is the existing XB2a interpolation.
 suburbanTVHz:[.5,2], // XD2-F10-12 F10 night.tvFlicker.
 shopSpillGain:.6,shopGridSignGain:.5,shopGridSignHeight:1.5,shopGridSignOffset:.5,shopGridMax:3, // D3-K §7.
 collectiveFallbackColumns:6,highrisePatternBays:3,highriseACBay:2,spandrelACPShare:.5,sideWindowChance:.3,estateBalconyChance:.85,estateWindowH:1.8, // XB2a selector fallbacks; provisional except XD2-f123 side P=.3.
 monitorWidthFraction:.3,monitorRise:1.8,clutterTries:32,tankRearFraction:2/3,frameAlignment:.999, // provisional XB2a geometry choices.
 ornament:{quoinWidth:.5,pilasterWidth:.45,hoodH:.5,windowH:2.6,parapetH:1,centreTolerance:.5}, // XD2-f123 module dimensions; centreTolerance provisional XB2aFU.
 compound:{yardFraction:.5,sideFraction:.2,gateWidth:9,ridgeSize:.24,crownRailThickness:.18,crownFinSpacing:3}, // provisional XB2aFU placement; source modules retain their own dimensions.
 shopFrontLitGain:.7,shopLuxGain:[0,.55,.8,1.1],shopSecurityGain:.15,shopSignGain:.9, // D3-K §7 interior/sign gain, closed perforated/glass security glow.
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
 petrol24hShare:.3,petrolOpen:5.5,petrolClose:22.5,petrolRadiusDiagonal:.9, // F12 petrol.night, XD2-F10-12 §9.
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

// Runtime choices only; authored geometry, radii and budget tables above stay binding.
export const KIT_RUNTIME = Object.freeze({
 codeVersion:'xb2ch-1', // XB2cH: invalidate packets with the old per-building shop schedule.
 signAttachM:.05, // provisional (XB2cFF): offset from the actual facade, below the 0.15 m gate.
 initialBuildings:4, // bounded nearest-first spawn packet; remaining cell records keep streaming.
 preOpenHours:.5, // D3-K §7 pre-opening branch; 30-minute interval is provisional (duration unspecified).
 hysteresis:.08, // provisional (XB2c): symmetric radius margin.
 fadeMs:500, // XB2c cross-fade contract, real milliseconds per adjacent level.
 fadeWidth:2048,fadeMinTexels:44057, // core index + 1; zero reserved; width <=2048.
 cacheMiB:{T3:96,T2:72,T2M:32,T1:16,T0:8}, // provisional (XB2c): LRU persistent byte caps.
 cacheTimeoutMs:1500,workerTimeoutMs:30000,warmStepTimeoutMs:4000, // provisional (XB2cFF): optional warm steps must not hold Start.
 sliceBudgetMs:6,tickRescanMs:100, // provisional (XB2c): idle margin below the 8ms contract.
 sampleCount:256, // provisional (XB2c): bounded diagnostic rings.
});
