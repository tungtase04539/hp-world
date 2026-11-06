import {createHash} from 'node:crypto';
import {validateSoRequest} from '../../../js/shared/v2/so16/api.js';

export function soError(code,status=400){throw Object.assign(new Error(code),{status,code});}
export function canonical(value){
 if(Array.isArray(value))return value.map(canonical);
 if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));
 return value;
}
export const sameSoValue=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
export const soHash=value=>createHash('sha256').update(typeof value==='string'||Buffer.isBuffer(value)?value:JSON.stringify(canonical(value))).digest('hex');
export function validateCommand(action,body,catalog){
 const valid=validateSoRequest(action,body,catalog);if(valid!==true)soError(valid.code);
}
export function freshSoPosition(position,policy){
 if(!position||![position.x,position.z,position.age].every(Number.isFinite)||position.age<0||position.age>policy.sessionMaxAgeMs)soError('position_unavailable',409);
 return {x:position.x,...(Number.isFinite(position.y)?{y:position.y}:{}),z:position.z,age:position.age,...(Number.isFinite(position.mode)?{mode:position.mode}:{})};
}
export function captureAge(shot,now,policy){
 if(shot.capturedAtMs<now-policy.captureMaxAgeMs||shot.capturedAtMs>now+policy.captureFutureMs)soError('invalid_so_request');
}
export function captureAuthority(shot,{now,position,hour,weather},policy){
 captureAge(shot,now,policy);const pose=freshSoPosition(position,policy);
 if(Math.hypot(shot.camera.x-pose.x,shot.camera.z-pose.z)>policy.cameraDistanceM)soError('position_unavailable',409);
 if(!Number.isFinite(hour)||hour<0||hour>=24||!policy.weatherStates.includes(weather?.state)||!Number.isFinite(weather?.precipitation)||weather.precipitation<0||weather.precipitation>1)soError('unavailable',503);
 return {acceptedAtMs:now,position:pose,hour,weather:{state:weather.state,precipitation:weather.precipitation}};
}
export function photoDto(row){return {id:row.photo_id,capturedAtMs:row.captured_at_ms,hour:row.authority.hour,weather:row.authority.weather,landmarkId:row.shot.landmarkId,missionId:row.mission_id,frameId:row.mission_id===null?'polaroid':'tem'};}

/** Called only under the service's account and advisory locks. Shared validator
 * checks exact metadata keys and encoded lengths before its bounded JPEG decode.
 * Receipts retain hashes/DTOs only; neither base64 nor decoded bytes enter JSON.
 */
export function createSoAlbum({policy,now,position,hour,weather}){
 return {
  async list(q,accountId){const rows=(await q.query('SELECT photo_id,captured_at_ms,shot,authority,mission_id FROM v2_so_album WHERE account_id=$1 ORDER BY captured_at_ms,photo_id',[accountId])).rows;return {photos:rows.map(photoDto),capacity:policy.albumCapacity};},
  async post(q,accountId,b){
   if(await q.one('SELECT photo_id FROM v2_so_receipt WHERE photo_id=$1',[b.photoId]))soError('idempotency_conflict',409);
   const count=await q.one('SELECT count(*)::int AS n FROM v2_so_album WHERE account_id=$1',[accountId]);if(count.n>=policy.albumCapacity)soError('album_full',409);
   const authority=captureAuthority(b.shot,{now:now(),position:position(accountId),hour:hour(),weather:weather()},policy);
   const row=await q.one('INSERT INTO v2_so_album(photo_id,account_id,captured_at_ms,shot,authority,image,tile) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING photo_id,captured_at_ms,shot,authority,mission_id',[b.photoId,accountId,b.shot.capturedAtMs,b.shot,authority,Buffer.from(b.image,'base64'),Buffer.from(b.tile,'base64')]);
   return {photo:photoDto(row)};
  },
  async remove(q,accountId,photoId){
   const row=await q.one('DELETE FROM v2_so_album WHERE account_id=$1 AND photo_id=$2 RETURNING photo_id',[accountId,photoId]);if(!row)soError('not_found',404);return {deleted:photoId};
  },
 };
}

export function albumFingerprint(route,body){
 if(route!=='albumPost')return soHash({route,body});
 // The encoded values have already passed canonical-base64 validation.
 return soHash({route,body:{...body,image:soHash(Buffer.from(body.image,'base64')),tile:soHash(Buffer.from(body.tile,'base64'))}});
}
