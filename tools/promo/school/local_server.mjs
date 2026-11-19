// A self-contained production-mode loopback fixture. Generated session material stays in memory.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {registerHooks} from 'node:module';
import {generateSecrets} from '../../../server/src/config.js';
import {withN1Gender} from '../../../js/shared/n1.js';
import {normalizeId, needsReview} from '../../../server/src/api/nq_id_rules.js';
import {identityRow, costumeFor, shotPositions} from './scene.mjs';

// Raise only this isolated fixture's replication cap; all actors still cross the real wire.
const simUrl=new URL('../../../server/src/game/sim.js',import.meta.url).href;
const captureLoader=registerHooks({load(url,context,next){
  const result=next(url,context);
  if(url!==simUrl)return result;
  const source=fs.readFileSync(fileURLToPath(url),'utf8'),before='const params = [0, 1, 2, 3, 4].map(levelParams);';
  if(!source.includes(before))throw Error('School fixture AOI hook changed');
  return {...result,source:source.replace(before,'const params = [0, 1, 2, 3, 4].map(level => ({...levelParams(level), cap: 140}));')};
}});
const {bootTestServer}=await import('../../../server/test/helpers/client.mjs');
const {guest,connectPlayer}=await import('../../../server/test/core_util.mjs');

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
export const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

