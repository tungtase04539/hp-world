// Engine/cache regression fixture, independent of authored story structure.
export function genericQuest(){
  const text={vi:'Thử thao tác',en:'Exercise an action'};
  return {id:'story.1.1',version:1,kind:'main',status:'live',phase:'personal',title:text,summary:text,
    giver:{npcId:'man_ga'},requires:{},repeat:{mode:'once'},rewards:{},steps:[
      {id:'opening',kind:'talk',text,target:{npcId:'man_ga',radiusM:4}},
      {id:'search',kind:'collect',text,target:{landmarkId:'station',radiusM:25}},
      {id:'closing',kind:'talk',text,target:{npcId:'man_ga',radiusM:4}},
    ]};
}
