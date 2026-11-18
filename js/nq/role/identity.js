import {NQ_EVENT, STORAGE_KEYS} from '../contract.js';
import policyJson from '../../../content/nq/name_policy.json' with {type:'json'};
import boardJson from '../../../content/nq/board_templates.json' with {type:'json'};
import {compileNamePolicy, parseName} from '../../shared/person_name.js';
import {parseKhoa as parseSchoolKhoa} from '../../shared/school_year.js';
import {checkBoardText} from '../../shared/board_text.js';

// NQIDQA1: match the server's founding-year bound, without inferring the player's age.
export const NQ_RULES = Object.freeze({founded:1920,gradeSpan:3,firstGrade:10,yearStart:'09-05',gradFrom:'06-01',maxAgeYears:Infinity,
  legacySpan:Object.freeze({before:1956,min:2,max:4})});
export const NAME_POLICY = compileNamePolicy(policyJson);
const defaultModerate = s => checkBoardText(s,{freeSay:true,schoolNames:boardJson.schoolNames});

export const NQ18_EVENT_TYPES = Object.freeze({role_set:'role_set', role_task:'role_task'});
const roles = new Set(['student', 'alumni', 'guest']);
const fail = code => ({ok:false, code});

export function parseKhoa(input, nowMs, role, rules=NQ_RULES) {
  return parseSchoolKhoa(input,nowMs,role,rules);
}

// NQ00's emitter has a closed type list. These two extension types use its bus.
export function dispatchRoleEvent(detail, target = globalThis.window) {
  const EventClass = target?.CustomEvent ?? globalThis.CustomEvent;
  if (typeof target?.dispatchEvent === 'function' && typeof EventClass === 'function') {
    target.dispatchEvent(new EventClass(NQ_EVENT, {detail}));
  }
}

function defaultStorage() {
  try { return globalThis.localStorage; } catch { return null; }
}

export function createIdentity({storage, now = Date.now, emit = dispatchRoleEvent, rules=NQ_RULES, storageKey=STORAGE_KEYS.role,
  moderate=defaultModerate, policy=NAME_POLICY, onClear=()=>{}} = {}) {
  let store = storage === undefined ? defaultStorage() : storage;
  let memory = null;
  let cachedRaw, cachedRecord=null;
  const copy = value => value ? {...value} : null;
  function decode(raw) {
    try {
      const record = JSON.parse(raw);
      if (!record || Array.isArray(record) || !roles.has(record.role) || !Number.isFinite(record.at)) return null;
      const keys = Object.keys(record);
      if (keys.some(key => !['role','name','khoa','share','at'].includes(key))) return null;
      if(record.role==='guest')return keys.some(key=>['name','khoa','share'].includes(key))?null:{role:'guest',at:record.at};
      if(Object.hasOwn(record,'share')&&(record.role!=='alumni'||typeof record.share!=='boolean'))return null;
      const name=parseName(record.name,{policy,moderate});
      if(!name.ok||name.name!==record.name)return null;
      const parsed = parseKhoa(record.khoa, record.at, record.role,rules);
      if (!parsed.ok || record.khoa !== parsed.khoa) return null;
      return {role:record.role,name:name.name,khoa:parsed.khoa,...(record.role==='alumni'?{share:record.share??true}:{}),at:record.at};
    } catch { return null; }
  }
  function get() {
    if (store) {
      try {
        const raw=store.getItem(storageKey);
        if(raw!==cachedRaw){cachedRaw=raw;cachedRecord=decode(raw);}
        memory=cachedRecord;
      }
      catch { store = null; }
    }
    if(memory?.role==='student'&&!parseKhoa(memory.khoa,now(),'student',rules).ok)return null;
    return copy(memory);
  }
  function save(value) {
    memory = value;
    cachedRaw=value?JSON.stringify(value):null;cachedRecord=value;
    if (!store) return;
    try {
      if (value) store.setItem(storageKey, cachedRaw);
      else store.removeItem(storageKey);
    } catch { store = null; }
  }
  function set(value) {
    if (!value || !roles.has(value.role)) return fail('role');
    const named=value.role==='guest'?null:parseName(value.name,{policy,moderate});
    if(named&&!named.ok)return named;
    const at = now();
    const parsed = parseKhoa(value.khoa, at, value.role,rules);
    if (!parsed.ok) return parsed;
    if (!Number.isFinite(at) || !Number.isFinite(new Date(at).getTime())) return fail('invalid_time');
    if(value.role==='alumni'&&value.share!==undefined&&typeof value.share!=='boolean')return fail('share');
    const name=named?.name, share=value.role==='alumni'?(value.share??true):undefined;
    const previous = get();
    if (previous?.role === value.role && previous.name===name && previous.khoa === parsed.khoa && previous.share===share) return {ok:true};
    save({role:value.role, ...(named ? {name,khoa:parsed.khoa} : {}),...(value.role==='alumni'?{share}:{}),at});
    emit({type:NQ18_EVENT_TYPES.role_set, role:value.role});
    return {ok:true};
  }
  function clear() {
    const previous = get();
    save(null);
    onClear();
    if (previous) emit({type:NQ18_EVENT_TYPES.role_set, role:null});
  }
  function draft() {
    get();
    if(!memory?.name)return null;
    return {name:memory.name,khoa:memory.khoa};
  }
  return {get, set, clear, draft};
}
