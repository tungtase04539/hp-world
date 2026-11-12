import {inspect} from 'node:util';

// Only the DOM ports used by the shipped overlay and its UI3 buttons.
// Count attempted writes, including assignments of an identical value.
export function countedDocument() {
  const operations=[];
  let doc;
  const record=(kind,node,property,value)=>operations.push({kind,node,property,value});
  class DomNode extends EventTarget {
    constructor(type) {super();this.nodeType=type;this.ownerDocument=doc;this.parentNode=null;}
    [inspect.custom](){return this.nodeType===3?'Text('+this.textContent+')':this.tagName+(this.dataset.check?'['+this.dataset.check+']':'');}
    get isConnected(){return this===doc.body||!!this.parentNode?.isConnected;}
    remove(){if(!this.parentNode)return;record('remove',this);this.parentNode._children=this.parentNode._children.filter(n=>n!==this);this.parentNode=null;}
    get parentElement(){return this.parentNode;}
  }
  class Text extends DomNode {
    constructor(text){super(3);this._text=String(text);}
    get textContent(){return this._text;}
    set textContent(value){record('text',this,'textContent',value);this._text=String(value);}
  }
  class Element extends DomNode {
    constructor(tag){
      super(1);this.tagName=tag.toUpperCase();this._children=[];this.attrs={};this.className='';this.value='';this._hidden=false;
      this.dataset=new Proxy({}, {set:(target,key,value)=>{record('attribute',this,'data-'+key,value);target[key]=String(value);return true;}});
      this.style={setProperty:(key,value)=>{record('style',this,key,value);this.style[key]=String(value);},getPropertyValue:key=>this.style[key]??''};
      this.classList={contains:name=>this.className.split(' ').includes(name),add:(...names)=>{this.className=[...new Set([...this.className.split(' ').filter(Boolean),...names])].join(' ');},remove:(...names)=>{this.className=this.className.split(' ').filter(n=>!names.includes(n)).join(' ');}};
    }
    get childNodes(){return this._children;}
    get children(){return this._children.filter(n=>n.nodeType===1);}
    get options(){return this.children.filter(n=>n.tagName==='OPTION');}
    get hidden(){return this._hidden;}
    set hidden(value){record('attribute',this,'hidden',value);this._hidden=!!value;}
    append(...nodes){for(let node of nodes){if(typeof node==='string')node=doc.createTextNode(node);node.remove();node.parentNode=this;this._children.push(node);record('append',this,null,node);}}
    appendChild(node){this.append(node);return node;}
    insertBefore(node,before){if(before===null){this.append(node);return node;}const index=this._children.indexOf(before);if(index<0)throw Error('unknown insertion reference');node.remove();node.parentNode=this;this._children.splice(index,0,node);record('insert',this,null,node);return node;}
    replaceChildren(...nodes){record('replace',this);for(const node of this._children)node.parentNode=null;this._children=[];this.append(...nodes);}
    get textContent(){return this._children.map(n=>n.textContent).join('');}
    set textContent(value){record('text',this,'textContent',value);for(const n of this._children)n.parentNode=null;this._children=[];if(String(value??''))this.append(doc.createTextNode(value));}
    setAttribute(key,value){record('attribute',this,key,value);this.attrs[key]=String(value);}
    getAttribute(key){return this.attrs[key]??null;}
    contains(node){return this===node||this._children.some(n=>n===node||n.contains?.(node));}
    matches(selector){
      const tag=/^[a-z][\w-]*/i.exec(selector)?.[0];
      if(tag&&tag.toUpperCase()!==this.tagName)return false;
      for(const [,name]of selector.matchAll(/\.([\w-]+)/g))if(!this.classList.contains(name))return false;
      for(const [,name,value]of selector.matchAll(/\[([^=\]]+)(?:=["']?([^"'\]]+)["']?)?\]/g)){
        const actual=name.startsWith('data-')?this.dataset[name.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]:this.getAttribute(name);
        if(actual===undefined||actual===null||value!==undefined&&actual!==value)return false;
      }
      return true;
    }
    querySelectorAll(selector){return this.children.flatMap(n=>[...(n.matches(selector)?[n]:[]),...n.querySelectorAll(selector)]);}
    querySelector(selector){return this.querySelectorAll(selector)[0]??null;}
    closest(selector){return this.matches(selector)?this:this.parentNode?.closest(selector);}
    click(){const event=new Event('click',{cancelable:true});this.dispatchEvent(event);this.onclick?.(event);}
  }
  doc={documentElement:{lang:'en'},
    createElement(tag){const node=new Element(tag);record('create',node);return node;},
    createElementNS(_ns,tag){return this.createElement(tag);},
    createTextNode(text){const node=new Text(text);record('create',node);return node;},
    querySelector(selector){return this.body.querySelector(selector);},
  };
  doc.body=doc.createElement('body');
  return {doc,operations,reset(){operations.length=0;},
    within(node){return operations.filter(op=>node.contains(op.node));},
  };
}
