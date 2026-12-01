// Small expression language shared by the authored kit dialects. No object traversal.
const cache=new Map();
const functions=Object.freeze({min:Math.min,max:Math.max,clamp:(v,a,b)=>Math.min(b,Math.max(a,v)),floor:Math.floor,ceil:Math.ceil,round:Math.round,abs:Math.abs,sin:Math.sin});
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function parse(src){
 if(src.length>4096)throw Error('expression too long');
 const ts=[];let at=0;
 while(at<src.length){const rest=src.slice(at),space=/^\s+/.exec(rest);if(space){at+=space[0].length;continue;}
  const m=/^(?:\d+(?:\.\d*)?(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?|\$[A-Za-z_][\w.]*|[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*|'(?:[^'\\]|\\['\\])*'|"(?:[^"\\]|\\["\\])*"|===|!==|==|!=|<=|>=|&&|\|\||[+\-*/%()!,?:<>])/.exec(rest);
  if(!m)throw Error('invalid token at '+at);ts.push(m[0]);at+=m[0].length;
 }
 let i=0,depth=0;const peek=()=>ts[i],take=()=>ts[i++],expect=t=>{if(take()!==t)throw Error('expected '+t);};
 function atom(){if(++depth>128)throw Error('expression nesting');const t=take();let n;
  if(t==='('){n=conditional();expect(')');}
  else if(t==='-'||t==='+'||t==='!')n={op:'unary'+t,a:atom()};
  else if(t&&/^(?:\d|\.\d)/.test(t))n={value:Number(t)};
  else if(t&&(t[0]==="'"||t[0]==='"'))n={value:t.slice(1,-1).replace(/\\(['"\\])/g,'$1')};
  else if(t==='true'||t==='false')n={value:t==='true'};
  else if(t&&/^\$?[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*$/.test(t)){
   if(peek()==='('){if(!own(functions,t))throw Error('unknown function '+t);take();const args=[];if(peek()!==')'){do{args.push(conditional());if(peek()!==',')break;take();}while(true);}expect(')');n={call:t,args};}
   else n={name:t.replace(/^\$/,'')};
  }else throw Error('expected value, got '+String(t));depth--;return n;
 }
 const binary=(next,ops)=>()=>{let a=next();while(ops.includes(peek())){const op=take();a={op,a,b:next()};}return a;};
 const product=binary(atom,['*','/','%']),sum=binary(product,['+','-']),compare=binary(sum,['<','<=','>','>=']),equality=binary(compare,['==','!=','===','!==']),and=binary(equality,['&&']),or=binary(and,['||']);
 function conditional(){const a=or();if(peek()!=='?')return a;take();const b=conditional();expect(':');return {op:'?:',a,b,c:conditional()};}
 const tree=conditional();if(i!==ts.length)throw Error('unexpected '+peek());return tree;
}
function run(n,v){
 if(own(n,'value'))return n.value;
 if(n.name){if(!own(v,n.name)||['__proto__','prototype','constructor'].includes(n.name))throw Error('unknown identifier '+n.name);return v[n.name];}
 if(n.call)return functions[n.call](...n.args.map(a=>run(a,v)));
 const a=run(n.a,v);
 if(n.op==='?:')return run(a?n.b:n.c,v);if(n.op==='&&')return a&&run(n.b,v);if(n.op==='||')return a||run(n.b,v);
 if(n.op==='unary-')return -a;if(n.op==='unary+')return +a;if(n.op==='unary!')return !a;
 const b=run(n.b,v);
 switch(n.op){case '+':return a+b;case '-':return a-b;case '*':return a*b;case '/':return a/b;case '%':return a%b;case '<':return a<b;case '<=':return a<=b;case '>':return a>b;case '>=':return a>=b;case '==':case '===':return a===b;case '!=':case '!==':return a!==b;default:throw Error('bad operator');}
}
export function evalExpr(src,vars={}){
 try{if(typeof src==='number'||typeof src==='boolean')return src;if(typeof src!=='string')throw Error('expected expression');let tree=cache.get(src);if(!tree){tree=parse(src);if(cache.size>=4096)cache.clear();cache.set(src,tree);}const r=run(tree,vars);if(typeof r==='number'&&!Number.isFinite(r))throw Error('non-finite result');return Object.is(r,-0)?0:r;}
 catch(e){throw Error((vars._context||'kit/expression')+': '+e.message+' in '+String(src));}
}
