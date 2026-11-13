// All text is supplied by the test, including the runtime-selected deny token.
export const shapes = {
  conditional: (a, b) => `drawSign(flag ? ${a} : ${b});`,
  or: (a, b) => `drawSign(${a} || ${b});`,
  nullish: (a, b) => `drawSign(${a} ?? ${b});`,
  and: (a, b) => `drawSign(${a} && ${b});`,
  array: (a, b) => `const T=[${a},${b}];drawSign(T[i]);`,
  object: (a, b) => `const T={one:${a},two:${b}};drawSign(T[k.toLowerCase()]);`,
  nestedArray: (a, b) => `const T=[[${a}],[${b}]];drawSign(T[i][0]);`,
  nestedObject: (a, b) => `const T=[{name:${a}},{name:${b}}];drawSign(T[i].name);`,
  nestedKey: (a, b) => `const T={one:{labels:[${a}]},two:{labels:[${b}]}};drawSign(T[k].labels[i]);`,
  forOf: (a, b) => `const T=[${a},${b}];for(const x of T)drawSign(x);`,
  forEach: (a, b) => `const T=[${a},${b}];T.forEach((x,i)=>drawSign(x));`,
  indexLoop: (a, b) => `const T=[${a},${b}];for(let i=0;i<T.length;i++)drawSign(T[i]);`,
  injected: (a, b) => `export function mount(ui){ui.banner(flag?${a}:${b});}`,
  injectedCanvas: (a, b) => `export function mount(ctx){ctx.fillText(flag?${a}:${b},0,0);}`,
  local: (a, b) => `function label(text){drawSign(text);}label(flag?${a}:${b});`,
  localReturn: (a, b) => `function label(text){return text;}drawSign(label(flag?${a}:${b}));`,
};
