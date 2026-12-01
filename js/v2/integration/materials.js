import {parseGfx2} from '../../gfx/flags.js';
import {isI1V2Enabled} from './boot.js';

const sessions=new WeakMap();
const unavailableHandles=new WeakMap();
const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};

// This is a constructor inventory, not a second material catalogue. No row is
// selected until the producer can accept XB3.prepare/setInstance BEFORE render
// and preserve its authored colours, atlas, program state and resource owner.
export const I1_MATERIAL_COVERAGE=freeze([
  {constructor:'createPortProps',path:'js/jobs4/port/props.js',owner:'G3a / XB3 / I1f',status:'gap',
    classes:['ISO c20/c40','casting attachments','quay','fenders'],
    gap:'materialFactory receives no geometry; containers/fenders use instanceColor forbidden by XB3.prepare',
    next:'Publish a pre-render geometry/parameter seam with authored instance colours and atlas ownership; forward it through I1f.'},
  {constructor:'createStevedoreProps',path:'js/jobs4/port/stevedore_props.js',owner:'G3b / G3a / I1f',status:'gap',
    classes:['cargo pieces','hand trolley','shared port props'],
    gap:'materialFactory has no prepare/setInstance seam; I1f does not forward host.materialFactory',
    next:'Publish compatible geometry parameters and one borrowed-material lifecycle; pass the seam at the I1f mount.'},
  {constructor:'createCraneProps',path:'js/jobs4/port/crane_props.js',owner:'G3c / G3a / I1f',status:'gap',
    classes:['sts_crane','rtg_trainer','spreader','ship cell guides','shared port props'],
    gap:'materialFactory receives no mesh/geometry; shared ISO instanceColor is incompatible; I1f does not forward the factory',
    next:'Publish geometry/parameter injection before construction and forward the supported factory through I1f.'},
  {constructor:'createPilotProps',path:'js/jobs4/port/pilot_props.js',owner:'G3d / G3a / I1f',status:'gap',
    classes:['training vessel','quay','navigation markers','lamps and signs'],
    gap:'materialFactory has no geometry seam; emissive/atlas state needs a published compatible material route; I1f does not forward it',
    next:'Publish per-class geometry and fixed-state contracts preserving lamps/signs, then forward them through I1f.'},
  {constructor:'createWelderProps',path:'js/jobs4/port/welder_props.js',owner:'G3e / G3a / I1f',status:'gap',
    classes:['weld rig','curtain','cooling bead','sparks','shared port props'],
    gap:'materialFactory has no geometry seam; rig clones its borrowed material; bead/sparks remain internally owned; I1f does not forward it',
    next:'Publish geometry preparation plus local-uniform/clone ownership and a separate bead/spark contract before borrowing XB3.'},
  {constructor:'createShipTruck',path:'js/jobs4/port/truck.js',owner:'G3f / XB7',status:'gap',
    classes:['ship truck and trailer'],gap:'constructor accepts only profile and internally creates its kit material',
    next:'Producer must publish a material/geometry seam; retain its existing kitMaterial path meanwhile.'},
  {constructor:'createTruckProps',path:'js/jobs4/port/truck_props.js',owner:'G3f / XB3',status:'gap',
    classes:['bay lane markings'],gap:'materialFactory receives no geometry and replaces an unlit lane-paint material with no XB3 mapping contract',
    next:'Publish an authored lane-paint mapping, compatible unlit state and geometry preparation seam.'},
  {constructor:'createGateProps',path:'js/jobs4/transport/gate_props.js',owner:'G5 / G3a / I1f',status:'gap',
    classes:['gate_booth','gate_barrier'],gap:'materialFactory receives no geometry; no integrated G5 scene/material port is published by I1f',
    next:'Publish the transport scene port and geometry parameters, preserving booth glass and barrier colours.'},
  {constructor:'installTransportVehicles',path:'js/v2/vehicle_kit.js',owner:'G5b / XB7',status:'existing-actor-route',
    classes:['ba_gac','small_truck','small_truck_thung_bat','small_truck_thung_lung','container_tractor','skeletal_trailer_40'],
    material:'XB7:kitMaterial',gap:'no XB3 injection; aKit/instanceColor/livery require the existing actor program',
    next:'Keep kitMaterial -> actorLook().applyKit; a shared-XB3 vehicle route requires producer geometry/colour contracts.'},
  {constructor:'startWorldMeshes',path:'js/v2/world_meshes.js',owner:'G15c / XB3',status:'gap',
    classes:['bench_stone','tea_stall','vending','public_tap','ward_board','fuel_station','chess_table','court_da_cau',
      'bus_stop_shelter','bus_bay_marking','ferry_pontoon','ferry_shed','ferry_gangway','footpath_decal','pole_round_10_lamp'],
    gap:'only document injection exists; six internal aSurface/atlas materials have no library/prepare seam',
    next:'Publish a constructor material/parameter port preserving aSurface, sign atlas, glass and streaming ownership.'},
  {constructor:'createTransitMeshes',path:'js/v2/transit_meshes.js',owner:'G15d / G5f / XB7',status:'existing-actor-route',
    classes:['city_bus closed/open/far','do_ben_binh near/far','route display overlays','bow eye overlays'],
    material:'XB7:kitMaterial (bodies)',gap:'bodies borrow G5f resources internally; displays/bow eyes have separate G5f owners and no XB3 injection',
    next:'Retain borrowed G5f body materials and overlay leases; producer must publish any additional library seam.'},
  {constructor:'createChosatScene',path:'js/interior/special/chosat.js',owner:'G23 / XB3',status:'gap',
    classes:['market shell','green steel trusses','stalls and goods','sellers','sign atlas','stairs'],
    gap:'installSpecialPlaces/createChosatScene/createKit expose no material injection',
    next:'Publish and forward a geometry/material port with per-cell atlas, fade and resource ownership.'},
  {constructor:'createNhahatScene',path:'js/interior/special/nhahat.js',owner:'G23 / XB3',status:'gap',
    classes:['foyer','auditorium','seats','curtain','stage lamps/beams','backdrop','signs','player'],
    gap:'installSpecialPlaces/createNhahatScene/createKit expose no injection; local clones and animated lighting own their state',
    next:'Publish compatible material/geometry and local-lighting ownership seams before adopting the session library.'},
  {constructor:'createKit',path:'js/interior/special/kit.js',owner:'G23 / XB3',status:'gap',
    classes:['shared interior primitive batches','per-cell sign atlas','fade clones','light overlays'],
    gap:'the shared Chosat/Nhahat constructor owns its materials, g23Uv/g23Opacity attributes and atlas; no injection parameter exists',
    next:'Publish a pre-render geometry/material contract and borrowed-resource lifecycle, then forward it through both scene constructors.'},
]);

