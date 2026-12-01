import {isUuid} from '../chat/util.js';

// Profile photos are renderer captures stored by the authenticated platform
// endpoint. Keep previews behind that endpoint's active-account/block checks.
export function clubPhotos(db){
 const ownsInGame=async(q,accountId,photoId)=>isUuid(photoId)&&!!await q.one(
  "SELECT 1 FROM game.player_photo p JOIN accounts a ON a.id=p.account_id WHERE p.id=$1 AND p.account_id=$2 AND a.status='active'",[photoId,accountId]);
 return {ownsInGame,async preview({viewerId,accountId,photoId}){
  if(!isUuid(viewerId)||!isUuid(accountId)||!await ownsInGame(db,accountId,photoId))return null;
  if(viewerId!==accountId&&await db.one("SELECT 1 FROM social_blocks WHERE kind='block' AND ((account_id=$1 AND target_id=$2) OR (account_id=$2 AND target_id=$1))",[viewerId,accountId]))return null;
  return '/v1/platform/photo/'+photoId;
 }};
}
