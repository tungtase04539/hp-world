// Authored test data for the published contacts snapshot seam; no world boot.
export function snapshot(){
  return {status:'ready',relationshipStatus:'ready',records:[
    {id:'npc.a',zone:'K1'},{id:'npc.b',zone:'K2'},{id:'npc.c',zone:'K3'},
  ],contacts:[
    {id:'npc.a',name:{vi:'Cô Ánh',en:'Anh'},role:{vi:'Người bán hàng',en:'Vendor'},points:140,level:'than',
      messages:[{id:'line.a',vi:'Lời nhắn cũ của cô Ánh.',en:'An old note from Anh.'}],stories:[{id:'story.a'}]},
    {id:'npc.b',name:{vi:'Chú Bình',en:'Binh'},role:{vi:'Người thợ',en:'Craft worker'},points:60,level:'quen',
      messages:[{id:'line.b',vi:'Lời nhắn của chú Bình.',en:'A note from Binh.'}],stories:[]},
    {id:'npc.c',name:{vi:'Chị Cúc',en:'Cuc'},role:{vi:'Người làm vườn',en:'Gardener'},points:20,level:'biet_mat',messages:[],stories:[]},
  ]};
}

export function controlled(initial=snapshot()){
  let value=initial,refreshImpl=async()=>{},subscriptions=0,unsubscriptions=0,refreshes=0,disposals=0;
  const listeners=new Set();
  const service={
    state:()=>value,
    subscribe(fn){subscriptions++;listeners.add(fn);fn(value);return ()=>{if(listeners.delete(fn))unsubscriptions++;};},
    async refresh(){refreshes++;return refreshImpl();},
    dispose(){disposals++;},
  };
  return {service,listeners,publish(next=value){value=next;for(const fn of [...listeners])fn(value);},
    setRefresh(fn){refreshImpl=fn;},get value(){return value;},
    get counts(){return {subscriptions,unsubscriptions,refreshes,disposals,listeners:listeners.size};}};
}
