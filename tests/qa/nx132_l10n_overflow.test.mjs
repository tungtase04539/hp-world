await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createGunzip} from 'node:zlib';
import {createInterface} from 'node:readline';
import {createHash} from 'node:crypto';

const tool = new URL('../../tools/qa/mac/l10n_overflow.mjs', import.meta.url);
// The same test copied onto the pinned base fails an assertion about missing
// detection, rather than failing module resolution before the test can run.
const qa = fs.existsSync(tool) ? await import(tool.href) : {findTextOverflow: () => []};
const dom = (id, extra = {}) => ({representation: 'dom', selector: '#' + id,
  text: 'A fitting control', textId: id + '/text()[1]', visible: true,
  clientWidth: 180, scrollWidth: 180, bounds: {left: 0, right: 140, top: 0, bottom: 20},
  clips: [], ...extra});
const fixtures = [
  dom('fitting'),
  dom('deliberate', {text: 'AnUnbrokenWordThatMustBeDetected', clientWidth: 80, scrollWidth: 350,
    bounds: {left: 0, right: 350, top: 0, bottom: 20},
    clips: [{selector: '#deliberate', left: 0, right: 80, top: 0, bottom: 24, x: true, y: true}]}),
  dom('hidden', {visible: false, clientWidth: 0, scrollWidth: 350}),
  dom('zero', {visible: false, clientWidth: 0, scrollWidth: 0}),
  dom('scroll-item', {scrollViewport: '#intentional', scrollReason: 'Horizontal list; inspect each item separately',
    clips: [{selector: '#intentional', left: 0, right: 80, top: 0, bottom: 24, x: true, y: false, scrollX: true}]}),
];

function matrixFixture() {
  const cells=[],coverage=[];
  for(const locale of ['vi','en'])for(const viewport of [{width:390,height:844,dpr:3},{width:1920,height:1080,dpr:1}]){
    const id=locale+'/'+viewport.width+'x'+viewport.height+'@'+viewport.dpr;
    const expected=['phone:catalog-app/initial','world-label:catalog-landmark','job-card:catalog-job','so-detail:catalog-detail'];
    cells.push({id,locale,viewport,runtimeViewport:{...viewport},overview:'overview.jpg',tier:1,gpu:'Metal hardware fixture',fontsReady:true,fontChecks:[{loaded:true}],expected,
      registry:{registered:[{id:'catalog-app'}],finalRegistered:[{id:'catalog-app'}],available:[{id:'catalog-app'}]},landmarks:[{id:'catalog-landmark'}],
      catalogJobs:[{id:'catalog-job'}],soloFixture:{details:[{id:'catalog-detail'}]}});
    for(const surface of expected)coverage.push({cell:id,surface,status:'measured',elements:1,loadedContent:['Actual loaded catalog copy'],selectors:['#actual-surface'],state:{jobId:'catalog-job'}});
  }
  return {cells,coverage,findings:[],errors:[]};
}

