// Capture the phone's existing network API, without replacing any response.
export async function capturePhoneNet(page){
 await page.evaluate(async()=>{
  const registry=await import('/js/phone/registry.js');
  const remove=registry.registerPhoneApp({id:'ov5-net-probe',title:{vi:'QA'},icon:'/assets/uikit/icons/club.svg',solo:false,mount(host,ctx){window.ov5FeatureNet=ctx.net;}});
  try{registry.openPhone('ov5-net-probe');registry.closePhone();}finally{remove();}
  if(!window.ov5FeatureNet)throw Error('Online phone API unavailable');
 });
}
