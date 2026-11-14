await import('../net/register.mjs');
const {default: test, after} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const fs = await import('node:fs');
const os = await import('node:os');
const path = await import('node:path');
const {fileURLToPath} = await import('node:url');
const {spawnSync} = await import('node:child_process');
const {createHash} = await import('node:crypto');
const {planBuild, checkContent, releaseText} = await import('../../tools/build_pages.mjs');

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TABLE_PATH = 'content/act3d/effect_words.json';
const SHIPPED = ['js/act3d/textures.js', 'js/act3d/chess-fx.js', TABLE_PATH, 'tools/pages_manifest.json'];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rg4c-'));
after(() => fs.rmSync(tmp, {recursive:true, force:true}));
function git(repo, ...args) {
  const r = spawnSync('git', ['-C',repo,...args], {encoding:'utf8', timeout:30000});
  assert.ifError(r.error); assert.equal(r.status,0,r.stdout+r.stderr);
  return r.stdout.trim();
}
let cached;
function snapshot() {
  if (cached) return cached;
  const repo = path.join(tmp,'repo');
  git(ROOT,'clone','--shared','--quiet',ROOT,repo);
  for (const p of SHIPPED) if (fs.existsSync(path.join(ROOT,p))) {
    fs.mkdirSync(path.dirname(path.join(repo,p)),{recursive:true});
    fs.copyFileSync(path.join(ROOT,p),path.join(repo,p));
    git(repo,'add','--',p);
  }
  if (git(repo,'diff','--cached','--name-only')) {
    git(repo,'-c','user.name=RG4c fixture','-c','user.email=fixture@example.invalid',
      'commit','--no-gpg-sign','-qm','RG4c working-source snapshot');
  }
  cached = {repo, plan:planBuild({repo, commit:'HEAD', date:new Date('2026-11-13T00:00:00Z')})};
  return cached;
}
function checked(p) {
  const {repo,plan} = snapshot(), s = fs.readFileSync(path.join(repo,p),'utf8');
  return {s, errors:checkContent(p,releaseText(p,s).check,plan.rules,s).errors};
}

