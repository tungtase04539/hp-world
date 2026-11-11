// Owner: NX94. Online commissions reuse G6 scoring, NXWg reservations and G16
// uploads. G11 alone settles money; every completion port uses its supplied q.
import {createHash} from 'node:crypto';
import {createServiceWork} from './service_work.js';
import {loadSoCatalog} from '../so.js';
import {albumFingerprint,photoDto,sameSoValue,soHash} from '../so_album.js';
import {httpError} from '../../http/router.js';
import {isUuid} from '../../chat/util.js';
import {photoPlugin} from '../../../../js/shared/v2/jobs/service/photo.js';
import {encodeShot,decodeShot,SHOT_CODEC} from '../../../../js/shared/v2/jobs/service/photo_geom.js';
import {createJobHost} from '../../../../js/shared/v2/jobs/host.js';
import {basePrice} from '../../../../js/shared/v2/shop_sim.js';

const fail=code=>{throw httpError(409,code);};
const ms=value=>new Date(value).getTime();
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
function destinationId(orderId){
 const h=sha('g11:photo:'+orderId).slice(0,32);
 return [h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join('-');
}

export function createPhotoServiceProvider({app,tables,host=createJobHost({tables,plugins:[photoPlugin]}),offerContext}={}){
 // Loading the G16 policy and resolving application services happen only in
 // calls. In particular this factory is safe before service_tour/so/services.
 let catalog;
 const policy=()=> (catalog??=loadSoCatalog()).pages.layout.rules.api;
 const work=createServiceWork({app,kind:'photo',jobId:'chup_anh',reservedJobId:'svc_photo',host,tables,extraIds:['photoId'],
  async makeInnerTask(input){
   const extra=await offerContext?.(input.q,{account:input.sellerId,jobId:input.jobId,at:input.now})??{};
   return host.makeOffer({jobId:input.jobId,seed:input.seed,rank:input.rank,ctx:{...input.ctx,...extra}});
  },
 });
 async function taskRow(q,order,proof){
  const row=await q.one('SELECT * FROM v2_jobs4_task WHERE account_id=$1 AND task_id=$2',[order.seller_id,proof.taskId]);
  if(!row)fail('photo_unbound');return row;
 }
 async function sourceProof(q,order,proof,row){
  const photoId=proof.extraIds?.photoId;
  if(!isUuid(photoId))fail('photo_source_invalid');
  const source=await q.one(`SELECT a.*,r.account_id AS upload_owner,r.request_id AS upload_request,
   r.fingerprint AS upload_fingerprint,r.result AS upload_result FROM v2_so_album a
   LEFT JOIN v2_so_receipt r ON r.photo_id=a.photo_id WHERE a.photo_id=$1 FOR UPDATE OF a`,[photoId]);
  if(!source)fail('photo_source_missing');
  if(source.account_id!==order.seller_id||source.upload_owner!==order.seller_id||source.mission_id!==null||
   !sameSoValue(source.upload_result?.photo,photoDto(source)))fail('photo_source_invalid');
  if(albumFingerprint('albumPost',{requestId:source.upload_request,photoId:source.photo_id,shot:source.shot,
   image:Buffer.from(source.image).toString('base64'),tile:Buffer.from(source.tile).toString('base64')})!==source.upload_fingerprint)fail('photo_source_invalid');
  const sc=row.settlement_context,events=JSON.parse(sc.eventsJson),submitted=ms(row.submitted_at),accepted=ms(row.accepted_at);
  // Reuse the real host/scorer on the kernel's immutable events, never a client
  // score or a price. This also binds the delivery selection to its own shot.
  const scored=host.evaluate({jobId:'chup_anh',task:row.task.innerTask,events,elapsedS:(submitted-accepted)/1000,afkMs:sc.afkMs});
  if(scored.valid!==true||scored.quality!==proof.quality||scored.verifiedMinutes!==row.evaluation.verifiedMinutes)fail('photo_source_invalid');
  const delivery=events.at(-1),chosen=delivery?.kind==='deliver'&&events.find(e=>e.kind==='shot'&&e.payload.s===delivery.payload.s);
  const decoded=chosen&&decodeShot(chosen.payload),captured=Number(source.captured_at_ms),p=policy();
  const encoded=chosen&&encodeShot(source.shot,delivery.payload.s);
  if(!chosen||decoded?.ok===false||!Number.isSafeInteger(captured)||captured<accepted||captured>submitted||
   captured!==source.shot.capturedAtMs||Math.abs(captured-(accepted+chosen.atMs))>p.captureFutureMs||
   !Number.isSafeInteger(source.authority.acceptedAtMs)||source.authority.acceptedAtMs>submitted||
   encoded?.ok===false||
   // Match at the G6 codec's published precision, including camera x/z. Unit
   // quaternion normalization can move an already decoded component by one
   // quantization unit; positions, dimensions and field of view match exactly.
   !sameSoValue({...encoded,c:[...encoded.c.slice(0,3),encoded.c[7]]},
    {...chosen.payload,c:[...chosen.payload.c.slice(0,3),chosen.payload.c[7]]})||
   encoded.c.slice(3,7).some((v,i)=>Math.abs(v-chosen.payload.c[i+3])>1)||
   ['x','z'].some(k=>Math.abs(decoded.camera[k]-source.shot.camera[k])>.5/SHOT_CODEC.coordinateScale+1e-9))fail('photo_source_invalid');
  const binding={taskId:proof.taskId,orderId:order.id,photoId:source.photo_id,ownerId:source.account_id,missionId:null,
   capturedAtMs:captured,chosenAtMs:chosen.atMs,chosenShot:chosen.payload,
   imageSha256:sha(source.image),tileSha256:sha(source.tile),shotSha256:soHash(source.shot),authoritySha256:soHash(source.authority),
   uploadRequestId:source.upload_request,uploadFingerprint:source.upload_fingerprint};
  return {source,binding};
 }
 async function boundSource(q,order){
  const proof=await work.readVerified(q,{order}),row=await taskRow(q,order,proof);
  if(!row.settlement_context.photoBinding)fail('photo_unbound');
  const checked=await sourceProof(q,order,proof,row);
  if(!sameSoValue(row.settlement_context.photoBinding,checked.binding))fail('photo_source_changed');
  return {...checked,proof};
 }
 const routes=Object.freeze({...work,
  async submit(sellerId,input){
   // NXWg owns its submission transaction. Bind the committed G16 source in a
   // following account-locked transaction, using the kernel's q ports. Until
   // this binding commits, verify/deliver fail closed with photo_unbound. A
   // lost response or a crash between stages is repaired by identical replay.
   const result=await work.submit(sellerId,input);
   return app.db.tx(async q=>{
    const bound=await work.bindOpenOrder(q,{sellerId,taskId:input.taskId});
    const order=await q.one('SELECT * FROM v2_service_order WHERE id=$1',[bound.orderId]);
    const proof=await work.readVerified(q,{order}),row=await taskRow(q,order,proof),{binding}=await sourceProof(q,order,proof,row);
    if(row.settlement_context.photoBinding){
     if(!sameSoValue(row.settlement_context.photoBinding,binding))fail('photo_source_changed');
    }else await q.query(`UPDATE v2_jobs4_task SET settlement_context=$3,revision=revision+1
     WHERE account_id=$1 AND task_id=$2`,[order.seller_id,proof.taskId,JSON.stringify({...row.settlement_context,photoBinding:binding})]);
    return result;
   });
  },
 });
 return Object.freeze({
  jobId:()=> 'chup_anh',work:routes,
  async quote(q,input){await work.readForQuote(q,input);return {price:basePrice(tables,'chup_anh')};},
  async verify(q,order){return (await boundSource(q,order)).proof;},
  async deliver(q,order){
   // G11 already holds its sorted account locks. Use G16's blocking advisory
   // lock before re-reading source and buyer capacity; never call albumPost.
   await q.query("SELECT pg_advisory_xact_lock(hashtext('v2so:' || $1::text))",[order.buyer_id]);
   const {source}=await boundSource(q,order),id=destinationId(order.id);
   if(await q.one('SELECT photo_id FROM v2_so_album WHERE photo_id=$1',[id]))fail('photo_destination_exists');
   const count=await q.one('SELECT count(*)::int AS n FROM v2_so_album WHERE account_id=$1',[order.buyer_id]);
   if(count.n>=policy().albumCapacity)fail('album_full');
   // G16 validated age/authority at upload. A legitimate G6 task may finish
   // well after 90 seconds: no captureAge recheck or substituted capture time.
   await q.query(`INSERT INTO v2_so_album(photo_id,account_id,captured_at_ms,shot,authority,image,tile,mission_id)
    VALUES($1,$2,$3,$4,$5,$6,$7,NULL)`,[id,order.buyer_id,source.captured_at_ms,source.shot,source.authority,source.image,source.tile]);
   await work.consume(q,{order});
  },
 });
}
