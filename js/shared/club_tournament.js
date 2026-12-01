export const CLUB_BRACKETS = [['rookie','Tân binh','Rookie'],['skilled','Thạo nghề','Skilled'],['expert','Cao thủ','Expert']];
export const CLUB_DISCIPLINES = [['chess','Cờ tướng','Xiangqi'],['shuttle','Đá cầu','Shuttlecock'],['relay','Tiếp sức','Relay']];
// Stable seeding: the database supplies registration order, then UUID as a tie-break.
export function tournamentFixtures(ids, format) {
 if(ids.length<2 || ids.length>16 || new Set(ids).size!==ids.length)throw Error('bad_entries');
 if(format==='knockout') {
  const size=2**Math.ceil(Math.log2(ids.length)),byes=size-ids.length,out=[];
  let cursor=0;
  for(let slot=0;slot<size/2;slot++)out.push({round:1,slot,a:ids[cursor++],b:slot<byes?null:ids[cursor++]});
  return out;
 }
 if(format!=='round_robin')throw Error('bad_format');
 const ring=[...ids];if(ring.length%2)ring.push(null);const out=[];
 for(let round=1;round<ring.length;round++) {
  for(let slot=0;slot<ring.length/2;slot++){const a=ring[slot],b=ring[ring.length-1-slot];if(a&&b)out.push({round,slot,a,b});}
  ring.splice(1,0,ring.pop());
 }
 return out;
}
export function tournamentStandings(entries,matches) {
 const rows=entries.map(e=>({...e,played:0,points:0,won:0})),byId=new Map(rows.map(r=>[r.id,r]));
 for(const m of matches.filter(m=>m.state==='completed'))for(const id of [m.a,m.b]) {
  const r=byId.get(id);if(r){r.played++;r.points+=m.winner===id?3:m.winner?0:1;if(m.winner===id)r.won++;}
 }
 return rows.sort((a,b)=>b.points-a.points||b.won-a.won||a.id.localeCompare(b.id));
}
