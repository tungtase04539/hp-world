import fs from 'node:fs';
import {pathToFileURL} from 'node:url';

// A scene fixture, a resumed save and an entry smoke are useful evidence, but
// cannot certify a continuous public journey or its duration.
export function assessTourAcceptance({runs=[],checks={}}={}) {
 const blockers=[];
 for(const online of [false,true])for(const mobile of [false,true]){
  const label=`${online?'ONLINE':'SOLO'} ${mobile?'phone':'PC'}`;
  const candidates=runs.filter(r=>r.online===online&&r.mobile===mobile);
  const accepted=candidates.some(r=>{
   const ids=r.chapters?.map(c=>c.id)??[];
   const expected=Array.from({length:18},(_,i)=>`story.${Math.floor(i/3)+1}.${i%3+1}`);
   return r.fixture===false&&r.fast===false&&r.resumed===false&&r.publicEntry===true&&
    r.complete===true&&!r.failure&&Array.isArray(r.errors)&&r.errors.length===0&&
    (!mobile||r.input==='touch')&&Number.isFinite(r.seconds)&&r.seconds>=0&&r.seconds<=33*60&&
    ids.length===18&&ids.every((id,i)=>id===expected[i])&&
    r.chapters.every((c,i)=>Number.isFinite(c.seconds)&&c.seconds>=0&&c.seconds<=r.seconds&&(!i||c.seconds>=r.chapters[i-1].seconds));
  });
  if(!accepted)blockers.push(`${label}: missing continuous public 18-scene evidence (at most 33 minutes${mobile?', touch input':''})`);
 }
 for(const name of ['pagesWave7','net','diagLite','diagFull','failureBranches'])if(checks[name]!==true)blockers.push(`${name}: not passed`);
 return {accepted:blockers.length===0,blockers};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const result=assessTourAcceptance(JSON.parse(fs.readFileSync(process.argv[2],'utf8')));
 process.stdout.write(JSON.stringify(result,null,2)+'\n');
 process.exitCode=result.accepted?0:1;
}
