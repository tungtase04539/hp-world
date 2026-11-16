await import('../net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const skins=await import('../../js/shared/shuttle_skins.js').catch(()=>({}));
const {SHUTTLES,shuttleUnlock,shuttleOffer,shuttleBagState}=skins;
const {ownsGear,DEFAULT_IDS,gearKind}=await import('../../js/shared/life2.js');
const id=s=>'life2_cau_'+s;
const progress=(totalStars=0,levels=[])=>({totalStars,levels});
test('C catalog has eight original bilingual cosmetic shuttles and the approved policy prices',()=>{
 assert.equal(SHUTTLES?.length,8,'DACAU2C must extend the ACTGEAR catalog with eight shuttles');
 assert.equal(new Set(SHUTTLES.map(row=>row.id)).size,8);
 assert.deepEqual(SHUTTLES.map(row=>row.price),[0,3000,3000,4000,5000,6000,8000,0]);
 for(const row of SHUTTLES){assert.ok(row.vi&&row.en);assert.ok(row.feathers.length>=4&&row.feathers.length<=6);assert.equal(gearKind(row.id),'shuttle');assert.equal(row.category,'shuttle');assert.equal(row.price>0,!row.default&&!row.gift);assert.deepEqual(Object.keys(row).filter(k=>/speed|physics|score|reward|window/i.test(k)),[]);}
 assert.deepEqual(SHUTTLES.map(row=>[row.needStage||null,row.needStars||null]),[[null,null],[1,null],[1,null],[2,null],[null,12],[3,null],[null,20],[null,30]]);
});
test('C unlocks use every level of the cleared stage and inclusive 12, 20 and 30-star boundaries',()=>{
 for(const [name,threshold]of [['ke_soc',12],['den_long',20],['anh_sao',30]]){assert.deepEqual(shuttleUnlock(id(name),progress(threshold-1)),{ok:false,needStars:threshold});assert.deepEqual(shuttleUnlock(id(name),progress(threshold)),{ok:true});}
 for(const [stage,name,levels]of [[1,'phuong',[1,2]],[1,'song',[1,2]],[2,'la_bang',[3,4,5]],[3,'hoang_hon',[6,7,8]]]){
  const rows=levels.map(level=>({level,bits:1,stars:1}));assert.deepEqual(shuttleUnlock(id(name),progress(30,rows.slice(1))),{ok:false,needStage:stage});assert.deepEqual(shuttleUnlock(id(name),progress(0,rows)),{ok:true});assert.equal(shuttleUnlock(id(name),{levels:Object.fromEntries(rows.map(r=>[r.level,{bits:1}]))}).ok,true);
 }
 assert.deepEqual(shuttleUnlock('fake',progress(30)),{ok:false});
});
test('C defaults and the thirty-star gift are implicit for old saves and are never offers',()=>{
 assert.ok(DEFAULT_IDS.includes(id('do_pho')));assert.equal(ownsGear(id('do_pho'),0),true);
 assert.equal(ownsGear(id('anh_sao'),0,progress(29)),false);assert.equal(ownsGear(id('anh_sao'),0,progress(30)),true);
 assert.equal(shuttleOffer(id('do_pho')),null);assert.equal(shuttleOffer(id('anh_sao')),null);
 const fresh=shuttleBagState();assert.deepEqual(fresh.filter(row=>row.owned).map(row=>row.id),[id('do_pho')]);
 const gift=shuttleBagState({progress:progress(30),items:{}});assert.equal(gift.find(row=>row.id===id('anh_sao')).equippable,true);assert.equal(gift.find(row=>row.id===id('anh_sao')).buyable,false);
});
