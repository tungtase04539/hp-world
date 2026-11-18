import fs from 'node:fs';
import {compileNamePolicy,parseName,parseGiven,givenName} from '../../../js/shared/person_name.js';
import {parseKhoa} from '../../../js/shared/school_year.js';
import {isMinor} from '../../../js/shared/safety.js';
import {checkBoardText} from '../../../js/shared/board_text.js';

// Data is loaded at registration/import time: an absent or invalid list fails closed.
const policy=compileNamePolicy(JSON.parse(fs.readFileSync(new URL('../../../content/nq/name_policy.json',import.meta.url),'utf8')));
const templates=JSON.parse(fs.readFileSync(new URL('../../../content/nq/board_templates.json',import.meta.url),'utf8'));
const moderate=s=>checkBoardText(s,{freeSay:true,schoolNames:templates.schoolNames});
// NQ pack parameters, not a second parser. Shared school_year owns every decision.
// NQIDQA1: the owner admits every cohort from 1920; a cohort is not an age declaration.
export const NQ_ID_RULES=Object.freeze({founded:1920,gradeSpan:3,firstGrade:10,yearStart:'09-05',gradFrom:'06-01',maxAgeYears:Infinity,
  legacySpan:Object.freeze({before:1956,min:2,max:4})});
export const NQ_ID_POLICY=Object.freeze({student:'given',alumni:'full',alumniOptOut:true,under18:'given'});
export function checkName(value){const result=parseName(value,{policy,moderate});return result.ok===true&&result.name===value;}
export function checkGiven(value){const result=parseGiven(value,{policy,moderate});return result.ok===true&&result.name===value;}
export function checkKhoaWire(khoa,kind,nowMs){return parseKhoa(khoa,nowMs,kind==='s'?'student':kind==='a'?'alumni':null,NQ_ID_RULES);}
export function reservedLike(body){return typeof body?.name==='string'&&parseName(body.name,{policy,moderate}).reservedLike===true;}
// FB-NQID round 2: an accepted name outside the allow-listed syllables, or close to a
// protected person or office, is stored but shown to nobody else until an admin allows it.
export function needsReview(body){
  if(typeof body?.name==='string')return parseName(body.name,{policy,moderate}).review===true;
  if(typeof body?.given==='string')return parseGiven(body.given,{policy,moderate}).review===true;
  return false;
}
export function normalizeId(body,{ageBand,nowMs}={}){
  if(!body||typeof body!=='object'||Array.isArray(body)||!['s','a'].includes(body.kind))return null;
  const {kind,khoa}=body,field=kind==='s'?'given':'name';
  const keys=Object.keys(body),allowed=['kind','khoa',field];
  if(!Object.hasOwn(body,'kind')||!Object.hasOwn(body,'khoa')||keys.some(k=>!allowed.includes(k)))return null;
  if(kind==='s'&&!Object.hasOwn(body,field))return null;
  const parsed=checkKhoaWire(khoa,kind,nowMs);if(!parsed.ok||parsed.khoa!==khoa)return null;
  if(!Object.hasOwn(body,field))return {kind,khoa};
  if(!(kind==='s'?checkGiven(body.given):checkName(body.name)))return null;
  if(kind==='s')return {kind,given:body.given,khoa};
  return isMinor(ageBand)?{kind,given:givenName(body.name),khoa}:{kind,name:body.name,khoa};
}
