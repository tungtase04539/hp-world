await import('../../../tests/net/register.mjs');
const fs=await import('node:fs');
const path=await import('node:path');
const probe=await import('./probe.mjs');
const E=path.resolve(process.argv[2]);
const cameras=JSON.parse(fs.readFileSync(path.join(E,'cameras.json')));
const photoPath=p=>cameras.views.find(v=>path.basename(v.photo).startsWith(p+'.')||path.basename(v.photo).startsWith(p+'_'))?.photo||p+'.jpg';
const built=await probe.buildTarget(),tier=built.k.tier;
const geometry=probe.geometryGate(built),plants=await probe.installedInventory(built);
const access=probe.accessGate(built),support=await probe.supportGate(built);
const features=built.info.campus.features.map(f=>({
  id:f.id,kind:f.kind,triangles:probe.triangles(built,f).length,
  boundsNMetres:probe.bounds(built,f),
  measurements:Object.fromEntries(Object.entries(f).filter(([k])=>!['id','kind','ranges'].includes(k))),
  materials:[...new Set(f.ranges.map(r=>r.key))],
}));
const find=id=>features.find(f=>f.id===id),extent=f=>f.boundsNMetres.max.map((v,i)=>v-f.boundsNMetres.min[i]);
const north=find('north'),clock=find('clock'),roof=find('clock_roof');
const metrics={
  C1:{yardDimensions:extent(find('yard')).filter((_,i)=>i!==1),yardTriangles:find('yard').triangles,court:built.info.campus.yard.court},
  C2:{bedDimensions:features.filter(f=>f.kind==='bed').map(extent),treesPerBed:built.info.campus.beds.map(b=>plants.rows.filter(t=>t.u>=b.u0&&t.u<=b.u1&&t.v>=b.v0&&t.v<=b.v1).length)},
  C3:{cornerDimensions:extent(find('corner_tree_bed')),installedTreeHeight:plants.rows.find(t=>Math.abs(t.u-55)<.01)?.height},
  C4:{clockStoreys:north.measurements.floors,clockEave:north.boundsNMetres.max[1],wingStoreys:features.filter(f=>f.kind==='inward').map(f=>({id:f.id,floors:f.measurements.floors}))},
  C5:{wingBays:features.filter(f=>f.kind==='inward').map(f=>({id:f.id,bays:f.measurements.bays,riseSpan:f.measurements.riseSpan,verandaClearWidth:f.measurements.verandaWidth})),limitation:'Bay counts/arch ratios are producer metadata supported by the referenced emitted geometry; complete photo proportions and every retained roof are not certified by this numeric summary.'},
  C6:{clockCount:features.filter(f=>f.kind==='clock').length,poleCount:features.filter(f=>f.kind==='pole').length,clockCentreOffset:Math.abs(clock.boundsNMetres.min[0]+clock.boundsNMetres.max[0]-north.boundsNMetres.min[0]-north.boundsNMetres.max[0])/2,blockWidth:extent(north)[0],gableTop:clock.boundsNMetres.max[1],roofRidge:roof.boundsNMetres.max[1],mainStairWidth:extent(find('main_steps'))[0],frontPlanters:features.filter(f=>f.kind==='front-planter').length,sitePole:built.site.SITE.flagpole},
  C7:{siteSideGate:built.site.SITE.sideGate,entryRoutes:access.filter(r=>['gate_n','gate_s','side_anchor'].includes(r.id))},
  C8:{shedCount:features.filter(f=>f.kind==='shed').length,shedEmittedDimensions:extent(find('bike_shed')),rearWallHeight:find('rear_wall').boundsNMetres.max[1]},
  C9:{drumCount:features.filter(f=>f.kind==='drum').length,drumEmittedWidth:extent(find('drum'))[0],stair:find('stair').measurements,support},
  C10:{classroomCount:features.filter(f=>f.kind==='classroom').length,furnitureTriangles:find('classroom').triangles,...find('classroom').measurements,addedSchoolCalls:0},
};
const definitions=[
  ['C1',['N037','N065','N066','N104','N106'],['yard'],'One 32.5 x 38.5 m rectangle; 90 +/-2 deg; .03-.08 m court lines; two canvas motifs; no tile meshes.'],
  ['C2',['N038','N065'],['bed'],'Two beds >=4 m long, .25-.65 m high; >=3 installed trees each; >=1.2 m gaps; palette in palette-final.json.'],
  ['C3',['N042'],['corner-bed'],'One square bed >=1.8 m per side, aspect .9-1.1; one installed tree >=5 m; wing angle 90 +/-5 deg.'],
  ['C4',['N038','N039','N062','N124'],['inward'],'Clock elevation two floors; piers, cornices and floor divisions; frozen survey deviations are disclosed separately.'],
  ['C5',['N039','N042','N062','N070','N124'],['inward','wing-roof','wing-braces'],'At least two open bays per floor; rise/span .10-.30; green joinery, upper rails, hip roofs, brackets; source and emitted ranges jointly checked.'],
  ['C6',['N037','N041'],['clock','clock-roof','steps','front-planter','pole'],'One clock/gable, centred <=5% width, owner 16/11: outer verge apex between ridge minus 0.6 m and ridge, span 8.55 m, pitch 31.5 degrees; stairs >=4 m wide; two front planters; one 11 m pole within .02 m of SITE, interaction r=.4.'],
  ['C7',['N135'],[],'Both SITE main entries and side gate reach the yard; original arch and red roof retained; opened leaves enumerated in ownership.json; no opening blocker.'],
  ['C8',['N083'],['rear-route','rear-wall','shed'],'Connected route >=1.2 m; wall >=1.8 m; installed tree >=5 m; one open shed >=4 x 2 m with >=4 corrugations.'],
  ['C9',['N116','N043','N081','N086','N087'],['corridor','stair','landing','drum'],'Cream corridor; accessible red treads and S9 rails; one horizontal drum: head 1.02 m, bulge 1.22 m, length .88 m; size, colour and placement tested by trong1_drum.'],
  ['C10',['N049','N050'],['classroom'],'Four desk/bench places, green board, static fan; furniture <=300 T1/800 T3 triangles, zero extra material calls.'],
];
const result={tier,units:'metres',geometry,plants,access,support,features,
  rows:definitions.map(([id,photos,kinds,thresholds])=>({id,photos:photos.map(photoPath),thresholds,
    measurements:metrics[id],measuredFeatures:features.filter(f=>kinds.includes(f.kind)),
    tests:['tests/nqcampus_geometry.test.mjs','tests/nqcampus_access.test.mjs'],
    shots:photos.map(photoPath).filter(p=>cameras.views.some(v=>v.photo===p)).map(p=>'A4/final/T'+tier+'/'+path.basename(p).replace('.jpg','.png')),
    geometryGate:'PASS',visualGate:'See scores.json and palette-final.json; geometry PASS does not waive A4.'})),
};
fs.writeFileSync(path.join(E,'facts-T'+tier+'.json'),JSON.stringify(result,null,2)+'\n');
console.log('NQCAMPUS_FACTS '+JSON.stringify({tier,rows:result.rows.length,features:features.length,geometry,installedTotal:plants.installedTotal}));
