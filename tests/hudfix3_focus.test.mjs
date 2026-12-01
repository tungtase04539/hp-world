await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {host}=await import('../tools/qa/hudfix3/ui_host.mjs');
test('HUDFIX3-5 only focused text entry blocks informational notices',()=>{
  const h=host();try{
    for(const type of ['checkbox','radio','range','button','submit','reset','file','color','hidden','image']){
      const input=h.doc.createElement('input');input.type=type;h.doc.activeElement=input;assert.equal(h.noticesBlocked(h.doc),false,type);
    }
    h.doc.activeElement=h.doc.createElement('select');assert.equal(h.noticesBlocked(h.doc),false,'select');
    for(const type of ['','text','search','email','url','tel','password','number']){
      const input=h.doc.createElement('input');input.type=type;h.doc.activeElement=input;assert.equal(h.noticesBlocked(h.doc),true,type||'default text');
    }
    h.doc.activeElement=h.doc.createElement('textarea');assert.equal(h.noticesBlocked(h.doc),true);
    h.doc.activeElement={isContentEditable:true};assert.equal(h.noticesBlocked(h.doc),true);
  }finally{h.center.dispose();}
});