export async function startSchoolServer(roster, {tempRoot = '/Users/macstudio/hp-world-work/tmp/PROMOD'} = {}) {
  fs.mkdirSync(tempRoot, {recursive: true});
  const dataDir = fs.mkdtempSync(path.join(tempRoot, 'school-'));
  process.env.SUPABASE_CONFIG_FILE = path.join(dataDir, 'no-identity-provider.json');
  process.env.HP_PLATFORM_VAPID_FILE = path.join(dataDir, 'unused-local-vapid.json');
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_ANON_KEY;
  const bots = [], evidence = {transport: 'real WebSocket + authenticated HTTP', mode: 'production', identities: [], looks: [], board: [], flowers: []};
  let server, timer;
  try {
    server = await bootTestServer({...generateSecrets(), NODE_ENV: 'production', INVITE_REQUIRED: 'false',
      PGLITE_DIR: 'memory', DATA_DIR: dataDir, NQ_ID_ENABLED: 'true', NQ_ID_REVIEW_HOLD: 'false',
      NQ_BOARD_ENABLED: 'true', NQ_LOOK_ENABLED: 'true', NQ_FLOWERS_ENABLED: 'true', NQ_CLASSPHOTO_ENABLED: 'true',
      PLAYTIME_ENFORCE: 'false', ALERT_DURABLE_SPOOL: 'false', HP_VOICE_ENABLED: 'false', QUEST3_ENABLED: 'false',
      ALLOWED_ORIGINS: 'http://127.0.0.1:*', RELOCATE_RADIUS_M: '0'});
    captureLoader.deregister();
    const sessions = server.app.get('sessions');
    sessions.world.nextNetId = 100;
    const request = async (auth, route, method = 'GET', body) => {
      const response = await fetch(server.game + route, {method, signal: AbortSignal.timeout(15000),
        headers: {authorization: 'Bearer ' + auth.accessToken, ...(body ? {'content-type': 'application/json'} : {})},
        ...(body ? {body: JSON.stringify(body)} : {})});
      const data = await response.json();
      if (!response.ok) throw new Error(`${method} ${route}: ${response.status} ${data.error ?? 'request failed'}`);
      return {status: response.status, data};
    };
    const makeAccount = async (row, i, p) => {
      const dress = costumeFor(row, i);
      const appearance = withN1Gender(new Uint8Array([i * 37 & 255, 16, i * 5 % 22, 1, 0, 100 + i % 48, 2, 0]), row.gender === 'f' ? 'female' : 'male');
      const auth = await guest(server, 'KhachPho', {ageBand: '18+', appearance: Buffer.from(appearance).toString('hex')});
      await server.app.db.query('UPDATE characters SET pos_x=$1,pos_z=$2,yaw=$3,rp_outfit=$4,n1_gender=$6,pos_y=$7 WHERE account_id=$5', [p.x, p.z, p.yaw, dress.outfit, auth.account.id, row.gender === 'f' ? 1 : 0, p.y ?? 2.04]);
      return {auth, dress, appearance};
    };
    const positions = shotPositions('f01_cong_mo', roster.length);
    for (const [i, row] of roster.entries()) {
      const id = identityRow(row);
      if (!normalizeId(id, {ageBand: '18+', nowMs: Date.now()}) || needsReview(id)) throw new Error('Roster name/cohort not displayable: entry ' + i);
      const {auth, dress, appearance} = await makeAccount(row, i, positions[i]);
      const client = await connectPlayer(server, 'BanPho', {auth});
      const session = sessions.byAccount.get(auth.account.id);
      const bot = {auth, c: client.c, netId: session.netId, row, dress, appearance, session};
      bots.push(bot);
      const posted = await request(auth, '/v1/nq/id', 'POST', id);
      if (posted.data.pending) throw new Error('Identity unexpectedly held: entry ' + i);
      evidence.identities.push({netId: bot.netId, ...posted.data.self, status: posted.status});
      const look = await request(auth, '/v1/nq/look', 'POST', {look: dress.look});
      evidence.looks.push({netId: bot.netId, ...dress, status: look.status});
      if (i % 16 === 15) console.log('SCHOOL_BOTS', i + 1);
    }
    const place = (session, p) => {
      const entity = session.entity;
      sessions.world.remove(entity);
      entity.setPose(p.x, p.z, p.y, p.yaw, p.spd || 0, p.state & 7, (p.state >> 3) & 31);
      sessions.world.add(entity);
    };
    const stage = (shotId, t = 0) => {
      const poses = shotPositions(shotId, bots.length, t);
      bots.forEach((bot, i) => place(bot.session, poses[i]));
      return poses.map((p, i) => ({...p, netId: bots[i].netId}));
    };
    stage('f01_cong_mo');
    for (let i = 0; i < 6; i++) {
      const r = await request(bots[i].auth, '/v1/nq/board', 'POST', {surface: 'board', clientId: 'promo-school-' + i,
        kind: 'tpl', tpl: {o: ['gratitude', 'thanks', 'respect'][i % 3], t: ['homeroom', 'subject', 'retired', 'generations', 'library', 'school'][i], w: ['health', 'joy', 'warmth', 'teaching', 'classroom', 'season'][i]}, sig: i % 2 ? 'alumni' : 'student'});
      evidence.board.push({status: r.status, id: r.data.entry.id, tpl: r.data.entry.tpl});
    }
    for (let i = 0; i < 12; i++) {
      const r = await request(bots[i].auth, '/v1/nq/flowers', 'POST', {teacherId: 'nq_t01', khoa: bots[i].row.khoa});
      evidence.flowers.push({status: r.status, total: r.data.total, counted: r.data.counted});
    }
    timer = setInterval(() => {for (const b of bots) {b.c.ping(Date.now() >>> 0); b.c.q.length = 0; b.c.all.length = 0;}}, 5000);
    timer.unref();
    const viewer = async (p, gender = 'm') => {
      const {auth} = await makeAccount({gender}, 80, p ?? {x: -236, z: 281, yaw: 0});
      return auth;
    };
    const close = async () => {
      clearInterval(timer);
      await Promise.allSettled(bots.map(b => b.c.close()));
      await server.app.stop();
      fs.rmSync(dataDir, {recursive: true, force: true});
    };
    const classPhoto = async () => {
      for (let i=0;i<12;i++) place(bots[i].session,{x:-210.5-(i%6)*.5,z:259+Math.floor(i/6),y:2.04,yaw:0});
      const opened=await request(bots[0].auth,'/v1/nq/classphoto','POST',{op:'start',pose:'clap'}),id=opened.data.session.id;
      for(let i=1;i<12;i++)await request(bots[i].auth,'/v1/nq/classphoto','POST',{op:'join',id,pose:'clap'});
      const shot=await request(bots[0].auth,'/v1/nq/classphoto','POST',{op:'shoot',id});
      evidence.classPhoto={accepted:shot.status,participants:shot.data.session.participants,delayMs:shot.data.session.shootAt-shot.data.now};
      stage('f06_anh_lop');return evidence.classPhoto;
    };
    return {server, bots, evidence, request, viewer, stage, classPhoto, selfId:auth=>sessions.byAccount.get(auth.account.id)?.netId, placeViewer(auth, p) {
      const session = sessions.byAccount.get(auth.account.id);
      if (session) place(session, {y: 2.04, yaw: 0, spd: 0, state: 0, ...p});
    }, close};
  } catch (error) {
    clearInterval(timer);
    await Promise.allSettled(bots.map(b => b.c.close()));
    await server?.app.stop();
    fs.rmSync(dataDir, {recursive: true, force: true});
    throw error;
  }
}
