export function callNearbyMoto(ctx) {
  const result=ctx.game?.callMoto?.()||{ok:false,reason:'Không thể gọi xe lúc này.'};
  ctx.notify({title:result.ok?'Đã gọi xe máy tới gần bạn':result.reason});
  return result;
}
