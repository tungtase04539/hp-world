// Read-only observer of the disposable PostgreSQL fixture, independent of the driver.
export async function readTourProgress(db,account){
 const quests=(await db.query("SELECT quest_id,status,step_id FROM game.quest_progress WHERE account_id=$1 AND quest_id LIKE 'story.%' ORDER BY quest_id",[account])).rows;
 const stamps=(await db.query('SELECT stamp_id FROM game.tour_stamps WHERE account_id=$1 ORDER BY stamp_id',[account])).rows.map(r=>r.stamp_id);
 const ids=Array.from({length:18},(_,i)=>`story.${Math.floor(i/3)+1}.${i%3+1}`);
 const expected=['stamp.opera','stamp.breakfast','stamp.quanhoa','stamp.lechan','stamp.tambac','stamp.chosat','stamp.port'].sort();
 return {readOnly:true,source:'Disposable Compose PostgreSQL on loopback',account,observedAt:new Date().toISOString(),quests,stamps,complete:quests.length===18&&ids.every(id=>quests.some(q=>q.quest_id===id&&q.status==='claimed'))&&JSON.stringify(stamps)===JSON.stringify(expected)};
}
