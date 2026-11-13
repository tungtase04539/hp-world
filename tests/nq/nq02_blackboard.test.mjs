await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {userText,uiPlain,contentTable,contentText} = await import('../../js/shared/ui_text.js');
const {readFileSync} = await import('node:fs');
async function loadRoom(spec) {
  const url = new URL(spec,import.meta.url);
  try { return await import(url.href); }
  catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND' && error.message.startsWith(`Cannot find module '${url.pathname}'`)) return null;
    throw error;
  }
}
const mod = await loadRoom('../../js/nq/tex/blackboard.js');
const sample = ('Thầy cô giữ những ước mơ, mỗi lần trở về lớp cũ đều ấm lòng. ').repeat(3).slice(0,140).normalize('NFC');
const mint = text => userText({ok:true,text});
const width = s => [...s].length*14;

test('NQ02 wrapping preserves every character in a 140-character Vietnamese message', () => {
  const lines = mod?.wrapText(mint(sample),260,width) ?? [];
  assert.equal(lines.map(uiPlain).join(''),sample);
  for (const t of lines) { const s = uiPlain(t); assert.ok(width(s.trimEnd()) <= 260); assert.doesNotMatch(s,/^\p{M}/u); }
});

test('NQ02 wrapping uses grapheme boundaries, NFC, and splits long words without loss', () => {
  assert.ok(mod);
  const text = ('a\u0302\u0300ữợễ👩‍🏫').repeat(10), normalized = text.normalize('NFC');
  const measure = s => Array.from(new Intl.Segmenter('vi',{granularity:'grapheme'}).segment(s)).length*14;
  const lines = mod.wrapText(mint(text),42,measure), boundaries = new Set([0]);
  let cursor = 0;
  for (const {segment} of new Intl.Segmenter('vi',{granularity:'grapheme'}).segment(normalized)) { cursor += segment.length; boundaries.add(cursor); }
  cursor = 0;
  for (const line of lines) {
    const s = uiPlain(line); assert.ok(measure(s.trimEnd()) <= 42); assert.doesNotMatch(s,/^\p{M}/u);
    cursor += s.length; assert.ok(boundaries.has(cursor));
  }
  assert.equal(lines.map(uiPlain).join(''),normalized);
  assert.throws(() => mod.wrapText('plain',100,width),TypeError);
  assert.throws(() => mod.wrapText(mint(sample),-1,width),TypeError);
});

function withCanvas(run) {
  const original = document.createElement, oldFonts = document.fonts, drawn = [], canvases = [], loads = [];
  document.fonts = {load(font){loads.push(font);return Promise.resolve([]);},ready:Promise.resolve()};
  document.createElement = name => {
    if (name !== 'canvas') return original(name);
    const context = new Proxy({measureText:s=>({width:width(s)}),fillText(s,x,y,maxW){drawn.push({s,x,y,maxW,font:context.font});}}, {
      get(target,key){if (key in target) return target[key];if (key === 'createLinearGradient') return () => ({addColorStop(){}});return () => {};},
      set(target,key,value){target[key]=value;return true;}
    });
    const canvas = {width:0,height:0,getContext:()=>context}; canvases.push(canvas); return canvas;
  };
  return Promise.resolve().then(() => run({drawn,canvases,loads})).finally(() => {document.createElement=original;if(oldFonts===undefined)delete document.fonts;else document.fonts=oldFonts;});
}

test('NQ02 newest full messages and signatures are drawn (eight low / twelve high), override works, one canvas survives three updates', async () => {
  assert.ok(mod);
  const table = contentTable(JSON.parse(readFileSync(new URL('../../content/nq/rooms/lop_hoc.json',import.meta.url))),'content/nq/rooms/lop_hoc.json');
  for (const tier of [0,1,2,3]) await withCanvas(async ({drawn,canvases,loads}) => {
    const chalk = mod.createBlackboard({tier,lang:'vi'}), texture = chalk.texture, canvas = chalk.canvas;
    await Promise.resolve(); await Promise.resolve();
    assert.deepEqual([canvas.width,canvas.height],tier < 2 ? [1024,512] : [2048,1024]);
    assert.ok(loads.some(s => s.includes('Be Vietnam Pro')));
    const messages = Array.from({length:14},(_,i) => ({text:mint(String(i).padStart(2,'0')+' '+sample.slice(3)),sig:contentText(table,'signature','vi')}));
    const header = mint('Chào mừng khóa 1990–1993 về thăm lớp');
    for (let update = 0; update < 3; update++) {
      drawn.length = 0; chalk.update(messages,{header});
      const plain = drawn.map(d=>d.s).join('');
      assert.ok(plain.includes(uiPlain(header)));
      const visibleCount=tier<2?8:12;
      for (const message of messages.slice(-visibleCount)) { assert.ok(plain.includes(uiPlain(message.text))); assert.ok(plain.includes(uiPlain(message.sig))); }
      for (const message of messages.slice(0,-visibleCount)) assert.equal(plain.includes(uiPlain(message.text)),false);
      for (const d of drawn) { assert.equal(d.s,d.s.normalize('NFC'));assert.ok(d.y >= 0 && d.y <= canvas.height);assert.match(d.font,/"Be Vietnam Pro", sans-serif/); }
      assert.equal(chalk.texture,texture); assert.equal(chalk.canvas,canvas);
    }
    assert.equal(canvases.length,1);
    assert.throws(()=>chalk.update([{text:'plain',sig:messages[0].sig}]),TypeError);
    assert.throws(()=>chalk.update([{text:messages[0].text,sig:'plain'}]),TypeError);
    assert.throws(()=>chalk.update([],{header:'plain'}),TypeError);
    drawn.length=0; chalk.update([]); assert.ok(drawn.some(d=>d.s===uiPlain(contentText(table,'header','vi'))));
    let disposed=0;texture.addEventListener('dispose',()=>disposed++);chalk.dispose();chalk.dispose();assert.equal(disposed,1);
  });
});

test('NQ02 invalid tiers are rejected before canvas allocation', async () => {
  assert.ok(mod);
  await withCanvas(({canvases}) => {for(const tier of [-1,4,1.5,NaN,'1'])assert.throws(()=>mod.createBlackboard({tier}),TypeError);assert.equal(canvases.length,0);});
});

test('NQ02 text waits for the Vietnamese font and pending readiness cannot repaint a disposed canvas', async () => {
  assert.ok(mod);
  await withCanvas(async ({drawn,canvases}) => {
    let release;
    document.fonts.load = (_font,sample) => { assert.ok(/[^\x00-\x7f]/u.test(sample));return new Promise(resolve=>{release=resolve;}); };
    const chalk = mod.createBlackboard({tier:1});
    chalk.update([{text:mint(sample),sig:mint('Một học sinh')}]);
    assert.equal(drawn.length,0);
    release([]);await chalk.ready;assert.ok(drawn.length>0);
    const pending = mod.createBlackboard({tier:3});
    drawn.length=0;pending.dispose();release([]);await pending.ready;
    assert.equal(drawn.length,0);assert.equal(canvases[1].width,1);chalk.dispose();
  });
});
