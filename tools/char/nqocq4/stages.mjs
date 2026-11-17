import fs from 'node:fs/promises';
import path from 'node:path';
import {BASE,R1,P2,json,save,need} from './common.mjs';
import {loadCalibration} from './gates.mjs';

// This job must stop before touching assets when mandatory BASE gates fail.
// An incomplete repair/audit engine never becomes an accepted candidate.
export async function requireRepairPrerequisites(out){
  return loadCalibration(out);
}

export async function runGuardedStage(command,out){
  need(['build','pack'].includes(command),'release 2b stage');
  await requireRepairPrerequisites(out);
  throw Error('NQOCQ4 '+command+' NOT RUN: no implemented and independently audited release 2b repair is available');
}

export async function auditRelease2b({out}){
  const failures=[];let calibrationSha256=null;
  const hashFile=await fs.readFile(path.join(out,'calibration.json.sha256'),'utf8').catch(()=>null);
  if(hashFile)calibrationSha256=hashFile.trim().split(/\s+/)[0];
  try{calibrationSha256=(await requireRepairPrerequisites(out)).sha256;}
  catch(e){failures.push(e.message);}
  const calibration=await json(path.join(out,'calibration.json')).catch(()=>null);
  if(calibration)for(const failure of calibration.failures??[])if(!failures.includes(failure))failures.push(failure);
  failures.push('NOT RUN: repaired final bytes and independent Q1/Q2/Q4/Q5/Q6, exhaustive winter edge identities, paired acceptance sheets, two fresh repairs, replacement manifest/archive');
  const candidateArtifacts=[];
  for(const name of ['nqocq4_assets.tar','NQOCQ4_MANIFEST.json','run1','run2'])if(await fs.stat(path.join(out,name)).catch(()=>null))candidateArtifacts.push(name);
  if(candidateArtifacts.length)failures.push('Unaccepted candidate artifacts present: '+candidateArtifacts.join(', '));
  const result={schema:'hp.nqocq4-audit/1',BASE,R1,P2,pass:false,candidateReady:false,calibrationSha256,
    logoGate:'REMOVED by NQOCQ4; R1 sleeve and approved P2 bar remain protected',failures,
    candidateArtifacts,candidateTar:null,meshyCredits:0,publicationAuthorized:false};
  await save(path.join(out,'audit.json'),result);return result;
}
