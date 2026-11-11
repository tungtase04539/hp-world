// Delay only the optional import seam; execute the real controller/adapter.
export async function resolve(specifier,context,next){
  const result=await next(specifier,context);
  const mode=context.parentURL&&new URL(context.parentURL).searchParams.get('nx55');
  if(mode&&['./phone/house.js','./interior/home_look.js','./home_material_port.js'].includes(specifier)){
    const url=new URL(result.url);url.searchParams.set('nx55',mode);return {...result,url:url.href};
  }
  return result;
}
export async function load(url,context,next){
  const result=await next(url,context),u=new URL(url),mode=u.searchParams.get('nx55');
  if(mode&&(mode.startsWith('look')&&u.pathname.endsWith('/home_look.js')||mode.startsWith('adapter')&&u.pathname.endsWith('/home_material_port.js')||mode.startsWith('client')&&u.pathname.endsWith('/phone/house.js'))){
    return {...result,source:'globalThis.__nx55ImportRequested?.(); await globalThis.__nx55ImportGate;\n'+result.source};
  }
  return result;
}
