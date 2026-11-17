import {copyText} from '../ui3/shuttle-ladder.js';

const reasons={
 bad_inputs:'invalidRun',bad_sim:'invalidRun',finish_too_fast:'invalidRun',bad_request:'invalidRun',idempotency_conflict:'invalidRun',
 run_closed:'runClosed',run_missing:'runClosed',run_expired:'runExpired',
 daily_limit:'dailyLimit',not_eligible:'notEligible',unauthorized:'signIn',account_changed:'signIn',
 locked:'locked',previous_level:'locked',need_stars:'locked',not_available:'locked',
 come_closer:'comeCloser',on_foot_only:'onFoot'
};
export function shuttleFailure(reply,lang=document.documentElement.lang==='en'?'en':'vi') {
 const code=reply?.error||reply?.code,status=reply?.status||0;
 if(Object.hasOwn(reasons,code))return {text:copyText(reasons[code],undefined,lang),retryable:false};
 const offline=code==='offline'||(['network','timeout'].includes(code)&&globalThis.navigator?.onLine===false);
 const key=offline?'offline':code==='rate_limited'||status===429?'rateLimited':status>=500?'serverBusy':['network','timeout'].includes(code)?'network':'refused';
 return {text:copyText(key,undefined,lang),retryable:key!=='refused'};
}
