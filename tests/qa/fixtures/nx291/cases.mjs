// Small authoritative-source shapes exercise the reader without the normalizer.
const lawCase=(label,law,values,extra={},spec={type:'choice'})=>({
 label,source:{...extra,params:{value:law}},
 kit:{family:'stream_fixture',params:{value:spec},paramSources:{value:'params.value'}},
 samples:values.map(value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{value}),
});

export function smallCases(){
 const binary=[true,false,true,false],numbers=[1,2,3,2];
 const cases=[
  lawCase('literal','fixed',['fixed','fixed']),
  lawCase('numeric boolean',.5,binary),
  lawCase('numeric bounds',[1,3],numbers),
  lawCase('range member',{range:[1,3]},numbers),
  lawCase('values member',{values:['a','b']},['a','b']),
  lawCase('perFloor',{type:'perFloor',of:{type:'choice',values:['a','b']}},[['a','b'],[],null,['b','a']]),
  lawCase('per_door',{type:'per_door',values:{a:3,b:1}},['a','a','a','b']),
  lawCase('by_subtype',{dist:'by_subtype',panel:{a:3,b:1},default:{a:1,b:3}},[
   {value:'a',subtype:'panel'},{value:'b',subtype:'panel'},{value:'b',subtype:'other'},
  ]),
  lawCase('poisson numeric',{dist:'poisson',mean:2},[0,1,2,5]),
  lawCase('poisson flats expression',{dist:'poisson',mean:'0.25*flats_top'},[{value:1,flats_top:4},{value:3,flats_top:8}]),
  lawCase('poisson linear expression',{dist:'poisson',mean:'0.1 + 0.2 * scale'},[{value:1,scale:2},{value:0,scale:4}]),
  lawCase('poisson unknown expression',{dist:'poisson',mean:'unknown'},[0,1]),
  lawCase('palette',{dist:'palette',palette:'wall'},['gray','white'],{palette:{wall:[{c:'gray',w:3},{c:'white'}]}}),
  lawCase('subtype weights',{from:'subtypes.w'},['a','b'],{subtypes:{a:{w:3},b:{w:1}}}),
  lawCase('discrete',{dist:'discrete',values:{1:3,2:1}},[1,1,1,2]),
  lawCase('weighted alias',{dist:'w',v:{a:1,b:1}},['a','b']),
  lawCase('choice weights',{type:'choice',values:['a','b'],weights:[3,1]},['a','a','a','b']),
  lawCase('choice aliases',{d:'choice',v:['a','b'],w:[1,3]},['a','b']),
  lawCase('choice conditioned weights',{type:'choice',values:['a','b'],weights:[1,1],weightsBy:{left:[3,1]},weightsKey:'side'},[
   {value:'a',side:'left'},{value:'b',side:'right'},
  ]),
  lawCase('int',{type:'int',min:1,max:3,w:[1,2,1]},numbers),
  lawCase('uniform_int',{dist:'uniform_int',a:1,b:3},numbers),
  lawCase('bool',{type:'bool',p:.5},binary),
  lawCase('bernoulli',{dist:'bernoulli',p:.5},binary),
  lawCase('probability member',{p:.5},binary),
  lawCase('programme probability',{p:{shop:.25,home:.75}},[{value:true,programme:'shop'},{value:false,programme:'home'}]),
  lawCase('style probability',{p:{plain:.5}},[{value:true,style:'plain'},{value:false,style:'plain'}]),
  lawCase('street probability',{p:'by street class: source'},[
   {value:true,streetContext:'avenue'},{value:false,streetContext:'lane'},{value:false},
  ]),
  lawCase('height probability',{p:'floorsTarget source'},[{value:true,tallSite:true},{value:false,tallSite:false}]),
  lawCase('linear probability',{p:'0.1 + 0.2 * scale'},[{value:true,scale:2},{value:false,scale:1}]),
  lawCase('unknown probability',{p:'unknown'},binary),
  ...['range','uniform','uni','u'].map(type=>lawCase(type,{type,a:1,b:3},numbers)),
  lawCase('triangular mean and quantization',{d:'u',v:[1,3],mode:1.5,step:.2},numbers),
  lawCase('beta',{dist:'beta',a:2,b:3,min:1,max:3,q:.1},numbers),
  lawCase('beta default bounds',{type:'beta',a:2,b:3},[0,.4,1]),
  lawCase('normal',{type:'normal',mu:2,sd:.5,min:1,max:3,q:.1},numbers),
  ...['norm','n'].map(dist=>lawCase(dist,{dist,v:[2,.5,1,3]},numbers)),
  lawCase('source switch is unchecked',{type:'switch'},[1,2]),
  lawCase('unknown source is unchecked',{dist:'unhandled'},[1,2]),
 ];
 cases.push({label:'switch provenance, skipped values and pinned parameters',
  source:{params:{a:{type:'choice',values:['a','b']},b:{type:'uniform',min:0,max:2}}},
  kit:{family:'stream_fixture',params:{value:{type:'switch',key:'kind',cases:{a:{type:'choice'},b:{type:'range'}}},pinned:{type:'choice'},context:{ctxOnly:true}},paramSources:{value:{a:'params.a',b:'params.b'}}},
  options:{pinned:['pinned']},samples:[{kind:'a',value:'a'},{kind:'b',value:1},{kind:'missing',value:0},{kind:'a',value:null},{kind:'a',value:[]}]});
 cases.push({label:'direct neighbour params',source:{neighbourKeys:['value'],params:{value:{type:'choice',values:['a','b']}}},
  kit:{family:'stream_fixture',params:{value:{type:'choice'}},paramSources:{}},samples:[{value:'a'},{value:'b'}]});
 for(const samples of [[{deviations:['a','b']},{deviations:['b','c']},{deviations:['a','b','c']}],[]])cases.push({
  label:'Poisson-binomial deviations '+samples.length,source:{rowGrammar:{perHouseDeviations:{minCount:2,pool:{a:.2,b:.6,c:.4,note:'source'}}}},
  kit:{family:'stream_fixture',params:{deviations:{type:'choice'}},paramSources:{}},samples,
 });
 cases.push({label:'collective grid, gallery alias and previous-floor dependence',source:{family:'collective_old',states:{ground:{A:{w:'0.4 + 0.2 * commercial'},B:{w:'0.6 - 0.2 * commercial'}},upper:{ORIG_BALC:{w:.4},B:{w:.6}}}},
  kit:{family:'collective_old',params:{flatStates:{type:'perFloor'}},paramSources:{}},samples:[
   {flats_top:2,floors:3,commercial:.5,subtype:'gallery',flatStates:['A','B','CORR','B','CORR','B']},
   {flats_top:2,floors:3,commercial:0,subtype:'panel',flatStates:['B','A','ORIG_BALC','B','B','B']},
  ]});
 cases.push({label:'door rejection law, dock subset, open shed and latent stack colour',
  source:{family:'port_warehouse',params:{containerMix:{values:{a:.4,b:.6}},stackHeight:{values:{2:.5,3:.5}},containerColour:{palette:'box'}},palette:{box:[{c:'gray',w:2},{c:'white',w:1}]}},
  kit:{family:'port_warehouse',params:{doorPattern:{type:'perFloor'},yardLayout:{type:'perFloor'}},paramSources:{}},samples:[
   {bayCount:3,doorRatio:.33,subtype:'closed',dock:false,doorPattern:['W','D','W'],yard:true,yardRows:1,yardLayout:['a/3/gray/rust/white']},
   {bayCount:3,doorRatio:.67,subtype:'closed',dock:false,doorPattern:['D','W','D'],yard:true,yardRows:1,yardLayout:['b/2/white/gray']},
   {bayCount:3,doorRatio:.33,subtype:'closed',dock:true,doorPattern:['D','W','W'],yard:false},
   {bayCount:3,doorRatio:.33,subtype:'open_shed',dock:false,doorPattern:['O','O','O'],yard:false},
  ]});
 const first=cases[0];cases.push({...first,label:'empty input',samples:[]});
 return cases;
}

