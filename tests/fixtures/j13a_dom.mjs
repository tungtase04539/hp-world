export function fakeDOM(){
  const make=tag=>({tagName:tag,children:[],style:{setProperty(k,v){this[k]=String(v);}},dataset:{},attributes:{},className:'',textContent:'',setAttribute(k,v){this.attributes[k]=String(v);},append(...nodes){this.children.push(...nodes);},remove(){this.removed=true;},get classList(){const e=this;return {add(n){e.className+=' '+n;},toggle(n,on){e.className=e.className.split(' ').filter(x=>x!==n).join(' ')+(on?' '+n:'');}};}});
  return {createElement:make,createElementNS(_ns,tag){const e=make(tag);e.namespaceURI=_ns;return e;},createTextNode(text){return {textContent:text};},body:make('body')};
}
