// NQWIN1: frozen photo survey, written before the opening builders changed.
// Bay numbers are zero-based in the outward-facing wall frame, not photo pixels.
export const SURVEY = [
 ['D7','veranda',13,2,'wide arch / door screen; bays 2,12 open stairs','N124 N123 N047 N060 N061 N113 N114','small rectangular shutters; ground doors 1,4,7,10; open stair bays','direct'],
 ['D8','veranda',13,2,'wide arch / door screen; bay 0 open stairs','N039 N038 N079 N088 N089 N091','small rectangular shutters; ground doors 1,4,7,10; open stair bay','direct'],
 ['D6','yard',9,2,'tall arched upper glazing; rectangular paired lower leaves; central stage','N037 N041 N042 N062','arched reveal only T3; opaque rectangular cards on both tiers','direct'],
 ['D7','rear',13,2,'rectangular green shutters with glazing','N049 N050 N051 N055 N056','blind wall except S2 passage','inferred: interior rear glazing is visible; external bay count follows front'],
 ['D7','east gable',1,2,'open stair/loggia arches','N128 N129 N131 N132','open loggia and stair','direct'],
 ['D7','west gable',0,2,'adjoining J1; blind junction','N042 N112','blind shared wall','inferred'],
 ['D8','rear',13,2,'rectangular green shuttered windows','N083 N084 N085','blind wall','direct type; count inferred from front'],
 ['D8','east gable',1,2,'open stair arch; small rectangular service opening','N079 N080 N082','open arch and shutter card','direct'],
 ['D8','west gable',0,2,'adjoining J2; blind junction','N093 N094 N095','blind shared wall','inferred'],
 ['D6','north end',0,2,'blind moulded wall adjoining J1','N062 N112','blind wall','partly occluded; retain blind rule'],
 ['D6','south end',0,2,'blind moulded wall above terrace','N096 N097','blind wall','direct'],
 ['D6','rear',9,2,'rectangular shuttered windows','N102 N103 N108 N118','blind wall','inferred from shutters on opposite side of upper corridor; exterior unseen'],
 ['J1','yard',2,2,'open arches at corridor junction','N042 N112 N113 N115','open arches without back wall','direct'],
 ['J1','north',0,2,'adjoining D7; blind shared wall','N042','blind wall','inferred'],
 ['J1','west',2,2,'rectangular shutters','N112','blind wall','inferred from adjacent D7 rear; facade unseen'],
 ['J1','lightwell returns',0,2,'blind walls / open corridor','N111 N112 N116','blind walls with open lightwell','direct'],
 ['J2','yard',2,2,'open arches; hall door beyond','N040 N093 N098 N099 N100','open arches without back wall','direct'],
 ['J2','south',2,2,'rectangular shutters','N093 N094','blind wall','inferred from D8 rear; facade unseen'],
 ['J2','west',2,2,'rectangular shutters','N094 N095','blind wall','inferred from adjacent rear bays; facade unseen'],
 ['J2','terrace returns',0,2,'blind shared walls / open terrace','N093 N094 N095 N096 N097','open terrace and blind walls','direct'],
 ['D1','north street',9,4,'tall rectangular green shuttered/glazed windows','N146 N147','small 1.65m shutter cards in four rows','direct type; four rows fixed by approved massing'],
 ['D1','south yard',9,4,'rectangular glazing; five large open lower bays','N057 N133 N134 N136 N137','small shutter cards; five open bays','direct'],
 ['D1','east end',4,4,'rectangular glazed windows and paired door','N135 N136','small shutter cards','direct; count follows existing bay grid'],
 ['D1','west end',4,4,'rectangular shuttered windows','N146','small shutter cards','inferred from street facade; end unseen'],
 ['D2','north street',5,2,'upper rectangular glazed band; lower blind arcade','N027 N138 N140 N141 N142','opaque painted glass band and blind relief','direct'],
 ['D2','west yard',2,2,'blind recessed panels','N138','painted blind panels','direct'],
 ['D2','south returns',4,2,'blind arch relief / small service glazing','N131 N132','shutter cards behind relief','partly occluded; retain blind rhythm'],
 ['D2','east street',3,2,'rectangular glazing','N027 N028','shutter cards','inferred from visible street band'],
 ['D3','west yard',5,2,'wide rectangular lower glazing; one arched upper screen','N074 N129 N130','lower shutter cards and upper painted arch','direct'],
 ['D3','south gable',3,2,'paired glazed/panelled central door, two rectangular windows, upper arch','N075 N076','four opaque leaves, two shutters, painted upper arch','direct'],
 ['D3','east street',6,2,'rectangular glazed windows','N028 N029','rectangular shutter cards','partly occluded by fence; repeat visible type'],
 ['D3','north end',3,2,'rectangular windows','N138','rectangular shutter cards','inferred from neighbouring bays'],
 ['D4','east street loggia',8,2,'open arcade, rectangular glazed wall openings behind','N187 N188 N189 N190 N191 N192','open arcade; five shutter bays behind','direct type; 8-bay arcade frozen'],
 // NQWIN2 task B corrects these two types against N039/N083; bay counts are unchanged.
 ['D4','west lane',5,2,'rectangular green louvred shutters','N080 N083 N084','small shutter cards','direct'],
 ['D4','north end',1,2,'rectangular green louvred shutters','N039 N079 N080','shutter cards','direct'],
 ['D4','south end',1,2,'rectangular glazed windows','N193','shutter cards','inferred from north end; partly hidden'],
 ['D9','all sides',0,0,'open ramp/parking; no classroom windows','N133 N134 N136 N137','ramp','direct; no change'],
 ['D5','absent',0,0,'no D5 element in approved plan','room map / plan_v2b','absent','not a facade'],
 ['S2','yard / stair / rear',1,2,'open stair portals; rectangular shutter at landing','N054 N055 N056 N111 N112 N115','open portals and shutters','direct; stairwell geometry outside write set'],
 ['S8','yard / stair / rear',1,2,'open stair portals; rectangular landing shutter','N125 N128 N129 N131','open portals and shutters','direct; stairwell geometry outside write set'],
 ['S9','yard / stair / rear',1,2,'open stair portals; rectangular landing shutter','N079 N080 N088','open portals and shutters','direct; stairwell geometry outside write set'],
 ['G1a','yard',1,1,'rectangular glazed door','N030 N031 N032','open rectangular portal','partly occluded; glazed door inferred'],
 ['G1a','street / north / south',0,1,'blind small lodge walls','N030 N031 N032','blind walls','no visible opening; retain blind'],
 ['G1b','yard',1,1,'rectangular glazed door','N030 N031 N032 N148','open rectangular portal','partly occluded; glazed door inferred'],
 ['G1b','street / north / south',0,1,'blind small lodge walls','N030 N031 N032 N148','blind walls','no visible opening; retain blind'],
];

