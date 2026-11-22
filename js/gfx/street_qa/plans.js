// Local QA only. The street owner imports this module after its QA/query gate.
export const STREET_PLAN_SCHEMA='hp-street-plans/1';
export const STREET_PLAN_PROFILES=Object.freeze(['T3','T2','T2M','T1','T0']);
export function canonicalJSON(value){
 return JSON.stringify(value,(_key,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
}
export function streetPlanFacts(facts){
 const hour=Number.isFinite(facts?.hour)?Math.round(facts.hour*1e6)/1e6:null;
 return {hour,state:facts?.weather?.state??null,wet:(facts?.weather?.wet??facts?.weather?.rain??0)>0,events:facts?.events??null,lunar:facts?.lunar??null,
  // Proof: 17.9999999 and 18.0000001 round alike but select different schedules.
  // Add this component only in the half-microhour that crosses a schedule edge.
  ...(hour!==null&&Math.floor(facts.hour)!==Math.floor(hour)?{hourFloor:Math.floor(facts.hour)}:{})};
}
// Synchronous SHA-256 for the small canonical key. Large payloads use SubtleCrypto.
const rounds=new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
const rotate=(x,n)=>(x>>>n)|(x<<(32-n));
function keyHash(text){
 const bytes=new TextEncoder().encode(text),padded=new Uint8Array(Math.ceil((bytes.length+9)/64)*64);padded.set(bytes);padded[bytes.length]=128;
 const view=new DataView(padded.buffer);view.setUint32(padded.length-4,bytes.length*8);
 const h=new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]),w=new Uint32Array(64);
 for(let offset=0;offset<padded.length;offset+=64){
  for(let i=0;i<16;i++)w[i]=view.getUint32(offset+i*4);
  for(let i=16;i<64;i++){const a=w[i-15],b=w[i-2];w[i]=w[i-16]+(rotate(a,7)^rotate(a,18)^(a>>>3))+w[i-7]+(rotate(b,17)^rotate(b,19)^(b>>>10));}
  let [a,b,c,d,e,f,g,k]=h;
  for(let i=0;i<64;i++){const t1=(k+(rotate(e,6)^rotate(e,11)^rotate(e,25))+((e&f)^(~e&g))+rounds[i]+w[i])>>>0,t2=((rotate(a,2)^rotate(a,13)^rotate(a,22))+((a&b)^(a&c)^(b&c)))>>>0;k=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=b;b=a;a=(t1+t2)>>>0;}
  [a,b,c,d,e,f,g,k].forEach((v,i)=>h[i]+=v);
 }
 return [...h].map(n=>n.toString(16).padStart(8,'0')).join('');
}
export function streetPlanKey(profile,facts,originFacts=null){
 if(!STREET_PLAN_PROFILES.includes(profile))throw Error('Unknown street plan profile');
 return keyHash(canonicalJSON({schema:STREET_PLAN_SCHEMA,profile,facts:streetPlanFacts(facts),origin:originFacts==null?null:streetPlanFacts(originFacts)}));
}

