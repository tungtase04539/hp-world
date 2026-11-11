// Discovered before abuse and shop4; no downstream I1 readiness dependency.
import {loadLiveShopWorld} from '../shop_world.js';

export function register(app,ctx){
  if(ctx?.enabled===false)return;
  const {tables,geometry}=loadLiveShopWorld();
  app.provide('shop4WorldTables',tables);
  app.provide('shop4Geometry',geometry);
  app.onStop(()=>geometry.dispose());
}
