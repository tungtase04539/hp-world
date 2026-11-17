import {httpError} from '../../http/router.js';
import {isUuid} from '../../chat/util.js';
export function registerHistory(app){
  app.http.get('/v1/match4v4/history',async req=>{
    const token=/^Bearer (.{1,4096})$/.exec(req.headers.authorization||'')?.[1];
    const claims=token&&await app.get('auth').verifyAccess(token).catch(()=>null);
    if(!isUuid(claims?.sub))throw httpError(401,'unauthorized');
    const rows=(await app.db.query(`SELECT m.id,m.mode,m.ended_at AS "endedAt",p.team,(m.winner=p.team) AS won,m.score,p.reward,
      (SELECT count(*)::integer FROM match4v4_praise k WHERE k.match_id=m.id AND k.to_account=p.account_id) AS praised
      FROM match4v4_players p JOIN match4v4_matches m ON m.id=p.match_id
      WHERE p.account_id=$1 ORDER BY m.ended_at DESC,m.id DESC LIMIT 20`,[claims.sub])).rows;
    return {matches:rows};
  });
}
