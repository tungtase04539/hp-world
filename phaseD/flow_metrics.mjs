// Legacy HH:MM timestamps have no date/attempt identity: expose missing coverage.
export function flowMetrics(lines) {
  const jobs=new Map();let missingTime=0,missingIdentity=0,events=0;
  for(const line of lines) {
    const m=line.match(/^(DEPS_OK|(?:BOXQ|HOSTQ)_START|(?:BOXQ|HOSTQ)_DONE|ADV_START|ADV_DONE|NOIBO_MERGED) (\S+)/);if(!m)continue;
    events++;
    const utc=(line.match(/\butc=(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z)\b/)||[])[1];
    const run=(line.match(/\brun_id=(\S+)/)||[])[1],attempt=(line.match(/\battempt_id=(\S+)/)||[])[1];
    if(!utc||!Number.isFinite(Date.parse(utc))){missingTime++;continue;}
    if(!run||!attempt){missingIdentity++;continue;}
    const key=`${run}:${attempt}`,j=jobs.get(key)||{};jobs.set(key,j);
    const phase=/START$/.test(m[1])?(m[1]==='ADV_START'?'reviewStart':'start'):/DONE$/.test(m[1])?(m[1]==='ADV_DONE'?'reviewDone':'done'):m[1]==='DEPS_OK'?'ready':'merged';
    j[phase]=Date.parse(utc);if(phase==='done')j.rc=Number((line.match(/\brc=(\d+)/)||[])[1]);
  }
  const stages={wait:[],run:[],reviewWait:[],review:[],total:[]};let invalidOrder=0;
  for(const j of jobs.values())for(const [stage,a,b] of [['wait','ready','start'],['run','start','done'],['reviewWait','done','reviewStart'],['review','reviewStart','reviewDone'],['total','start','merged']]) {
    if(j[a]===undefined||j[b]===undefined)continue;
    if(j[b]<j[a]){invalidOrder++;continue;}
    if(stage==='reviewWait'&&j.rc>1)continue;
    stages[stage].push((j[b]-j[a])/60000);
  }
  return {events,missingTime,missingIdentity,invalidOrder,stages,units:'minutes',coverage:'UTC + explicit run_id/attempt_id only; legacy HH:MM excluded'};
}
