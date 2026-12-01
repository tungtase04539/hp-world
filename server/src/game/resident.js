import { normalize, mergeProgress, migrateLegacy } from '../../../js/coach/progress.js';
import { STEPS, BY_ID } from '../../../js/coach/catalog.js';
export function createResidentStore(db) {
  return {
    async read(account){
      const row=await db.one('SELECT * FROM resident_progress WHERE account_id=$1',[account]);
      if(row)return {progress:normalize(row.progress),analyticsConsent:row.analytics_consent};
      const legacy=await db.one('SELECT step,finished,skipped FROM onboarding WHERE account_id=$1',[account]);
      return {progress:migrateLegacy(legacy),analyticsConsent:false};
    },
    async write(account,body){
      if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['progress','analyticsConsent'].includes(k))||!body.progress||body.progress.version!==1||!body.progress.done||typeof body.progress.done!=='object'||Array.isArray(body.progress.done)||body.analyticsConsent!==undefined&&typeof body.analyticsConsent!=='boolean')throw new RangeError('bad_request');
      for(const [id,value] of Object.entries(body.progress.done))if(!BY_ID.has(id)||!['done','skipped','online-later','migrated','practiced'].includes(value))throw new RangeError('bad_request');
      return db.tx(async q=>{
        const accountRow=await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[account]);if(!accountRow)throw new RangeError('account_unavailable');
        const old=await q.one('SELECT * FROM resident_progress WHERE account_id=$1 FOR UPDATE',[account]);
        const progress=mergeProgress(body.progress,old?.progress),consent=body.analyticsConsent??old?.analytics_consent??false;
        const step=consent?STEPS.find(s=>s.connected&&(!progress.done[s.id]||progress.done[s.id]==='online-later'))?.id??null:null;
        await q.query(`INSERT INTO resident_progress(account_id,progress,analytics_consent,active_step,active_at) VALUES($1,$2,$3,$4,CASE WHEN $3 THEN now() ELSE NULL END)
          ON CONFLICT(account_id) DO UPDATE SET progress=$2,analytics_consent=$3,active_step=$4,active_at=CASE WHEN $3 THEN now() ELSE NULL END,updated_at=now()`,[account,JSON.stringify(progress),consent,step]);
        if(!consent)await q.query('DELETE FROM resident_observations WHERE account_id=$1',[account]);
        else for(const [id,status] of Object.entries(progress.done))if(!old?.progress?.done?.[id]&&['done','skipped'].includes(status))await q.query('INSERT INTO resident_observations(account_id,step_id,outcome) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[account,id,status]);
        return {progress,analyticsConsent:consent};
      });
    },
    async metrics(){return (await db.query(`SELECT active_step AS step,count(*)::int AS inactive_24h FROM resident_progress WHERE analytics_consent AND active_step IS NOT NULL AND active_at<now()-interval '24 hours' GROUP BY active_step ORDER BY active_step`)).rows;},
  };
}
