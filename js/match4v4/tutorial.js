// A practice action is deliberately consumed here, before any transport call.
export function createTutorial({clock=()=>performance.now(),onChange=()=>{},storage=globalThis.localStorage}={}) {
  let keys=[],index=-1,at=0,braceAt=null,changed=false;
  const done=()=>{if(!keys.length)return;try{storage?.setItem('hp3d.m4.tutorial.'+keys[0][0],'1');}catch{}};
  const api={
    hinted(mode){try{return storage?.getItem('hp3d.m4.tutorial.'+mode)==='1';}catch{return false;}},
    start(mode,newcomer){if(!newcomer)return false;keys=[1,2,3].map(n=>mode+'-T'+n);index=0;at=clock();braceAt=null;changed=false;onChange(api.current());return true;},
    rhythm(){const delta=clock()-at-1000,period=900;return {phase:((delta%period)+period)%period/period,distance:Math.abs(delta-Math.round(delta/period)*period)};},
    current(){return index>=0&&index<keys.length?keys[index]:null;},
    advance(){if(!api.current())return;index++;at=clock();braceAt=null;if(index>=keys.length){done();index=-1;}onChange(api.current());},
    frame(){if(!api.current())return;if(braceAt!==null&&clock()-braceAt>=1000)api.advance();else if(clock()-at>=5000)api.advance();},
    action(kind,{good=true,down=true}={}){
      const key=api.current();if(!key)return false;
      if(key==='A-T2'&&kind==='chat'||key==='A-T3'&&kind==='rules'||key==='B-T1'&&kind==='tap'&&good||key==='B-T3'&&kind==='tap'&&good||key==='C-T1'&&kind==='shot'||key==='C-T2'&&kind==='dive'||key==='C-T3'&&kind==='gold')api.advance();
      else if(key==='B-T2'&&kind==='brace'){if(down)braceAt??=clock();else braceAt=null;}
      changed=true;return true;
    },
    skip(){done();index=-1;braceAt=null;onChange(null);},
    get practiced(){return changed;},dispose(){index=-1;onChange(null);}
  };return api;
}