test('RG4c textures.js has no source-context errors at the effect-word sites', () => {
  const p = 'js/act3d/textures.js', {s,errors:errs} = checked(p);
  assert.deepEqual(errs.filter(e => /^js\/act3d\/textures\.js:/.test(e) && /source-context/.test(e) && /binding word/.test(e)), [],
    'RG4c refused: ' + JSON.stringify(errs.slice(0,8)));
  const lines = s.split('\n');
  const ranges = [/^export function drawEffectWord\(/,/^export function wordTexture\(/].map(pattern => {
    const start = lines.findIndex(line => pattern.test(line));
    assert.ok(start>=0,String(pattern));
    const end = lines.findIndex((line,i) => i>start && /^}/.test(line));
    assert.ok(end>start,String(pattern));
    return [start+1,end+1];
  });
  assert.deepEqual(errs.filter(e => {
    const m = /^js\/act3d\/textures\.js:(\d+):.*source-context/.exec(e);
    return m && ranges.some(([start,end]) => +m[1]>=start && +m[1]<=end);
  }), [], 'RG4c effect-word sites refused');
});

const BASE_OPLOG_SHA = '2569f71855c09d81f20aafa3eeb6d3048f8634c7a9d25982030742297fdf4d4c';
// BEGIN RG4c paint harness: identical in the BASE runner and regression test.
const WORD_CASES = [
  ['check', 'Chiếu!', 'Check!'], ['loseSlip', 'Thua', 'Lost'],
  ['drawn', 'Hoà', 'Draw'], ['win', 'Thắng!', 'You win!'],
  [['mate', 'xiangqi'], 'Chiếu bí!', 'Checkmate!'],
  [['mate', 'chess'], 'Chiếu hết!', 'Checkmate!'],
];
function recordWordPaint({drawEffectWord, wordTexture}, textFor) {
  const calls = [], cases = [], canvases = new Map();
  const previous = document.createElement;
  const multiply = (m, n) => [
    m[0]*n[0]+m[2]*n[1], m[1]*n[0]+m[3]*n[1],
    m[0]*n[2]+m[2]*n[3], m[1]*n[2]+m[3]*n[3],
    m[0]*n[4]+m[2]*n[5]+m[4], m[1]*n[4]+m[3]*n[5]+m[5],
  ];
  const canvasRef = cv => ({canvas: canvases.get(cv), width: cv.width, height: cv.height});
  document.createElement = tag => {
    assert.equal(tag, 'canvas');
    const cv = {width: 0, height: 0}, id = canvases.size;
    canvases.set(cv, id);
    let state = {fillStyle:'#000000', strokeStyle:'#000000', font:'10px sans-serif',
      lineWidth:1, textAlign:'start', textBaseline:'alphabetic', transform:[1,0,0,1,0,0]};
    const stack = [];
    const ctx = new Proxy({}, {
      set(_target, key, value) { state[key] = value; return true; },
      get(_target, key) {
        if (key === 'canvas') return cv;
        if (key in state && key !== 'transform') return state[key];
        return (...args) => {
          calls.push({canvas:id, op:key, args:args.map(a => canvases.has(a) ? canvasRef(a) : a),
            state:structuredClone(state)});
          if (key === 'measureText') return {width:41*[...args[0]].length};
          if (key === 'save') stack.push(structuredClone(state));
          if (key === 'restore') { assert.ok(stack.length); state = stack.pop(); }
          if (key === 'translate') state.transform = multiply(state.transform, [1,0,0,1,...args]);
          if (key === 'transform') state.transform = multiply(state.transform, args);
        };
      },
    });
    cv.getContext = kind => { assert.equal(kind, '2d'); return ctx; };
    return cv;
  };
  const seen = new Map();
  try {
    for (const [key, vi, en] of WORD_CASES) for (const [lang, plain] of [['vi',vi],['en',en]]) {
      for (const style of ['check','win','lose','draw']) for (const scale of [1,.5]) {
        const start = calls.length, cv = drawEffectWord(textFor(key,lang,plain),style,scale);
        cases.push({api:'drawEffectWord', key, lang, style, scale, start, end:calls.length, ...canvasRef(cv)});
      }
      for (const style of ['check','win','lose','draw','banner']) for (const tier of [2,1]) {
        const start = calls.length, texture = wordTexture(textFor(key,lang,plain),style,tier);
        const cacheKey = 'word:'+plain+':'+style+':'+(tier>=2?1:.5);
        if (seen.has(cacheKey)) assert.equal(texture, seen.get(cacheKey));
        else seen.set(cacheKey, texture);
        cases.push({api:'wordTexture', key, lang, style, tier, start, end:calls.length, ...canvasRef(texture.image)});
      }
    }
    return {cases, calls};
  } finally { document.createElement = previous; }
}
// END RG4c paint harness.

test('RG4c chess-fx.js has no source-context errors', () => {
  assert.deepEqual(checked('js/act3d/chess-fx.js').errors.filter(e => /source-context/.test(e)), []);
  const {repo,plan} = snapshot();
  assert.ok(fs.existsSync(path.join(repo,TABLE_PATH)),'RG4c content table must exist');
  const s = fs.readFileSync(path.join(repo,TABLE_PATH),'utf8');
  assert.ok(plan.plan.some(e => e.path===TABLE_PATH),'effect-word content table must ship');
  assert.deepEqual(plan.errors.filter(e => e.includes(TABLE_PATH)),[]);
  assert.deepEqual(checkContent(TABLE_PATH,releaseText(TABLE_PATH,s).check,plan.rules,s).errors,[]);
});

async function wordTable() {
  assert.ok(fs.existsSync(path.join(ROOT,TABLE_PATH)),'RG4c registered content table is missing');
  const {default: json} = await import('../../content/act3d/effect_words.json', {with:{type:'json'}});
  const {contentTable,contentText,uiPlain} = await import('../../js/shared/ui_text.js');
  return {json,table:contentTable(json,TABLE_PATH),contentText,uiPlain};
}

// This is the first test to import textures: its module cache must start empty.
test('RG4c paint operations equal the frozen BASE log for every word, style and scale', async () => {
  const {table,contentText} = await wordTable();
  const textures = await import('../../js/act3d/textures.js');
  const log = recordWordPaint(textures,(key,lang) => contentText(table,key,lang));
  assert.equal(log.cases.length,216);
  assert.equal(createHash('sha256').update(JSON.stringify(log)+'\n').digest('hex'),BASE_OPLOG_SHA);
});

test('RG4c effect textures reject plain strings, including populated cache keys', async () => {
  const {drawEffectWord,wordTexture} = await import('../../js/act3d/textures.js');
  assert.throws(() => drawEffectWord('Hoà','draw'),TypeError);
  assert.throws(() => wordTexture('Thua','lose',2),TypeError);
});

async function fxSetup(tier=0,lang='vi') {
  const THREE = await import('../../lib/three.module.js');
  const {createBoard3D} = await import('../../js/act3d/board3d.js');
  const {createXqPieces} = await import('../../js/act3d/xq-pieces.js');
  const {createChessFX} = await import('../../js/act3d/chess-fx.js');
  const {XQ_GRID} = await import('../../js/act3d/xq-game.js');
  const {initialBoard,side} = await import('../../js/shared/xiangqi.js');
  const oldFonts=document.fonts, oldGet=document.getElementById;
  document.fonts={load:async()=>[],addEventListener(){}};document.getElementById=()=>null;
  const board=createBoard3D({tier,table:{x:0,z:0,topY:.76},now:()=>0});
  const pieceSet=await createXqPieces({tier}), camera=new THREE.PerspectiveCamera(40,1,.3,100), words=[];
  board.bind({grid:XQ_GRID,pieceSet});
  board.setPieces(initialBoard().flatMap((p,cell)=>p?[{id:'p'+cell,kind:p.toLowerCase(),side:side(p),cell}]:[]));
  board.step(0);
  const fx=createChessFX({board,camera,tier,lang,sound:{play(){}},hud:{effectWord:(...a)=>words.push(a)},reducedMotion:()=>false,now:()=>0});
  return {board,pieceSet,fx,words,done(){fx.dispose();pieceSet.dispose();board.dispose();document.fonts=oldFonts;document.getElementById=oldGet;}};
}

test('RG4c tier 0 keeps DOM words as the original VI/EN strings', async () => {
  await wordTable();
  for (const lang of ['vi','en','fallback']) {
    const f=await fxSetup(0,lang);
    try {
      for (const [kind,expected,style,at] of [
        ['check',lang==='en'?'Check!':'Chiếu!','check',400],
        ['lose',lang==='en'?'Lost':'Thua','lose',300],
        ['draw',lang==='en'?'Draw':'Hoà','draw',400],
        ['win',lang==='en'?'Checkmate!':'Chiếu bí!','check',400],
      ]) {
        f.fx.run(kind,{check:{kingCell:4,path:[]},kingCell:{near:85,far:4},matingWord:{[lang]:'gate'}});
        f.fx.freeze(at);
        assert.deepEqual(f.words.at(-1),[expected,style,true]);
        f.fx.stop();assert.deepEqual(f.words.at(-1),['','',false]);
      }
      for (const matingWord of [undefined,null,{vi:'',en:''}]) {
        f.words.length=0;f.fx.run('win',{kingCell:{near:85,far:4},matingWord});f.fx.freeze(400);
        assert.ok(f.words.every(row => row[2]===false),'absent or empty matingWord hides the word');
      }
      f.fx.freeze(900);
      assert.deepEqual(f.words.at(-1),[lang==='en'?'You win!':'Thắng!','win',true]);
    } finally {f.done();}
  }
});

test('RG4c tier 3 paints check, win, lose and draw without throwing', async () => {
  await wordTable();
  for (const lang of ['vi','en']) {
    const f=await fxSetup(3,lang);
    try {
      for (const kind of ['check','win','lose','draw']) {
        assert.doesNotThrow(() => {
          f.fx.run(kind,{check:{kingCell:4,path:[]},kingCell:{near:85,far:4},matingWord:{vi:'Chiếu bí!',en:'Checkmate!'}});
          f.fx.freeze(400);f.fx.freeze(1200);
        });
      }
    } finally {f.done();}
  }
});

test('RG4c content words are NFC and byte-equal to COPY and all mate producers', async () => {
  const {json} = await wordTable(), {COPY} = await import('../../js/act3d/board-copy.js');
  assert.deepEqual(Object.keys(json),['check','loseSlip','drawn','win','mate']);
  for (const key of ['check','loseSlip','drawn','win']) {
    assert.deepEqual(json[key],{vi:COPY[key][0],en:COPY[key][1]});
  }
  const read=p=>fs.readFileSync(path.join(ROOT,'js/act3d',p),'utf8');
  const chess=/matingWord:reason==='checkmate'\?\{vi:'([^']+)',en:'([^']+)'\}/.exec(read('chess-game.js'));
  const xq=/matingWord:g.reason==='checkmate'\?\{vi:'([^']+)',en:'([^']+)'\}/.exec(read('xq-game.js'));
  const seat=/value\.matingWord=\{vi:game\.id==='xiangqi'\?'([^']+)':'([^']+)',en:'([^']+)'\}/.exec(read('seat.js'));
  assert.ok(chess);assert.ok(xq);assert.ok(seat);
  assert.deepEqual(json.mate.chess,{vi:chess[1],en:chess[2]});
  assert.deepEqual(json.mate.xiangqi,{vi:xq[1],en:xq[2]});
  assert.deepEqual(json.mate,{xiangqi:{vi:seat[1],en:seat[3]},chess:{vi:seat[2],en:seat[3]}});
  function nfc(value) {
    if (typeof value==='string') assert.equal(value,value.normalize('NFC'));
    else for (const child of Object.values(value)) nfc(child);
  }
  nfc(json);
});