// NQWIN1 executable bay ledger. Unseen elevations retain the survey's explicit
// inference; stair portals and blind/shared returns are intentionally absent.
export const FACADE_OPENINGS = [
 ['D7','veranda',13,2,'wide-arch',[2,12],[[0,1,4,6,7,9,10,11],[0,1,4,6,7,9,10]],'arch-door'],
 ['D8','veranda',13,2,'wide-arch',[0],[[1,4,7,10,11],[1,4,7,10,11]],'arch-door'],
 ['D7','rear',13,2,'shutter',[0,10]],['D8','rear',13,2,'shutter',[12]],['D6','rear',9,2,'shutter'],
 ['D6','yard',9,2,'rect-glass',[],[[1,2,6,7],[]],'rect-door'],
 ['J1','rear2',2,2,'shutter'],['J2','rear2',2,2,'shutter'],['J2','rear3',2,2,'shutter'],
 ['D1','edge0',9,4,'shutter'],['D1','edge1',4,4,'shutter'],['D1','edge2',9,4,'rect-glass'],['D1','edge3',4,4,'rect-glass'],
 ['D1','yard-entry',9,1,'rect-door',[0,1,7,8]],
 ['D2','edge2',2,2,'rect-glass'],['D2','edge3',2,2,'rect-glass'],['D2','edge4',3,2,'rect-glass'],['D2','north',5,2,'rect-glass'],
 ['D3','west',5,1,'rect-glass'],['D3','west-upper',1,2,'tall-arch'],['D3','south',3,2,'rect-glass',[],[[1],[]],'rect-door'],
 ['D3','edge2',6,2,'rect-glass'],['D3','edge3',3,2,'rect-glass'],
 ['D4','edge0',5,2,'shutter'],['D4','edge1',1,2,'rect-glass'],['D4','edge2',8,2,'rect-glass',[],[[1,3,6],[1,3,6]],'rect-door'],['D4','edge3',1,2,'shutter'],
 ['G1a','yard',1,1,'rect-door'],['G1b','yard',1,1,'rect-door'],
];
export function expectedOpenings(){
 const out=[];
 for(const [host,facade,bays,rows,type,skip=[],doors=[],doorType]of FACADE_OPENINGS)for(let row=0;row<rows;row++)for(let bay=0;bay<bays;bay++){
  if(skip.includes(bay))continue;
  if(host==='D6'&&facade==='yard'&&row===0&&[3,4,5].includes(bay))continue;
  if(host==='D1'&&facade==='edge2'&&row<2&&bay>=2&&bay<=6)continue;
  if(host==='D2'&&facade==='north'&&row===0)continue;
  if(host==='D3'&&facade==='west-upper'&&row===0)continue;
  if(host==='D3'&&facade==='south'&&row===1&&bay!==0)continue;
  out.push({host,facade,row,bay,type:host==='D6'&&facade==='yard'&&row===1||host==='D3'&&facade==='south'&&row===1?'tall-arch':doors[row]?.includes(bay)?doorType:type});
 }
 return out;
}
