// Generates XML only. Installation and receipts are explicit host checklist steps.
import fs from 'node:fs';
import path from 'node:path';
import { operationLocked, loadConfig, cliArgs, isMain, main } from './lib.mjs';
export const TASKS=[
 {name:'PhoCang OPS1 - Backup',file:'backup.xml',script:'backup.mjs',action:'run',trigger:'daily'},
 {name:'PhoCang OPS1 - Restore drill',file:'restore-drill.xml',script:'restore-drill.mjs',action:'run',trigger:'weekly'},
 {name:'PhoCang OPS1 - Watchdog',file:'watchdog.xml',script:'watchdog.mjs',action:'watch',trigger:'logon'},
 {name:'PhoCang OPS1 - Heartbeat',file:'heartbeat.xml',script:'watchdog.mjs',action:'check-heartbeat',trigger:'interval'},
];
const xml=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;');
const win=p=>p.replaceAll('/','\\');
export function taskXml(c,configFile,task){
 if(!/^[A-Za-z]:[\\/]Users[\\/]Admin[\\/]\.hp-prod[\\/]ops[\\/][a-f0-9]{40}$/.test(c.opsExport)||!path.win32.isAbsolute(c.nodePath)||!path.win32.isAbsolute(configFile)||!/^node\.exe$/i.test(path.win32.basename(c.nodePath)))throw new Error('Scheduler requires absolute Windows node.exe and immutable ops/<40-hex> export');
 if(/[\r\n\0"]/.test(c.nodePath+c.opsExport+configFile))throw new Error('Unsafe scheduler path');
 const script=win(c.opsExport) + '\\server\\ops\\prod\\'+task.script;
 const action=`--max-old-space-size=512 "${script}" ${task.action} --config "${win(configFile)}"`;
 const triggers={
 daily:'<CalendarTrigger><StartBoundary>2026-11-05T02:15:00+07:00</StartBoundary><Enabled>true</Enabled><ScheduleByDay><DaysInterval>1</DaysInterval></ScheduleByDay></CalendarTrigger>',
 weekly:'<CalendarTrigger><StartBoundary>2026-11-08T03:30:00+07:00</StartBoundary><Enabled>true</Enabled><ScheduleByWeek><WeeksInterval>1</WeeksInterval><DaysOfWeek><Sunday/></DaysOfWeek></ScheduleByWeek></CalendarTrigger>',
 logon:'<LogonTrigger><Enabled>true</Enabled><Delay>PT1M</Delay></LogonTrigger>',
 interval:'<TimeTrigger><Repetition><Interval>PT10M</Interval><StopAtDurationEnd>false</StopAtDurationEnd></Repetition><StartBoundary>2026-11-04T00:00:00+07:00</StartBoundary><Enabled>true</Enabled></TimeTrigger>',
 };
 return `<?xml version="1.0" encoding="UTF-8"?>\n<Task version="1.4" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">\n<RegistrationInfo><Description>${xml(task.name)}; observe/backup/drill only; never starts the game.</Description><URI>\\${xml(task.name)}</URI></RegistrationInfo>\n<Triggers>${triggers[task.trigger]}</Triggers>\n<Principals><Principal id="Operator"><LogonType>InteractiveToken</LogonType><RunLevel>LeastPrivilege</RunLevel></Principal></Principals>\n<Settings><MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy><DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries><StopIfGoingOnBatteries>false</StopIfGoingOnBatteries><StartWhenAvailable>true</StartWhenAvailable><RunOnlyIfNetworkAvailable>false</RunOnlyIfNetworkAvailable><AllowStartOnDemand>true</AllowStartOnDemand><Enabled>true</Enabled><Hidden>false</Hidden><ExecutionTimeLimit>${task.trigger==='logon'?'PT0S':'PT2H'}</ExecutionTimeLimit><Priority>7</Priority><RestartOnFailure><Interval>PT1M</Interval><Count>3</Count></RestartOnFailure></Settings>\n<Actions Context="Operator"><Exec><Command>${xml(win(c.nodePath))}</Command><Arguments>${xml(action)}</Arguments><WorkingDirectory>${xml(win(c.opsExport)+'\\server')}</WorkingDirectory></Exec></Actions>\n</Task>\n`;
}
export function generateSchedule(c,configFile,out){
 if(!path.isAbsolute(out)&&!path.win32.isAbsolute(out))throw new Error('Absolute XML output directory required');
 const contents=TASKS.map(t=>({t,xml:taskXml(c,configFile,t)}));fs.mkdirSync(out,{recursive:true,mode:0o700});
 for(const {t,xml}of contents){fs.writeFileSync(path.join(out,t.file),xml,{mode:0o600});console.log(JSON.stringify({task:t.name,file:path.join(out,t.file),command:c.nodePath,script:win(c.opsExport)+'\\server\\ops\\prod\\'+t.script,action:t.action}));}return TASKS.map(t=>t.name);
}
if(isMain(import.meta.url))main(async()=>{const o=cliArgs();if(o.action!=='xml'||!o.out)throw new Error('Use xml --config FILE --out DIR');const c=loadConfig(o.config,{fixture:!!o.fixture});if(operationLocked(c)){console.log(JSON.stringify({state:'skipped_operation_lock'}));return;}generateSchedule(c,o['task-config']||o.config,o.out);});
