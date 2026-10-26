// Content-owned, per-scene NPC anchors. Never mutate the public job/contact
// points, and never accept an anchor from an intent or saved client position.
export function tourSceneAnchor(npcs,npcId,questId){
 const p=npcs?.find(n=>n.id===npcId)?.sceneAnchors?.[questId];
 return p&&Number.isFinite(p.x)&&Number.isFinite(p.z)?{x:p.x,z:p.z,reachable:true}:null;
}