export function negativeCases(){
 const cases=[
  lawCase('biased choice',{type:'choice',values:['a','b']},Array(20).fill('a')),
  lawCase('missing state',{type:'choice',values:['a','b']},[{},{}]),
  lawCase('unknown state',{type:'choice',values:['a','b']},['missing','missing']),
  // Correct mean, bad bounds: the range assertion must still reject this.
  lawCase('out-of-range values',{type:'uniform',min:1,max:3},[0,4]),
 ];
 const small=smallCases(),deviations=small.find(c=>c.label==='Poisson-binomial deviations 3');
 for(const values of [[],['unknown'],['a']])cases.push({...deviations,label:'invalid deviations '+JSON.stringify(values),samples:[{deviations:values}]});
 const collective=small.find(c=>c.source.family==='collective_old');
 cases.push({...collective,label:'missing flat states',samples:[{...collective.samples[0],flatStates:Array(6).fill('MISSING')}]});
 cases.push({...collective,label:'wrong flat grid size',samples:[{...collective.samples[0],flatStates:[]}],error:'flatStates dimensions differ from source grid'});
 const port=small.find(c=>c.source.family==='port_warehouse'),row=port.samples[0];
 cases.push({...port,label:'biased door positions',samples:Array.from({length:20},()=>({...row,yard:false}))});
 cases.push({...port,label:'missing yard states',samples:[{...row,yardLayout:['missing/3/missing/missing/missing']}]});
 cases.push({...port,label:'wrong door count',samples:[{...row,doorPattern:['W','W','W']}],error:'doorPattern source count mismatch'});
 cases.push({...port,label:'wrong door grid size',samples:[{...row,doorPattern:['D','W']}],error:'doorPattern source count mismatch'});
 cases.push({...port,label:'wrong yard row count',samples:[{...row,yardLayout:[]}],error:'yard row count mismatch'});
 cases.push({...port,label:'wrong stack height',samples:[{...row,yardLayout:['a/3/gray']}],error:'stack height mismatch'});
 return cases;
}