test('NX132 coverage: exactly one deliberate overflow and a fitting control', () => {
  assert.deepEqual(qa.findTextOverflow(fixtures).map(x => x.selector), ['#deliberate'],
    'NX132 coverage: base has no detector; candidate must flag exactly the deliberate element');
});
test('NX132 detects nested clipping without an overflowing local scroll box', () => {
  const input = dom('nested', {clientWidth: 180, scrollWidth: 180,
    clips: [{selector: '#clip', left: 0, right: 90, top: 0, bottom: 30, x: true, y: false}]});
  const found = qa.findTextOverflow([input]);
  assert.equal(found.length, 1);
  assert.equal(found[0].clipSelector, '#clip');
});
test('NX132 reports a text node once even when both it and its ancestor overflow', () => {
  const input = fixtures[1];
  assert.equal(qa.findTextOverflow([input, {...input, selector: '#ancestor'}]).length, 1);
});
test('NX132 uses a strict width comparison without a pixel allowance', () => {
  assert.equal(qa.findTextOverflow([dom('fraction', {scrollWidth: 180.01})]).length, 1);
  assert.equal(qa.findTextOverflow([dom('equal')]).length, 0);
});
test('NX132 ignores hidden zero-width nodes and accepts wrapped multiline text', () => {
  assert.equal(qa.findTextOverflow([fixtures[2], fixtures[3], dom('multiline', {
    bounds: {left: 0, right: 175, top: 0, bottom: 64}})]).length, 0);
});
test('NX132 intentional scrolling does not exempt an overflowing child', () => {
  assert.equal(qa.findTextOverflow([fixtures[4]]).length, 0);
  assert.equal(qa.findTextOverflow([{...fixtures[4], clientWidth: 80, scrollWidth: 140}]).length, 1);
});
test('NX132 outer clipping of an intentional scroll slice is not an item defect', () => {
  const row = dom('scroll-slice', {bounds:{left:0,right:140,top:0,bottom:20},clips:[
    {selector:'#scroll',left:0,right:80,top:0,bottom:24,x:true,y:true,scrollX:true},
    {selector:'#outer',left:0,right:80,top:0,bottom:24,x:true,y:true},
  ]});
  assert.equal(qa.findTextOverflow([row]).length, 0);
  assert.equal(qa.findTextOverflow([{...row,scrollWidth:181}]).length, 1);
});
test('NX132 glyph ink distinguishes visible clipping from font leading', () => {
  const row = dom('font-leading', {bounds:{left:0,right:140,top:-3,bottom:23},
    inkBounds:{left:0,right:140,top:2,bottom:18},
    clips:[{selector:'#line',left:0,right:180,top:0,bottom:20,x:true,y:true}]});
  assert.equal(qa.findTextOverflow([row]).length, 0);
  assert.equal(qa.findTextOverflow([{...row,inkBounds:{...row.inkBounds,bottom:21}}]).length, 1);
});
test('NX132 actual fractional clip edges do not inherit integer clientWidth rounding', () => {
  const row=dom('fractional-box',{clientWidth:71,scrollWidth:71,bounds:{left:0,right:71.03125,top:0,bottom:18},
    clips:[{selector:'#fractional-box',left:0,right:71.03125,top:0,bottom:20,x:true,y:true}]});
  assert.equal(qa.findTextOverflow([row]).length,0);
  assert.equal(qa.findTextOverflow([{...row,scrollWidth:72}]).length,1);
});
test('NX132 native option copy uses real control dimensions and text advance', () => {
  const row=dom('native-option',{nativeRequiredWidth:240,nativeAvailableWidth:180});
  assert.equal(qa.findTextOverflow([row]).length,1);
  assert.equal(qa.findTextOverflow([{...row,nativeRequiredWidth:180}]).length,0);
});
test('NX132 teardown closes every owned resource and releases once even after errors', async () => {
  assert.equal(typeof qa.createAuditCleanup,'function');
  const calls=[],errors=[];
  const close=qa.createAuditCleanup({context:async()=>{calls.push('context');throw Error('fixture close failure');},
    browser:async()=>calls.push('browser'),server:async()=>calls.push('server'),release:()=>calls.push('release'),error:e=>errors.push(e)});
  await Promise.all([close(),close()]);await close();
  assert.deepEqual(calls,['context','browser','server','release']);
  assert.deepEqual(errors,['context: fixture close failure']);
});
test('NX132 canvas compares actual required ink/advance width with the allocated cell', () => {
  const row = {representation: 'canvas-atlas', selector: 'atlas:landmark:opera', textId: 'opera',
    text: 'Nhà hát lớn Hải Phòng', visible: true, requiredWidth: 218.01, availableWidth: 218};
  assert.equal(qa.findTextOverflow([row]).length, 1);
  assert.equal(qa.findTextOverflow([{...row, requiredWidth: 218}]).length, 0);
});
test('NX132 missing selectors and empty surfaces are coverage failures', () => {
  assert.equal(typeof qa.validateMatrix, 'function', 'coverage validator must exist');
  const result = qa.validateMatrix({cells: [], coverage: [], findings: [], errors: []});
  assert.equal(result.complete, false);
  assert.ok(result.errors.length > 0);
});
test('NX132 matrix coverage rejects a missing locale, app row, selector or loaded content', () => {
  assert.equal(typeof qa.validateMatrix,'function');
  const report=matrixFixture(),{cells,coverage}=report;assert.equal(qa.validateMatrix(report).complete,true);
  const gated=structuredClone(report);gated.cells[0].registry.registered.push({id:'online-only-app'});
  assert.equal(qa.validateMatrix(gated).complete,false,'registered unavailable apps cannot disappear from the coverage contract');
  const facts=structuredClone(report);facts.cells[0].soloFixture.details[0].facts=[{vi:'Chi tiết thực tế',en:'Actual fact detail'}];
  assert.equal(qa.validateMatrix(facts).complete,false,'authored body coverage cannot stand in for translated facts-array DOM');
  assert.equal(qa.validateMatrix({...report,cells:cells.filter(c=>c.locale!=='en')}).complete,false);
  assert.equal(qa.validateMatrix({...report,coverage:coverage.slice(1)}).complete,false);
  for(const field of ['selectors','loadedContent']){
    const modified=structuredClone(report);modified.coverage[0][field]=[];
    assert.equal(qa.validateMatrix(modified).complete,false,field);
  }
  const occluded=structuredClone(report);occluded.coverage[0].occluded=['#actual-surface'];
  assert.equal(qa.validateMatrix(occluded).complete,false,'text behind a native modal is not visible coverage');
  const pending=structuredClone(report);pending.coverage[0].loadedContent=['Coming soon','This feature opens soon.'];
  assert.equal(qa.validateMatrix(pending).complete,false,'a registry placeholder is missing app content');
});
test('NYBhF every observed coverage failure blocks GO, even outside the initial expected list',()=>{
  assert.equal(typeof qa.validateMatrix,'function');
  const report=matrixFixture();
  report.coverage.push({cell:report.cells[0].id,surface:'phone:quests/expanded-story',status:'coverage-failure',
    elements:1,selectors:['.u3-quest-story'],loadedContent:['Opening the story…'],coverageReason:'No story mount after normal UI activation'});
  assert.equal(qa.validateMatrix(report).complete,false,'an undeclared pending observation cannot be dropped from the coverage gate');
});
test('NYBhF registry coverage includes controllers registered by normal UI navigation',()=>{
  assert.equal(typeof qa.validateMatrix,'function');
  const report=matrixFixture(),cell=report.cells[0];
  cell.registry.finalRegistered.push({id:'late-controller'});
  assert.equal(qa.validateMatrix(report).complete,false,'the startup inventory cannot hide a controller registered by the story notebook');
  cell.expected.push('phone:late-controller/initial');
  report.coverage.push({cell:cell.id,surface:'phone:late-controller/initial',status:'measured',elements:1,loadedContent:['Actual late controller copy'],selectors:['#actual-late-controller'],state:{}});
  assert.equal(qa.validateMatrix(report).complete,true);
});
test('NYBhF catalog scrolling cannot skip rows when the phone panel changes height',()=>{
  assert.equal(typeof qa.nextScrollPosition,'function');
  const previous={top:5610,left:0,width:388,height:660,scrollWidth:388,scrollHeight:11912};
  const next=qa.nextScrollPosition(previous);
  assert.ok(next.top>previous.top&&next.top<previous.top+previous.height,'the next viewport overlaps the actually measured interval');
  assert.notEqual(next.top,11*754*.85,'a resized panel cannot reinterpret every previous step using its new height');
  const resized={...previous,...next,height:754};
  assert.ok(qa.nextScrollPosition(resized).top<resized.top+resized.height);
  assert.equal(qa.nextScrollPosition({...resized,top:11912-754}),null,'the final viewport reaches the real end');
  assert.deepEqual(qa.nextScrollPosition({...resized,left:0,scrollWidth:900},'x'),{top:resized.top,left:388*.85});
});
test('NYBhF facts coverage requires the translated fact in its measured DOM, not the authored body',()=>{
  assert.equal(typeof qa.validateMatrix,'function');
  const report=matrixFixture(),cell=report.cells[0],fact={vi:'Một câu dữ kiện riêng.',en:'A separate fact sentence.'};
  cell.soloFixture.details[0].facts=[fact];cell.expected.push('so-facts:catalog-detail');
  const row={cell:cell.id,surface:'so-facts:catalog-detail',status:'measured',elements:1,selectors:['.so16-prose p'],loadedContent:['A longer authored body.'],state:{}};
  report.coverage.push(row);
  assert.equal(qa.validateMatrix(report).complete,false,'a row named so-facts is not proof that facts[] was rendered');
  row.loadedContent=[fact.vi];
  assert.equal(qa.validateMatrix(report).complete,true,'the exact requested locale text is observed');
});
test('NYBhF fact probes read visible text nodes and reject substring, hidden and wrong-locale substitutes',()=>{
  assert.equal(typeof qa.probeRenderedFacts,'function');
  const facts=[{vi:'Một câu dữ kiện riêng.',en:'A separate fact sentence.'}];
  const rows=[dom('body',{text:'A separate fact sentence. Followed by authored prose.'}),dom('hidden-fact',{text:facts[0].en,visible:false})];
  assert.deepEqual(qa.probeRenderedFacts(facts,'en',rows).missing,[facts[0].en]);
  rows.push(dom('real-fact',{text:facts[0].en}));
  const probe=qa.probeRenderedFacts(facts,'en',rows);
  assert.deepEqual(probe.missing,[]);assert.deepEqual(probe.matches[0].selectors,['#real-fact']);
  assert.deepEqual(qa.probeRenderedFacts(facts,'vi',rows).missing,[facts[0].vi]);
  assert.equal(qa.probeRenderedFacts([{vi:'Chưa có bản dịch'}],'en',rows).complete,false);
});
test('NYBhF a finding needs observed counterparts in both locales',()=>{
  assert.equal(typeof qa.validateMatrix,'function');
  const report=matrixFixture();
  report.findings.push({id:'transient',confirmed:true,screenshot:'failure.jpg',replay:'NYBH_FINDINGS=matrix.json node --test',measurement:fixtures[1],
    textByLocale:{vi:null,en:'Vehicle stalled on the road'}});
  assert.equal(qa.validateMatrix(report).complete,false,'source reconstruction is not measured VI coverage');
  const finding=report.findings[0];finding.textByLocale.vi='Xe chết máy trên đường';
  assert.equal(qa.validateMatrix(report).complete,false,'even plausible source translations need actual measurement packets');
  for(const [index,locale]of ['vi','en'].entries()){
    const cell=report.cells.find(c=>c.locale===locale),row=report.coverage.find(r=>r.cell===cell.id);
    row.rawMeasurementId='pair-'+index;row.loadedContent=[finding.textByLocale[locale]];
    (finding.localePairEvidence||={})[locale]=[row.rawMeasurementId];
  }
  assert.equal(qa.validateMatrix(report).complete,true);
});
test('NYBhF generated report admits GO only with complete coverage and keeps product defects separate',()=>{
  assert.equal(typeof qa.renderAuditReport,'function');
  const report=matrixFixture();report.auditResult='FAIL';
  const complete=qa.renderAuditReport(report,{evidenceDir:'/evidence'});
  assert.match(complete,/auditResult: FAIL/);assert.match(complete,/\nSTATUS: GO\n?$/);
  report.coverage[0].status='coverage-failure';
  const incomplete=qa.renderAuditReport(report,{evidenceDir:'/evidence'});
  assert.doesNotMatch(incomplete,/^STATUS:\s*GO$/m);assert.match(incomplete,/\nSTATUS: NO-GO: .+\n?$/);
});
test('NX132 app admission waits past pending registry copy and asynchronous loading states',()=>{
  assert.equal(typeof qa.isLoadedAppContent,'function');
  assert.equal(qa.isLoadedAppContent({text:'Coming soonThis feature opens soon.',elementCount:4}),false);
  assert.equal(qa.isLoadedAppContent({text:'Photo albumLoading Album…',elementCount:8}),false);
  assert.equal(qa.isLoadedAppContent({text:'Album ảnhĐang tải Album…',elementCount:8}),false);
  assert.equal(qa.isLoadedAppContent({text:'Photo albumNo photos here yet.',elementCount:8}),true);
  assert.equal(qa.isLoadedAppContent({text:'Actual app copy',elementCount:8,busy:true}),false);
});
test('NX132 browser fixture contains the controls and one deliberate defect', () => {
  assert.equal(typeof qa.FIXTURE_HTML, 'string');
  assert.equal((qa.FIXTURE_HTML.match(/id="deliberate"/g) || []).length, 1);
  for (const id of ['fitting', 'hidden', 'zero', 'intentional', 'multiline', 'closed-body', 'canvas'])
    assert.ok(qa.FIXTURE_HTML.includes('id="' + id + '"'), id);
});