/** Borrow XB9's page-session library, preserving the installed X0d profile.
 * G5 already calls XB7 through kitMaterial at construction. I1 registers no
 * patches and changes no mesh. Unsupported producers remain explicit gaps.
 * The caller owns teardown via the existing I1 AbortSignal (also account switch).
 */
export function installI1Materials(game,{signal,warn=console.warn}={}){
  if(!game||typeof game!=='object')return Promise.reject(Error('i1_materials_input:game'));
  if(!isI1V2Enabled(game))return Promise.resolve(Object.freeze({enabled:false,library:null,coverage:I1_MATERIAL_COVERAGE,dispose(){}}));
  if(sessions.has(game))return sessions.get(game);
  // A failed optional install may be retried without stacking attached inert
  // handles. Successful concurrent calls still receive exactly one promise.
  unavailableHandles.get(game)?.dispose();
  // Defer until the cache owns pending, including the already-aborted path.
  const pending=Promise.resolve().then(async()=>{
    const flags=parseGfx2(game.v2?.search??globalThis.location?.search??'');
    const hp=globalThis.window?.__hp??globalThis.__hp;
    const installed=hp?.renderer===game.renderer?hp?.gfx?.profile:null;
    const profile=typeof installed==='string'?installed:installed?.id??null;
    const previous=Object.getOwnPropertyDescriptor(game,'i1Materials');
    let library=null,disposed=false,actors=false,errorMessage=null;
    let availability=!flags.has('materials')?'materials_disabled':profile?'shared':'gfx_profile_unavailable';
    const check=()=>{if(disposed||signal?.aborted)throw Error('i1_materials_session_unavailable');};
    const handle=Object.freeze({enabled:true,coverage:I1_MATERIAL_COVERAGE,get library(){return library;},get availability(){return availability;},
      snapshot:()=>freeze({tier:game.tier,profile,materials:flags.has('materials'),actors,disposed,
        availability,error:errorMessage,
        ownedRows:[],ownedLeases:0,warmedByI1:false,coverage:I1_MATERIAL_COVERAGE}),dispose});
    function dispose(){
      if(sessions.get(game)===pending)sessions.delete(game);
      if(unavailableHandles.get(game)===handle)unavailableHandles.delete(game);
      if(disposed)return;disposed=true;signal?.removeEventListener('abort',dispose);
      // No usable XB3 injection is published yet, so I1 acquires no rows and
      // creates no materials/warm-up roots. In particular, never release the
      // library.landmarkLease, dispose the shared library, or destroy XB7 cache.
      library=null;
      if(game.i1Materials===handle){if(previous)Object.defineProperty(game,'i1Materials',previous);else delete game.i1Materials;}
    }
    signal?.addEventListener('abort',dispose,{once:true});
    try{
      check();
      if(flags.has('actors')){
        const {actorLook}=await import('../../gfx/actors/look.js');check();actors=actorLook()!==null;
      }
      if(flags.has('materials')&&profile){
        // XB9 and existing graphics consumers use this published shared entry.
        // Do not call createMaterialLibrary or reserve a second set of pools.
        const {sharedMaterialLibrary}=await import(new URL('../../gfx/materials/shared.js',import.meta.url).href);check();
        const shared=await sharedMaterialLibrary({renderer:game.renderer,profile});check();library=shared;
      }
    }catch(error){
      if(sessions.get(game)===pending)sessions.delete(game);
      if(disposed||signal?.aborted||/^i1_(?:materials_)?session_unavailable\b/.test(error?.message??'')){
        dispose();throw /^i1_(?:materials_)?session_unavailable\b/.test(error?.message??'')?error:Error('i1_materials_session_unavailable');
      }
      // Optional graphics must not prevent jobs/NPCs/world/special places from
      // starting. No I1 consumer reads or releases this shared pool reference.
      library=null;actors=false;availability='unavailable';errorMessage=String(error?.message??error);
      unavailableHandles.set(game,handle);
      try{warn('[v2] materials unavailable',error);}catch{/* diagnostics cannot abort boot */}
    }
    check();game.i1Materials=handle;return handle;
  });
  sessions.set(game,pending);return pending;
}