test('RG4c brand CLI rejects a runtime watch token in the registered effect words', async () => {
  const {json} = await wordTable(), {BRAND_WATCH} = await import('../../js/brands.js');
  const token=BRAND_WATCH.find(value => /^[A-Z]{4,}$/.test(value));assert.ok(token);
  const root=path.join(tmp,'brand-root');
  fs.mkdirSync(path.join(root,'js/act3d'),{recursive:true});
  fs.mkdirSync(path.join(root,'content/act3d'),{recursive:true});
  fs.copyFileSync(path.join(ROOT,'js/act3d/chess-fx.js'),path.join(root,'js/act3d/chess-fx.js'));
  const run=()=>spawnSync(process.execPath,[path.join(ROOT,'tools/ci_brand_grep.mjs'),'--root',root,'--json'],{encoding:'utf8',timeout:60000});
  const copy=structuredClone(json);fs.writeFileSync(path.join(root,TABLE_PATH),JSON.stringify(copy));
  const clean=run();assert.ifError(clean.error);assert.equal(clean.status,0,clean.stdout+clean.stderr);
  copy.check.vi=token;fs.writeFileSync(path.join(root,TABLE_PATH),JSON.stringify(copy));
  const bad=run();assert.ifError(bad.error);assert.equal(bad.status,1,bad.stdout+bad.stderr);
  assert.ok(bad.stderr.includes(TABLE_PATH+'#/check/vi'),'refusal must identify the changed JSON leaf');
});