test('NX132 current registry, atlas, GPU and language exports have their required behaviour', async () => {
  const registry = await import('../../js/phone/registry.js');
  const {ShelfPacker} = await import('../../js/world_labels.js');
  const gpu = await import('../../tools/qa/gpulock.mjs');
  const i18n = await import('../../js/i18n.js');
  assert.equal(registry.openPhone('unregistered-before-init'), false);
  assert.equal(typeof gpu.acquireGpu, 'function'); // The native CLI exercises its lease.
  const packer = new ShelfPacker(64, 2);
  assert.deepEqual(packer.place(20, 10), {x: 2, y: 2, w: 20, h: 10});
  assert.equal(packer.place(65, 1), null);
  const previous = globalThis.document;
  try {
    globalThis.document = {documentElement: {lang: 'vi'}, querySelectorAll: () => []};
    i18n.setLang('en'); assert.equal(globalThis.document.documentElement.lang, 'en');
    i18n.setLang('vi'); assert.equal(globalThis.document.documentElement.lang, 'vi');
  } finally { globalThis.document = previous; }
});
test('NX132 renderJobOffers consumes current catalog names and exposes the locked reason', async () => {
  const {boardModel, renderJobOffers} = await import('../../js/jobs4/board.js');
  const jobs = JSON.parse(fs.readFileSync(new URL('../../content/v2/jobs.json', import.meta.url))).rows;
  const previous = globalThis.document;
  const element = tag => ({tag, children: [], attributes: {}, append(...nodes) {this.children.push(...nodes);},
    setAttribute(k, v) {this.attributes[k] = v;}, replaceChildren(...nodes) {this.children = nodes;}});
  try {
    globalThis.document = {createElement: element};
    for (const lang of ['vi', 'en']) {
      const root = element('main');
      const model = boardModel(jobs.map(j => ({jobId: j.id, name: j.name, rank: 'hoc_viec', available: false, reason: 'shift_closed'})));
      renderJobOffers(root, model, {lang});
      assert.equal(root.children.length, jobs.length);
      for (let i = 0; i < jobs.length; i++) {
        const card = root.children[i];
        assert.equal(card.children[0].textContent, jobs[i].name[lang]);
        assert.equal(card.children[2].disabled, true);
        assert.equal(card.children[2].attributes['aria-describedby'], card.children[3].id);
        assert.ok(card.children[3].textContent);
      }
    }
  } finally {globalThis.document = previous;}
});

