import {createDb} from '../../../server/src/db/db.js';
import {migrate} from '../../../server/src/db/migrate.js';
import {createTalents} from '../../../server/src/game/talent/core.js';
const [directory,mode,idArg,reqArg]=process.argv.slice(2),db=await createDb({driver:'pglite',pgliteDir:directory});
try{
 await migrate(db);const svc=createTalents({db});let id=idArg,reqId=reqArg;
 if(mode==='write'){id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;reqId=crypto.randomUUID();}
 const result=await svc.command(id,{apiVersion:1,reqId,expectedRevision:0,kind:'set_icon',visible:false});
 process.stdout.write(JSON.stringify({id,reqId,result}));
}finally{await db.close();}