// Transitive local module inputs of the real world adapter/planner, plus the
// eight treeIdentity sources. Include renderer imports conservatively: stale
// artifacts are refused even when a dependency is only used during activation.
export const STREET_PLAN_SOURCE_PATHS=Object.freeze([
  "assets/facades/full-mask.png",
  "assets/facades/full.png",
  "assets/facades/lite-mask.png",
  "assets/facades/lite.png",
  "assets/facades/manifest.json",
  "content/dot3q/npcs.json",
  "content/gfx/kits/civic.json",
  "content/gfx/kits/collective_old.json",
  "content/gfx/kits/f10_suburban.json",
  "content/gfx/kits/f11_estate.json",
  "content/gfx/kits/f12_roadside.json",
  "content/gfx/kits/fr_shop.json",
  "content/gfx/kits/fr_villa.json",
  "content/gfx/kits/highrise_new.json",
  "content/gfx/kits/index.json",
  "content/gfx/kits/market.json",
  "content/gfx/kits/port_warehouse.json",
  "content/gfx/kits/temple.json",
  "content/gfx/kits/tube_90s.json",
  "content/gfx/kits/tube_new.json",
  "content/gfx/kits/tube_old.json",
  "content/gfx/kits/variant/civic.json",
  "content/gfx/kits/variant/collective_old.json",
  "content/gfx/kits/variant/f10_suburban.json",
  "content/gfx/kits/variant/f11_estate.json",
  "content/gfx/kits/variant/f12_roadside.json",
  "content/gfx/kits/variant/fr_shop.json",
  "content/gfx/kits/variant/fr_villa.json",
  "content/gfx/kits/variant/highrise_new.json",
  "content/gfx/kits/variant/market.json",
  "content/gfx/kits/variant/paints.json",
  "content/gfx/kits/variant/port_warehouse.json",
  "content/gfx/kits/variant/temple.json",
  "content/gfx/kits/variant/tube_90s.json",
  "content/gfx/kits/variant/tube_new.json",
  "content/gfx/kits/variant/tube_old.json",
  "content/gfx/lm_materials.json",
  "content/gfx/look.json",
  "content/gfx/material_residency.json",
  "content/gfx/materials.json",
  "content/gfx/shopfront/index.json",
  "content/gfx/shopfront/shopfront_plugins.json",
  "content/gfx/shopfront/shopfront_slot.json",
  "content/gfx/textures.json",
  "content/gfx/type_rules.json",
  "content/lm/cvhkhu2_signs.json",
  "content/lm/thptnq_signs.json",
  "content/nq/ceremony.json",
  "content/schools/decor.json",
  "content/schools/names.json",
  "content/talent/group/catalog.js",
  "content/v2/npc_index.json",
  "content/v2/ui/cell_labels.json",
  "content/v2/ui/gear_kiosk.json",
  "content/v2/ui/general_compound_labels.json",
  "content/v2/ui/landmark_labels.json",
  "content/v2/ui/nametags.json",
  "content/v2/ui/npc_labels.json",
  "content/v2/ui/opera_banners.json",
  "content/v2/ui/port_ship_names.json",
  "content/v2/ui/post_office_labels.json",
  "content/v2/ui/shop_sign_words.json",
  "content/v2/ui/world_labels.json",
  "js/anchorwalls.js",
  "js/assets.js",
  "js/boot_session.js",
  "js/brands.js",
  "js/bridges.js",
  "js/build_radius.js",
  "js/buildings_data.js",
  "js/buildings_real.js",
  "js/cam_volumes.js",
  "js/cellfacade.js",
  "js/cellsink.js",
  "js/citygen.js",
  "js/claims.js",
  "js/clearance.js",
  "js/gate_clearance.js", // HVT1: gate exclusion is a static bake input.
  "js/lot_clearance.js", // NQFENCE1: lot exclusion is a static bake input.
  "js/bridge_clearance.js", // HVT1: elevated ribbons exclude ground props.
  "js/road_clearance.js", // ROADCLEAR1: decorative footprints and ramp paving are bake inputs.
  "js/hvt_turnaround.js", // HVT1: authored bridge-end geometry and traffic.
  "js/lm/cau_hoang_van_thu_turnaround.js",
  "content/traffic/hvt_turnaround.json",
  "js/daynight.js",
  "js/device.js",
  "js/entrypoint.js",
  "js/facade_atlas.js",
  "js/facade_evidence.js",
  "js/facade_image.js",
  "js/flowerbeds.js",
  "js/drive2/contact.js",
  "js/drive2/flag.js",
  "js/drive2/landmark.js",
  "js/foot_surface.js",
  "js/cam_stairs.js", // STAIRCAM1: imported by js/footprints.js, so it is a static bake-world input.
  "js/footprints.js",
  "js/game_time.js",
  "js/gamehooks.js",
  "js/general_sites.js",
  "js/gfx/actors/contact.js",
  "js/gfx/actors/look.js",
  "js/gfx/actors/look_data.js",
  "js/gfx/budget.js",
  "js/gfx/caps.js",
  "js/gfx/diet/classes.js",
  "js/gfx/diet/flag.js",
  "js/gfx/diet/index.js",
  "js/gfx/diet/merge.js",
  "js/gfx/diet/shadow.js",
  "js/gfx/flags.js",
  "js/gfx/kits/assemble.js",
  "js/gfx/kits/batch.js",
  "js/gfx/kits/cache.js",
  "js/gfx/kits/card_roof.js",
  "js/gfx/kits/cards.js",
  "js/gfx/kits/cards_data.js",
  "js/gfx/kits/dialects.js",
  "js/gfx/kits/expr.js",
  "js/gfx/kits/fade.js",
  "js/gfx/kits/grammar.js",
  "js/gfx/kits/lod0.js",
  "js/gfx/kits/lod1.js",
  "js/gfx/kits/lod2.js",
  "js/gfx/kits/night.js",
  "js/gfx/kits/plan.js",
  "js/gfx/kits/plan_core_data.js",
  "js/gfx/kits/render_consts.js",
  "js/gfx/kits/runtime.js",
  "js/gfx/kits/shopfront.js",
  "js/gfx/kits/signature.js",
  "js/gfx/kits/skeleton.js",
  "js/gfx/kits/variant.js",
  "js/gfx/kits/worker.js",
  "js/gfx/lm/convert.js",
  "js/gfx/lm/index.js",
  "js/gfx/look.js",
  "js/gfx/look_data.js",
  "js/gfx/materials/chunks.js",
  "js/gfx/materials/city_pbr.js",
  "js/gfx/materials/decal.js",
  "js/gfx/materials/facade_card.js",
  "js/gfx/materials/kit_emit.js",
  "js/gfx/materials/library.js",
  "js/gfx/materials/pool.js",
  "js/gfx/materials/shared.js",
  "js/gfx/materials/tokens.js",
  "js/gfx/materials/trim.js",
  "js/gfx/materials/wet.js",
  "js/gfx/sampler_budget.json",
  "js/gfx/stats.js",
  "js/gfx/street/awnings.js",
  "js/gfx/street/clutter.js",
  "js/gfx/street/context.js",
  "js/gfx/street/cull.js",
  "js/gfx/street/decal_render.js",
  "js/gfx/street/decals.js",
  "js/gfx/street/facade.js",
  "js/gfx/street/flag.js",
  "js/gfx/street/index.js",
  "js/gfx/street/input.js",
  "js/gfx/street/kerb.js",
  "js/gfx/street/layout.js",
  "js/gfx/street/materials.js",
  "js/gfx/street/meshes.js",
  "js/gfx/street/parked.js",
  "js/gfx/street/parked_render.js",
  "js/gfx/street/parts.js",
  "js/gfx/street/place.js",
  "js/gfx/street/poles.js",
  "js/gfx/street/profile.js",
  "js/gfx/street/render.js",
  "js/gfx/street/residency.js",
  "js/gfx/street/seating.js",
  "js/gfx/street/seed.js",
  "js/gfx/street/sign_atlas.js",
  "js/gfx/street/sign_render.js",
  "js/gfx/street/signs.js",
  "js/gfx/street/slices.js",
  "js/gfx/street/stalls.js",
  "js/gfx/street/street_data.js",
  "js/gfx/street/wire_material.js",
  "js/gfx/street/wires.js",
  "js/gfx/street/yield.js",
  "js/gfx/street_qa/plans.js",
  "js/gfx/subsys.js",
  "js/gfx/surfaces/classes.js",
  "js/gfx/surfaces/ground.js",
  "js/gfx/surfaces/road.js",
  "js/gfx/surfaces/sidewalk.js",
  "js/gfx/surfaces/surface_data.js",
  "js/gfx/surfaces/wet_input.js",
  "js/gfx/tex_formats.js",
  "js/gfx/textures.js",
  "js/gfx/veg/atlas_source.js",
  "js/gfx/veg/gfx2.js",
  "js/gfx/veg/grass.js",
  "js/gfx/veg/install.js",
  "js/gfx/veg/leaf_light.js",
  "js/gfx/veg/litter.js",
  "js/gfx/veg/season.js",
  "js/gfx/veg/tree_batch.js",
  "js/gfx/veg/tree_season.js",
  "js/gfx/veg/veg_data.js",
  "js/gfx/warmup.js",
  "js/gfx/water/ripples.js",
  "js/gfx/water/shore.js",
  "js/gfx/water/water2.js",
  "js/glbparts.js",
  "js/graphics_settings.js",
  "js/hdzone.js",
  "js/hedges.js",
  "js/herokit.js",
  "js/herokit_data.js",
  "js/hobby/gear_stall_parts.js",
  "js/housemap.js",
  "js/i18n.js",
  "js/i18n_dot1.js",
  "js/i18n_dot2.js",
  "js/i18n_voice.js",
  "js/i18n_weather.js",
  "js/lakebank.js",
  "js/landmark_polys.js",
  "js/landmarks.js",
  "js/landuse.js",
  "js/landuse_data.js",
  "js/lm/baotang.js",
  "js/lm/buudien.js",
  "js/lm/centralstrip.js",
  "js/lm/chuahang.js",
  "js/lm/cvh2_flag.js",
  "js/lm/cvhkhu.js",
  "js/lm/cvhkhu_site.js",
  "js/lm/dennghe.js",
  "js/lm/dentamky.js",
  "js/lm/dinhhk.js",
  "js/lm/fish_stall_paint.js",
  "js/lm/fish_stall_site.js",
  "js/lm/fish_stalls.js",
  "js/lm/ga.js",
  "js/lm/gear_kiosk.js",
  "js/lm/general_compound.js",
  "js/lm/hoanbien.js",
  "js/lm/hoanbien_materials.js",
  "js/lm/hoanbien_site.js",
  "js/lm/idle_build.js",
  "js/lm/index.js",
  "js/lm/kit.js",
  "js/lm/lachtray_exterior.js",
  "js/lm/lachtray_materials.js",
  "js/lm/lathe_profile.js",
  "js/lm/lechan.js",
  "js/lm/lechan_lights.js",
  "js/lm/nhahat.js",
  "js/lm/nhaken.js",
  "js/lm/nhaken_floor.js",
  "js/lm/nhaken_materials.js",
  "js/lm/nhatho.js",
  "js/lm/nhnn.js",
  "js/lm/night_glow.js",
  "js/lm/port_fleet.js",
  "js/lm/port_fleet_layout.js",
  "js/lm/port_fleet_paint.js",
  "js/lm/port_ship_kit.js",
  "js/lm/quanhoa.js",
  "js/lm/registry.js",
  "js/lm/story2.js",
  "js/lm/svd_lachtray.js",
  "js/lm/thptnq.js",
  "js/lm/thptnq_campus.js",
  "js/lm/thptnq_campus_materials.js",
  "js/lm/thptnq_detail.js",
  "js/lm/thptnq_geometry.js",
  "js/lm/thptnq_mesh.js",
  "js/lm/thptnq_plan.js",
  "js/lm/thptnq_r1.js",
  "js/lm/thptnq_r1_pose.js",
  "js/lm/trienlam.js",
  "js/lm/trienlam_park.js", // PARK1: world closure includes the rear garden
  "js/lm/viettiep.js",
  "js/main.js",
  "js/mapdata.js",
  "js/models_kit.js",
  "js/n1_assets.js",
  "js/night_parks.js",
  "js/nq/shared/ceremony.js",
  "js/opera_banners.js",
  "js/opera_banners_data.js",
  "js/ownerpins.js",
  "js/panoclear.js",
  "js/panosides.js",
  "js/parcels.js",
  "js/paving.js",
  "js/props.js",
  "js/props_evidence.js",
  "js/qagate.js",
  "js/rbdata.js",
  "js/reloadloop.js",
  "js/riverbank.js",
  "js/rng_local.js",
  "js/roadgraph.js",
  "js/roadmarks.js",
  "js/roadnet.js",
  "js/roadprobe.js",
  "js/roadtex.js",
  "js/schools/build.js",
  "js/schools/data.js",
  "js/schools/decor.js",
  "js/schools/flag.js",
  "js/schools/flags.js",
  "js/schools/index.js",
  "js/schools/plan.js",
  "js/schools/signs.js",
  "js/schools/styles.js",
  "js/schools/tex.js",
  "js/schools/thcsnq_frontage.js", // THCSNQ1 incidental static-source registry
  "js/schools/window.js",
  "js/shared/clock.js",
  "js/shared/constants.js",
  "js/shared/economy.js",
  "js/shared/gear_shops.js",
  "js/shared/home.js",
  "js/shared/jobs3.js",
  "js/shared/life2_gear.js",
  "js/shared/quest3_catalog.js",
  "js/shared/shuttle_skins.js",
  "js/shared/spawns.js",
  "js/shared/stand_zones.js",
  "js/shared/talent/branches-a.js",
  "js/shared/talent/branches-b.js",
  "js/shared/ui_text.js",
  "js/shared/v2/clock.js",
  "js/shared/v2/econ.js",
  "js/shared/v2/ids.js",
  "js/shared/v2/own.js",
  "js/sharp.js",
  "js/shopsign_atlas.js",
  "js/shopsigns.js",
  "js/sidewalks.js",
  "js/signal_corridors.js",
  "js/signal_display.js",
  "js/signal_plan.js",
  "js/skymodel.js",
  "js/streetlife.js",
  "js/talent/roles/strings.js",
  "js/talent/ui/strings.js",
  "js/terrain.js",
  "js/tex_cap.js",
  "js/traffic_boxes.js",
  "js/traffic_cache.js",
  "js/traffic_control.js",
  "js/traffic_lanes.js",
  "js/traffic_movements.js",
  "js/traffic_path.js",
  "js/traffic_rules.js",
  "js/traffic_signals.js",
  "js/treemap.js",
  "js/trees.js",
  "js/v2/flag.js",
  "js/vehfeel.js",
  "js/vehicles.js",
  "js/vehseats.js",
  "js/view_evidence.js",
  "js/viewev.js",
  "js/water.js",
  "js/weather.js",
  "js/world.js",
  "js/world_labels.js",
  "js/xsection.js",
  "lib/jsm/libs/ktx-parse.module.js",
  "lib/jsm/libs/meshopt_decoder.module.js",
  "lib/jsm/libs/zstddec.module.js",
  "lib/jsm/loaders/GLTFLoader.js",
  "lib/jsm/loaders/KTX2Loader.js",
  "lib/jsm/math/ColorSpaces.js",
  "lib/jsm/utils/BufferGeometryUtils.js",
  "lib/jsm/utils/SkeletonUtils.js",
  "lib/jsm/utils/WorkerPool.js",
  "lib/three.core.js",
  "lib/three.module.js",
  "tools/gfx/street_bake.mjs",
  "tools/gfx/street_budget.mjs",
  "tools/gfx/street_oracle.mjs",
  "tools/qa/gfx/golden_scenes.json"
]);
const hashRE=/^[a-f0-9]{64}$/;
const object=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const safeSource=p=>typeof p==='string'&&/^(?:js|lib|tools|content|assets|assets_lite)\/[A-Za-z0-9_./-]+$/.test(p)&&!p.split('/').some(s=>!s||s==='.'||s==='..');
export function planManifestIssues(manifest,identity){
 const issues=[],bad=s=>issues.push(s),m=manifest;
 if(!object(m))return ['manifest object required'];
 const profiles=Array.isArray(m.profiles)?m.profiles:[];
 if(m.schema!==STREET_PLAN_SCHEMA)bad('schema mismatch');
 if(typeof m.complete!=='boolean')bad('complete flag required');
 if(!Array.isArray(m.profiles)||!m.profiles.length||new Set(m.profiles).size!==m.profiles.length||m.profiles.some(p=>!STREET_PLAN_PROFILES.includes(p)))bad('profiles mismatch');
 const hashes=m.sourceHashes,actual=identity?.sourceHashes;
 if(!object(hashes)||!object(actual))bad('source identity required');
 else{
  for(const p of STREET_PLAN_SOURCE_PATHS)if(!Object.hasOwn(hashes,p))bad('source missing '+p);
  for(const p of new Set([...Object.keys(hashes),...Object.keys(actual)]))if(!safeSource(p)||!(hashRE.test(hashes[p])||p==='content/gfx/look.json'&&hashes[p]===null)||hashes[p]!==actual[p])bad('source mismatch '+p);
 }
 if(!Array.isArray(m.entries))bad('entries required');
 else{
  const keys=new Set();
  for(const e of m.entries){
   if(!object(e)){bad('entry object required');continue;}
   if(!profiles.includes(e.profile)||!STREET_PLAN_PROFILES.includes(e.profile))bad('entry profile mismatch');
   if(!object(e.facts)||!(e.origin===null||object(e.origin)))bad('entry facts/origin required');
   try{if(e.key!==streetPlanKey(e.profile,e.facts,e.origin)||canonicalJSON(e.K)!==canonicalJSON(streetPlanFacts(e.facts)))bad('entry facts/key mismatch');}catch{bad('entry key invalid');}
   if(!hashRE.test(e.key)||keys.has(e.key))bad('duplicate/invalid key');keys.add(e.key);
   if(e.path!==`${e.profile}/${e.key}.plan.json.gz`)bad('entry path mismatch');
   if(!hashRE.test(e.planSha256)||!hashRE.test(e.gzSha256)||!Number.isSafeInteger(e.bytes)||e.bytes<=0)bad('entry hashes/bytes invalid');
  }
  if(m.complete&&profiles.some(p=>!m.entries.some(e=>e?.profile===p)))bad('complete profile missing');
  if(m.total!==undefined&&(!Number.isSafeInteger(m.total)||m.total<m.entries.length||m.complete&&m.total!==m.entries.length))bad('entry total mismatch');
 }
 return issues;
}
function directoryURL(directory){
 if(typeof directory!=='string'||!/^\/?[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*\/?$/.test(directory))throw Error('invalid directory');
 return new URL(directory.replace(/\/$/,'')+'/',globalThis.location?.href??'http://localhost/');
}
async function digest(bytes){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');}
async function readBytes(response,limit){
 if(!response.ok)throw Error('HTTP '+response.status);
 if(Number(response.headers.get('content-length'))>limit)throw Error('payload too large');
 const reader=response.body.getReader(),chunks=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit)throw Error('payload too large');chunks.push(value);}}
 finally{await reader.cancel().catch(()=>{});}
 const bytes=new Uint8Array(size);let at=0;for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.length;}return bytes;
}
export function createStreetPlanLoader(directory){
 // Validation is intentionally inside the first load, so invalid QA paths use
 // the same planning error branch as missing files and never start a request.
 let verified=null;
 return {async load(profile,facts,originFacts,{signal:parentSignal}={}){
  const controller=new AbortController(),abort=()=>controller.abort();
  parentSignal?.addEventListener('abort',abort,{once:true});if(parentSignal?.aborted)abort();
  const signal=controller.signal;
  const key=streetPlanKey(profile,facts,originFacts);
  try{
   const base=directoryURL(directory),check=()=>{if(signal?.aborted)throw Error('aborted');};check();
   if(!verified){
    const bytes=await readBytes(await fetch(new URL('manifest.json',base),{signal,cache:'no-store',credentials:'omit'}),8*1024*1024),m=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
    let issues=planManifestIssues(m,{sourceHashes:m.sourceHashes});if(issues.length)throw Error(issues.join('; '));
    const sources=Object.keys(m.sourceHashes),actual={};let cursor=0;
    await Promise.all(Array.from({length:Math.min(4,sources.length)},async()=>{
     while(cursor<sources.length){check();const p=sources[cursor++],response=await fetch(new URL('/'+p,base),{signal,cache:'no-store',credentials:'omit'});if(p==='content/gfx/look.json'&&m.sourceHashes[p]===null&&response.status===404)actual[p]=null;else actual[p]=await digest(await readBytes(response,64*1024*1024));}
    }));check();issues=planManifestIssues(m,{sourceHashes:actual});if(issues.length)throw Error(issues.join('; '));verified=m;
   }
   const entry=verified.entries.find(e=>e.key===key&&e.profile===profile);if(!entry)throw Error('entry '+key);
   const gz=await readBytes(await fetch(new URL(entry.path,base),{signal,cache:'no-store',credentials:'omit'}),128*1024*1024);check();
   if(gz.length!==entry.bytes||await digest(gz)!==entry.gzSha256)throw Error('gzip hash mismatch');
   if(gz[0]!==31||gz[1]!==139||gz[2]!==8)throw Error('invalid gzip');
   const stream=new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'));
   const decoded=await readBytes(new Response(stream),512*1024*1024);check();
   if(await digest(decoded)!==entry.planSha256)throw Error('decoded plan hash mismatch');
   const plan=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(decoded));check();
   if(plan.profile!==profile||canonicalJSON(streetPlanFacts(plan.input))!==canonicalJSON(entry.K))throw Error('decoded profile/facts mismatch');
   if(plan.version!==1||['items','wires','colliders','facades','signs','seats','bikes','bikeRows','decals','groups','ownership'].some(k=>!Array.isArray(plan[k]))||
    !Array.isArray(plan.bikeLods?.near)||!Array.isArray(plan.bikeLods?.mid)||canonicalJSON(plan.passIds)!=='[1,2,3,4,5,6,7,8]'||
    [1,2,3,4,5,6,7,8].some(id=>!Number.isSafeInteger(plan.passCounts?.[id])||plan.passCounts[id]<0))throw Error('decoded plan structure mismatch');
   return {plan,key,planSha256:entry.planSha256};
  }catch(error){controller.abort();throw Error(`QA plan missing ${profile}/${key}: ${error.message}`);}
  finally{parentSignal?.removeEventListener('abort',abort);}
 }};
}