if (process.env.NYBH_MATRIX) test('NX132 captured matrix accounts for every declared surface and finding', async () => {
  const file = path.resolve(process.env.NYBH_MATRIX), report = JSON.parse(fs.readFileSync(file));
  const result = qa.validateMatrix(report);
  assert.equal(report.browser.sessions, 1);
  assert.match(report.browser.renderer, /ANGLE.*Metal/i);
  assert.doesNotMatch(report.browser.renderer, /swiftshader|llvmpipe|software/i);
  const raw=path.resolve(path.dirname(file),report.rawMeasurements.file),pending=new Map(report.coverage.filter(r=>r.rawMeasurementId).map(r=>[r.rawMeasurementId,r]));
  assert.equal(createHash('sha256').update(fs.readFileSync(raw)).digest('hex'),report.rawMeasurements.sha256);
  const lines=createInterface({input:fs.createReadStream(raw).pipe(createGunzip()),crlfDelay:Infinity});let rows=0;
  for await(const line of lines){
    const packet=JSON.parse(line),row=pending.get(packet.id);assert.ok(row,'unaccounted raw row '+packet.id);
    assert.equal(createHash('sha256').update(line+'\n').digest('hex'),row.rawSha256);
    assert.equal(packet.measurements.length,row.measurementCount);assert.equal(packet.cell,row.cell);assert.equal(packet.surface,row.surface);
    assert.equal(qa.findTextOverflow(packet.measurements).length,row.checks.defects);
    pending.delete(packet.id);rows++;
  }
  assert.equal(rows,report.rawMeasurements.rows);assert.equal(pending.size,0);
  for (const finding of report.findings) {
    assert.ok(fs.statSync(path.resolve(path.dirname(file), finding.screenshot)).size > 0);
    assert.equal(finding.confirmed, true, finding.id);
    assert.ok(qa.findTextOverflow([finding.measurement]).length > 0, finding.id);
  }
  assert.deepEqual(result.errors, [], result.errors.join('\n'));
  assert.equal(result.complete, true);
});

if (process.env.NYBH_FINDINGS) {
  const file = path.resolve(process.env.NYBH_FINDINGS), report = JSON.parse(fs.readFileSync(file));
  assert.equal(report.schema, 'hp.nx132.overflow/1');
  assert.ok(report.findings.length, 'replay must contain measured findings');
  for (const finding of report.findings) test('NYBH_FINDING ' + finding.id + ' ' + finding.surface, () => {
    assert.equal(finding.confirmed, true, 'same-browser repeat must confirm the finding');
    assert.ok(fs.statSync(path.resolve(path.dirname(file), finding.screenshot)).size > 0);
    const defects = qa.findTextOverflow([finding.measurement]);
    assert.equal(defects.length, 0, JSON.stringify({case: finding.id, locale: finding.locale,
      viewport: finding.viewport, selector: finding.selector, text: finding.text,
      requiredWidth: finding.requiredWidth, availableWidth: finding.availableWidth,
      screenshot: finding.screenshot, defects}));
  });
}
