// Map DOM is sampled often; identical presentation must be a no-op.
export function text(node, value) { value=String(value); if(node.textContent!==value)node.textContent=value; }
export function attribute(node, name, value) { value=String(value); if(node.getAttribute(name)!==value)node.setAttribute(name,value); }
export function hidden(node, value) { if(node.hidden!==value)node.hidden=value; }
const styles=new WeakMap();
export function style(node, name, value) {
 let previous=styles.get(node);if(!previous){previous=new Map();styles.set(node,previous);}
 if(previous.get(name)!==value){node.style.setProperty(name,value);previous.set(name,value);}
}

// ResizeObserver supplies layout results after the browser's layout pass. Drawing
// never asks for geometry, including when other UI has pending style changes.
export function createMapGeometry(onResize) {
 const sizes=new WeakMap();
 const observer=new ResizeObserver(entries=>{
  let changed=false;
  for(const entry of entries){
   const width=Math.round(entry.contentRect.width),height=Math.round(entry.contentRect.height),old=sizes.get(entry.target);
   if(!old||old.width!==width||old.height!==height){sizes.set(entry.target,{width,height});changed=true;}
  }
  if(changed)onResize();
 });
 return {observe:node=>observer.observe(node),get:node=>sizes.get(node)||{width:0,height:0}};
}
