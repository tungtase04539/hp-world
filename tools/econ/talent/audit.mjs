// Accept recorded authoritative service evidence; never synthesize a successful ACK.
export function auditLedger({opening=0,closing,entries}) {
  const ids=new Set(), totals={};let wallet=opening;
  for(const e of entries) {
    if(!e.sourceId || ids.has(e.sourceId) || !Number.isSafeInteger(e.amount) || e.amount<0 ||
      !['source','sink'].includes(e.kind))throw Error('invalid_ledger');
    ids.add(e.sourceId);wallet+=e.kind==='source'?e.amount:-e.amount;
    totals[e.source]=(totals[e.source]??0)+(e.kind==='source'?e.amount:-e.amount);
    if(wallet<0)throw Error('negative_wallet');
  }
  if(wallet!==closing)throw Error('wallet_mismatch');
  return {wallet,totals};
}
export function auditTime({budgetMinutes,schedule}) {
  let end=0;
  for(const s of schedule) {
    if(!Number.isFinite(s.from)||!Number.isFinite(s.to)||s.from<end||s.to<s.from)throw Error('overlap');
    end=s.to;
  }
  if(end>budgetMinutes)throw Error('time_budget');
  return {usedMinutes:end};
}
export function auditAccountCaps(entries) {
  const sums=new Map();
  for(const e of entries) {
    const source=({life2_sell:'fish',quan_npc:'quan',quan_sale:'quan'})[e.source]??e.source;
    if(!['fish','quan'].includes(source)||e.kind!=='source')continue;
    if(!e.accountId||!e.vnDay||!Number.isSafeInteger(e.amount)||e.amount<0)throw Error('invalid_cap_evidence');
    const key=JSON.stringify([e.accountId,e.vnDay,source]);
    const sum=(sums.get(key)??0)+e.amount;sums.set(key,sum);
    if(sum>(source==='fish'?12000:18000))throw Error('account_cap');
  }
  return true;
}
export const integrationCases=Object.freeze([
  'contract','crosspackage','race','restart','rls','erasure','online_four_roles_rank',
  'solo','missing_adapter','receipt_before_revision','req_reused','vn_midnight',
  'xp_overlap_719','workslot_overlap','quan_two_stalls','recipe_consumption',
  'baseline_60s','respec_immediate','rank_floor_after_respec','lite_full_zero_js'
]);
export async function runIntegration(adapter) {
  if(!adapter || typeof adapter.runCase!=='function')return {
    ok:false,code:'service_unavailable',gates:integrationCases.map(id=>({id,status:'blocked',reason:'Merged trusted-service adapter absent'}))};
  const gates=[];
  for(const id of integrationCases) {
    try {
      const result=await adapter.runCase(id);
      const valid=result?.ok===true && result?.testOnly===false &&
        typeof result.evidence==='string' && result.evidence.length>0;
      gates.push({id,status:valid?'pass':'fail',evidence:result?.evidence??null,
        reason:valid?null:'Authoritative integration evidence required'});
    }catch(error){gates.push({id,status:'fail',reason:String(error.message)});}
  }
  return {ok:gates.every(g=>g.status==='pass'),gates};
}
