// External tour activities can commit a new quest revision before the player
// acknowledges them. Keep this read inside the UI's existing busy boundary.
export async function storyIntent(qnet,q,kind,optionId){
 if(q.version>32&&kind==='event')await qnet.sync();
 return qnet.intent({kind,targetId:q.id,...(optionId?{optionId}:{})});
}
