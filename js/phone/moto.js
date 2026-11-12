export function callNearbyMoto(ctx) {
  const result=ctx.game?.callMoto?.()||{ok:false,reason:ctx.lang==='en'?'Could not call a motorbike right now.':'Không thể gọi xe lúc này.'};
  if(result.ok)ctx.game?.resident?.signal('moto:called');
  ctx.notify({title:result.ok?(ctx.lang==='en'?'A motorbike has been called to your location.':'Đã gọi xe máy tới gần bạn'):result.reason});
  return result;
}
