// Knowing an instance UUID is not an invitation. The platform party records
// accepted invitations; the caller's GROUP join remains explicit consent.
export function createGroupPolicy() {
 return {
  async canJoin(q,id,others) {
   const peers=[...new Set(others)].filter(peer=>peer!==id);
   if(!peers.length)return true;
   const mine=await q.one('SELECT party_id FROM game.party_member WHERE account_id=$1',[id]);
   if(!mine)return false;
   const joined=(await q.query('SELECT account_id FROM game.party_member WHERE party_id=$1 AND account_id=ANY($2::uuid[])',[mine.party_id,peers])).rows;
   if(joined.length!==peers.length)return false;
   return !await q.one("SELECT 1 FROM social_blocks WHERE kind='block' AND ((account_id=$1 AND target_id=ANY($2::uuid[])) OR (target_id=$1 AND account_id=ANY($2::uuid[]))) LIMIT 1",[id,peers]);
  }
 };
}
