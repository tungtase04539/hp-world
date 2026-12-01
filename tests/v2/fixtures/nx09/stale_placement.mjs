// Mutation of a temporary source copy only: restore dispatch's stale layout
// measurements, keeping the final CSS, camera, task, input and simulation.
export function restoreStalePlacement(source){
  if(!source.includes('// Projection, blockers and placements'))return source;
  const replacements=[
    ["const rect=node.getBoundingClientRect(),width=rect.width/(area.scaleX??1),height=rect.height/(area.scaleY??1),",'const {width,height}=node.getBoundingClientRect(),'],
    [/layoutKey=\[s\.phase,[^\n]+?\.join\('\|'\)/,"layoutKey=s.phase+'|'+s.orderIndex+'|'+frame.root.dataset.layout"],
    [/if\(relayout\)\{\n        \/\/ Projection, blockers and placements[^]*?\n      \}/,'if(relayout){layoutBounds=stage.getBoundingClientRect();lastLayoutAt=at;lastLayoutKey=layoutKey;}'],
    [',scaleX:bounds.scaleX,scaleY:bounds.scaleY',''],
    ['left:(r.left-bounds.left)/bounds.scaleX,top:(r.top-bounds.top)/bounds.scaleY,right:(r.right-bounds.left)/bounds.scaleX,bottom:(r.bottom-bounds.top)/bounds.scaleY','left:r.left-bounds.left,top:r.top-bounds.top,right:r.right-bounds.left,bottom:r.bottom-bounds.top'],
    ['offset.getBoundingClientRect().width/(2*bounds.scaleX)','offset.getBoundingClientRect().width/2']
  ];
  for(const [from,to] of replacements){const changed=source.replace(from,to);if(changed===source)throw Error('NX09 mutation no longer matches production layout: '+from);source=changed;}
  return source.replaceAll('layoutBounds=null;','');
}
