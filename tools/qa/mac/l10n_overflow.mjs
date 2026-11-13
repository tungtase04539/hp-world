// NX132: read-only native Mac layout audit. No product styles or state files are
// changed. The only served-source addition exposes existing registry references.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createGzip} from 'node:zlib';
import {pipeline} from 'node:stream/promises';
import {once} from 'node:events';
import {fileURLToPath, pathToFileURL} from 'node:url';

export const FIXTURE_HTML = `<!doctype html><html lang="en"><meta charset="utf-8">
<style>body{font:16px Arial;margin:24px}#fitting,#multiline{width:220px}
#deliberate{width:80px;white-space:nowrap;overflow:clip}#zero{width:0;height:0;overflow:hidden}
#intentional{width:100px;overflow:auto;white-space:nowrap}#intentional span{display:inline-block;width:260px}
</style><h1>NX132 detector fixture</h1><div id="fitting">Fitting control</div>
<div id="deliberate"><span>AnUnbrokenWordThatMustBeDetected</span></div>
<div id="hidden" hidden>Hidden text is not a visible defect</div><div id="zero"></div>
<div id="intentional"><span>A deliberately scrolling list item</span></div>
<div id="multiline">A longer fitting control wraps naturally across several lines.</div>
<details id="closed"><summary>Closed control</summary><div id="closed-body">Closed body control</div></details>
<canvas id="canvas" width="240" height="60"></canvas></html>`;

/** Accept measured rows (pure Node/replay), or a DOM root (native Chromium).
 * Findings are deduplicated by actual text node identity, never by ancestor size.
 * All comparisons are strict; there is no pixel allowance. Scroll viewports are
 * recorded separately and only waive their own scrolling axis. Their text items
 * still undergo the width/ink test and all non-scrolling ancestor clips.
 */
export function findTextOverflow(input, {measurementsOnly = false} = {}) {
  let rows;
  if (Array.isArray(input)) rows = input;
  else {
    const root = input, doc = root?.ownerDocument || root;
    if (!doc?.createTreeWalker) throw TypeError('A DOM root or measured row array is required');
    const win = doc.defaultView;
    const css = el => win.getComputedStyle(el);
    const metricContext = doc.createElement('canvas').getContext('2d');
    const selector = el => {
      const parts = [];
      while (el?.nodeType === 1) {
        if (el.id) {parts.unshift('#' + win.CSS.escape(el.id)); break;}
        const siblings = [...(el.parentElement?.children || [])].filter(x => x.tagName === el.tagName);
        parts.unshift(el.localName + (siblings.length > 1 ? ':nth-of-type(' + (siblings.indexOf(el) + 1) + ')' : ''));
        el = el.parentElement;
      }
      return parts.join(' > ');
    };
    const box = r => ({left: r.left, right: r.right, top: r.top, bottom: r.bottom});
    const visible = el => {
      for (let p = el; p; p = p.parentElement) {
        const s = css(p);
        if(p.localName==='details'&&!p.open){const summary=[...p.children].find(child=>child.localName==='summary');if(!summary?.contains(el))return false;}
        if (p.hidden || s.display === 'none' || s.visibility === 'hidden' || s.visibility === 'collapse' || Number(s.opacity) === 0 ||
            s.contentVisibility==='hidden' ||
            /^inset\(50%(?: 50%){0,3}\)$/.test(s.clipPath) || /^rect\(0px[, ]+0px[, ]+0px[, ]+0px\)$/.test(s.clip)) return false;
      }
      return true;
    };
    rows = [];
    const walker = doc.createTreeWalker(root, 4);
    for (let node; (node = walker.nextNode());) {
      const text = node.textContent.replace(/\s+/g, ' ').trim(), owner = node.parentElement;
      if (!text || !owner || /^(SCRIPT|STYLE|OPTION|NOSCRIPT|SVG|TITLE)$/.test(owner.tagName) || owner.closest('svg') || !visible(owner)) continue;
      const range = doc.createRange(); range.selectNodeContents(node);
      const rects = [...range.getClientRects()].filter(r => r.width > 0 && r.height > 0);
      if (!rects.length) continue;
      const textStyle = css(owner);
      metricContext.font = [textStyle.fontStyle, textStyle.fontWeight, textStyle.fontSize, textStyle.fontFamily].join(' ');
      const tm = metricContext.measureText(text);
      // Range rectangles include font leading, which is not glyph ink. Only
      // native glyph metrics may prove vertical clipping of visible letters.
      const hasInkMetrics = [tm.fontBoundingBoxAscent, tm.fontBoundingBoxDescent, tm.actualBoundingBoxAscent, tm.actualBoundingBoxDescent].every(Number.isFinite);
      const lineInk = hasInkMetrics ? rects.map(r => {
        const scale = r.height / (tm.fontBoundingBoxAscent + tm.fontBoundingBoxDescent);
        const baseline = r.bottom - tm.fontBoundingBoxDescent * scale;
        return {left:r.left,right:r.right,top:baseline-tm.actualBoundingBoxAscent*scale,bottom:baseline+tm.actualBoundingBoxDescent*scale};
      }) : [];
      const ink = {left: Math.min(...rects.map(r => r.left)), right: Math.max(...rects.map(r => r.right)),
        top: Math.min(...rects.map(r => r.top)), bottom: Math.max(...rects.map(r => r.bottom))};
      // Fully offscreen content is visited when its normal scrolling owner is
      // scrolled. Partially clipped text remains measurable here.
      if (ink.right <= 0 || ink.left >= win.innerWidth || ink.bottom <= 0 || ink.top >= win.innerHeight) continue;
      let container = owner;
      while (!container.clientWidth && container.parentElement) container = container.parentElement;
      const own = css(container), clips = [];
      let occludedByScroll = false;
      for (let p = owner; p; p = p.parentElement) {
        const s = css(p), r = p.getBoundingClientRect();
        if (s.display === 'inline' || s.display === 'contents') continue;
        const x = /hidden|clip|auto|scroll/.test(s.overflowX), y = hasInkMetrics && /hidden|clip|auto|scroll/.test(s.overflowY);
        if (!x && !y) continue;
        const bl=parseFloat(s.borderLeftWidth)||0,br=parseFloat(s.borderRightWidth)||0,bt=parseFloat(s.borderTopWidth)||0,bb=parseFloat(s.borderBottomWidth)||0;
        const cssW=(parseFloat(s.width)||r.width)+(s.boxSizing==='border-box'?0:(parseFloat(s.paddingLeft)||0)+(parseFloat(s.paddingRight)||0)+bl+br);
        const cssH=(parseFloat(s.height)||r.height)+(s.boxSizing==='border-box'?0:(parseFloat(s.paddingTop)||0)+(parseFloat(s.paddingBottom)||0)+bt+bb);
        const sx=cssW?r.width/cssW:1,sy=cssH?r.height/cssH:1;
        const scrollbarX=Math.max(0,p.offsetHeight-p.clientHeight-Math.round(bt+bb));
        const scrollbarY=Math.max(0,p.offsetWidth-p.clientWidth-Math.round(bl+br));
        // clientWidth is integer-rounded. Keep the required scroll assertion
        // strict, but use the actual fractional CSS clip edges for glyph bounds.
        const b = {selector: selector(p), left: r.left+bl*sx, right:r.right-(br+scrollbarY)*sx,
          top:r.top+bt*sy,bottom:r.bottom-(bb+scrollbarX)*sy,x,y,
          scrollX: /auto|scroll/.test(s.overflowX), scrollY: /auto|scroll/.test(s.overflowY)};
        if ((b.scrollX && (ink.right <= b.left || ink.left >= b.right)) ||
            (b.scrollY && (ink.bottom <= b.top || ink.top >= b.bottom))) occludedByScroll = true;
        clips.push(b);
      }
      if (occludedByScroll) continue;
      const sel = selector(container), nodeSel = selector(owner);
      const index = [...owner.childNodes].filter(x => x.nodeType === 3).indexOf(node) + 1;
      const business=owner.closest('[data-entry-id],[data-job-id],[data-photo-id]');
      let textId=nodeSel+'/text()['+index+']';
      if(business){
        const attr=['data-entry-id','data-job-id','data-photo-id'].find(a=>business.getAttribute(a));
        if(attr)textId=attr+'='+business.getAttribute(attr)+'/'+nodeSel.slice(selector(business).length)+'/text()['+index+']';
      }
      const scrolling = /auto|scroll/.test(own.overflowX) && container.scrollWidth > container.clientWidth;
      rows.push({representation: 'dom', selector: sel, textId, text,
        visible: true, clientWidth: container.clientWidth, scrollWidth: container.scrollWidth,
        bounds: box(ink), lineBounds: rects.map(box), clips,
        ...(lineInk.length ? {inkBounds:{left:ink.left,right:ink.right,top:Math.min(...lineInk.map(r=>r.top)),bottom:Math.max(...lineInk.map(r=>r.bottom))},
          fontMetrics:{font:metricContext.font,fontBoundingBoxAscent:tm.fontBoundingBoxAscent,fontBoundingBoxDescent:tm.fontBoundingBoxDescent,actualBoundingBoxAscent:tm.actualBoundingBoxAscent,actualBoundingBoxDescent:tm.actualBoundingBoxDescent}} : {}),
        ...(scrolling ? {selfScrollX: true, scrollReason: 'CSS overflow-x ' + own.overflowX + '; text bounds checked separately'} : {}),
        ...(clips.some(c => c.scrollX || c.scrollY) ? {scrollViewport: clips.filter(c => c.scrollX || c.scrollY).map(c => c.selector),
          scrollReason: 'Native CSS scrolling viewport; individual visible text bounds remain checked'} : {})});
    }
    for(const control of root.querySelectorAll?.('select,input[placeholder]')||[]){
      if(!visible(control)||control.type==='password')continue;
      const r=control.getBoundingClientRect();if(!r.width||!r.height||r.right<=0||r.left>=win.innerWidth||r.bottom<=0||r.top>=win.innerHeight)continue;
      // Never read typed values, account fields or credentials. Only public
      // option copy and authored placeholders are relevant to this audit.
      const text=control.localName==='select'?control.selectedOptions[0]?.textContent:control.getAttribute('placeholder');
      if(!text?.trim())continue;
      const s=css(control);metricContext.font=[s.fontStyle,s.fontWeight,s.fontSize,s.fontFamily].join(' ');
      const required=metricContext.measureText(text).width,available=control.clientWidth-(parseFloat(s.paddingLeft)||0)-(parseFloat(s.paddingRight)||0);
      const sel=selector(control);rows.push({representation:'dom',selector:sel,textId:sel+'/native-copy()',text,visible:true,
        clientWidth:control.clientWidth,scrollWidth:control.scrollWidth,bounds:box(r),clips:[],nativeRequiredWidth:required,nativeAvailableWidth:available,
        measurementSource:'Real native control scroll dimensions and Canvas2D advance at its computed CSS font; arrow space is not invented'});
    }
  }
  if (measurementsOnly) return rows;
  const found = [], seen = new Set();
  for (const row of rows) {
    if (row.visible === false) continue;
    const key = row.textId || row.selector;
    if (seen.has(key)) continue;
    let kind, requiredWidth, availableWidth, clipSelector, axis = 'x', requiredHeight, availableHeight;
    if (row.representation === 'canvas-atlas') {
      if (![row.requiredWidth, row.availableWidth].every(Number.isFinite)) throw Error('Invalid canvas measurement: ' + row.selector);
      if (row.requiredWidth > row.availableWidth || row.truncated) {
        kind = row.truncated ? 'canvas-truncation' : 'canvas-cell-width';
        requiredWidth = row.requiredWidth; availableWidth = row.availableWidth;
      }
    } else {
      if (![row.scrollWidth, row.clientWidth].every(Number.isFinite)) throw Error('Invalid DOM measurement: ' + row.selector);
      if (!row.selfScrollX && row.scrollWidth > row.clientWidth) {
        kind = 'scroll-width'; requiredWidth = row.scrollWidth; availableWidth = row.clientWidth;
      }
      if(!kind&&row.nativeRequiredWidth>row.nativeAvailableWidth){kind='native-control-width';requiredWidth=row.nativeRequiredWidth;availableWidth=row.nativeAvailableWidth;}
      const effective = row.bounds ? {...row.bounds,top:row.inkBounds?.top??row.bounds.top,bottom:row.inkBounds?.bottom??row.bounds.bottom} : null;
      for (const clip of row.clips || []) {
        const b = effective;
        if (!b) break;
        // A scroll viewport intentionally exposes a slice of a longer list.
        // Clip that slice before comparing OUTER ancestors; inner item width
        // and clips have already been checked and are never waived.
        if (clip.scrollX) {b.left=Math.max(b.left,clip.left);b.right=Math.min(b.right,clip.right);}
        if (clip.scrollY) {b.top=Math.max(b.top,clip.top);b.bottom=Math.min(b.bottom,clip.bottom);}
        const clippedX=clip.x&&!clip.scrollX&&(b.left<clip.left||b.right>clip.right);
        const clippedY=clip.y&&!clip.scrollY&&(b.top<clip.top||b.bottom>clip.bottom);
        if (clippedX || clippedY) {
          kind ||= 'clipped-descendant'; clipSelector = clip.selector;
          requiredWidth ??= b.right - b.left; availableWidth ??= clip.right - clip.left;
          axis=clippedX&&clippedY?'xy':clippedX?'x':'y';
          if(clippedY){requiredHeight=b.bottom-b.top;availableHeight=clip.bottom-clip.top;}
          break;
        }
      }
      // A scrolling element with direct text needs a text check even though its
      // viewport is allowed to scroll. Separate child items use their own boxes.
      if (row.selfScrollX && row.bounds && row.bounds.right - row.bounds.left > row.clientWidth) {
        kind ||= 'scrolling-text-item'; requiredWidth ??= row.bounds.right - row.bounds.left; availableWidth ??= row.clientWidth;
      }
    }
    if (kind) {
      seen.add(key);
      found.push({...row, kind, axis, requiredWidth, availableWidth,
        ...(requiredHeight!==undefined?{requiredHeight,availableHeight}:{}), ...(clipSelector ? {clipSelector} : {})});
    }
  }
  return found;
}

export function isLoadedAppContent({text='',elementCount=0,busy=false}={}) {
  if(typeof text!=='string'||!text.trim()||!elementCount||busy)return false;
  return !['This feature opens soon.','Tính năng này sẽ mở sớm.','Loading…','Đang tải…',
    'Loading Album…','Đang tải Album…','Loading progress…','Đang tải tiến độ…',
    'Opening the page…','Đang mở trang…','Loading Journal…','Đang tải Sổ…',
    'Loading fleet…','Đang tải đội xe…','Loading home…','Đang tải nhà…',
    'Opening stamp book…','Đang mở sổ tem…','Opening the story…','Đang mở truyện…',
    'Opening your album…','Đang mở sổ…',
    'Opening conversation…','Đang mở cuộc trò chuyện…'].some(copy=>text.includes(copy))&&
    !/(?:^|\n)(?:Loading|Đang tải)(?:\n|$)/.test(text);
}

/** Only actual visible text-node measurements prove facts coverage. An authored
 * paragraph containing a similar sentence is a different production consumer. */
export function probeRenderedFacts(facts, locale, measurements) {
  const normal=value=>String(value??'').replace(/\s+/g,' ').trim();
  const expected=facts.map(f=>typeof f==='string'?f:f?.[locale]);
  const matches=expected.filter(t=>typeof t==='string'&&normal(t)).map(text=>({text,
    selectors:[...new Set(measurements.filter(m=>m.visible!==false&&normal(m.text)===normal(text)).map(m=>m.selector))]}));
  const missing=matches.filter(m=>!m.selectors.length).map(m=>m.text);
  const untranslated=expected.filter(t=>typeof t!=='string'||!normal(t)).length;
  return {complete:expected.length>0&&!missing.length&&!untranslated,expected,matches,missing,untranslated};
}

// Advance from the viewport that was actually measured. Multiplying a step
// index by a later panel height can skip an entire band of catalog rows.
export function nextScrollPosition(view,axis='y') {
  const position=axis==='x'?view.left:view.top,size=axis==='x'?view.width:view.height;
  const extent=axis==='x'?view.scrollWidth:view.scrollHeight;
  if(!['x','y'].includes(axis)||![position,size,extent].every(Number.isFinite)||size<=0)throw Error('Invalid measured scroll viewport');
  const maximum=Math.max(0,extent-size);
  if(position>=maximum)return null;
  const next=Math.min(maximum,position+size*.85);
  return {top:axis==='y'?next:view.top,left:axis==='x'?next:view.left};
}

export function validateMatrix(report) {
  const errors = [], cells = report.cells || [], coverage = report.coverage || [];
  for (const locale of ['vi', 'en']) for (const view of ['390x844@3', '1920x1080@1']) {
    const id = locale + '/' + view, cell = cells.find(c => c.id === id);
    if (!cell) {errors.push('Missing matrix cell ' + id); continue;}
    if (!cell.overview || !Number.isInteger(cell.tier) || !cell.gpu || !cell.fontsReady || !cell.fontChecks?.every(f=>f.loaded)) errors.push('Missing native/font/overview evidence ' + id);
    if(!cell.runtimeViewport||cell.runtimeViewport.width!==cell.viewport.width||cell.runtimeViewport.height!==cell.viewport.height||cell.runtimeViewport.dpr!==cell.viewport.dpr)errors.push('Native viewport/DPR mismatch '+id);
    if (!cell.expected?.length) errors.push('Missing expected surface inventory ' + id);
    for (const expected of cell.expected || []) {
      const row = coverage.find(r => r.cell === id && r.surface === expected);
      if (!row || row.status !== 'measured' || !row.elements || !row.loadedContent?.length || !row.selectors?.length)
        errors.push('Missing/empty coverage ' + id + ':' + expected);
      if(row?.status==='measured'&&row.surface.startsWith('phone:')&&!isLoadedAppContent({text:row.loadedContent.join(' '),elementCount:row.elements}))errors.push('App content still loading '+id+':'+expected);
      if(row?.representation==='canvas-atlas'&&row.checks?.atlasFontsReady===false)errors.push('World atlas font unavailable '+id+':'+expected);
    }
    if (!cell.registry?.available?.length || !cell.registry?.registered?.length || !cell.registry?.finalRegistered?.length) errors.push('Missing real registry before/after navigation ' + id);
    const registered=new Map([...(cell.registry?.registered||[]),...(cell.registry?.finalRegistered||[])].map(app=>[app.id,app]));
    for (const app of registered.values()) if (!(cell.expected || []).includes('phone:' + app.id + '/initial')) errors.push('Registered app omitted ' + id + ':' + app.id);
    for (const label of cell.landmarks || []) if (!(cell.expected || []).includes('world-label:' + label.id)) errors.push('Landmark omitted ' + id + ':' + label.id);
    if(!cell.landmarks?.length||!cell.catalogJobs?.length||!cell.soloFixture?.details?.length)errors.push('Missing actual landmark/job/detail catalogs '+id);
    for(const job of cell.catalogJobs||[])if(!coverage.some(r=>r.cell===id&&r.surface==='job-card:'+job.id&&r.state.jobId===job.id&&r.status==='measured'))errors.push('Job omitted '+id+':'+job.id);
    for(const detail of cell.soloFixture?.details||[]){
      if(!coverage.some(r=>r.cell===id&&r.surface==='so-detail:'+detail.id&&r.status==='measured'))errors.push('Sổ detail omitted '+id+':'+detail.id);
      if(detail.facts?.length){
        const row=coverage.find(r=>r.cell===id&&r.surface==='so-facts:'+detail.id);
        if(!(cell.expected||[]).includes('so-facts:'+detail.id)||row?.status!=='measured'||
          !probeRenderedFacts(detail.facts,locale,(row?.loadedContent||[]).map(text=>({text,selector:row.selectors?.[0]}))).complete)
          errors.push('Translated Sổ facts are not rendered '+id+':'+detail.id);
      }
    }
  }
  // Expanded/scroll observations and late counterparts also count, even when a
  // future collector forgets to add them to the initial expected inventory.
  for(const row of coverage){
    if(row.status!=='measured')errors.push('Coverage failure '+row.cell+':'+row.surface+': '+(row.coverageReason||'unmeasured surface'));
    else if(!row.elements||!row.selectors?.length||!row.loadedContent?.length)errors.push('Empty measured observation '+row.cell+':'+row.surface);
    if(row.occluded?.length)errors.push('Modal-occluded observation '+row.cell+':'+row.surface);
  }
  for (const f of report.findings || []) {
    if (!f.confirmed || !f.screenshot || !f.replay || !f.measurement)errors.push('Unconfirmed/incomplete finding ' + f.id);
    for(const locale of ['vi','en']){
      if(typeof f.textByLocale?.[locale]!=='string'||!f.textByLocale[locale].trim())errors.push('Unobserved '+locale+' counterpart '+f.id);
      else if(!f.localePairEvidence?.[locale]?.some(packet=>coverage.some(row=>row.rawMeasurementId===packet&&
        (row.locale||cells.find(c=>c.id===row.cell)?.locale)===locale&&row.loadedContent?.includes(f.textByLocale[locale]))))
        errors.push('Missing measured '+locale+' counterpart packet '+f.id);
    }
  }
  errors.push(...(report.errors || []).map(e => typeof e === 'string' ? e : JSON.stringify(e)));
  return {complete: errors.length === 0, errors};
}

/** The contract status is derived from coverage, separately from UI defects. */
export function renderAuditReport(report,{evidenceDir='.',verification=''}={}) {
  const validation=validateMatrix(report),escape=value=>String(value??'').replaceAll('|','\\|').replaceAll('\n','<br>');
  const link=file=>'['+escape(file)+']('+path.join(evidenceDir,file)+')';
  const gaps=(report.coverage||[]).filter(r=>r.status!=='measured');
  const lines=['# NX132 — Vietnamese / English overflow audit (NYBhF)','',
    'auditResult: '+(report.auditResult||'INCOMPLETE'),'',
    'Coverage: '+(validation.complete?'COMPLETE':'INCOMPLETE')+'. Product overflow findings remain audit findings; no runtime or CSS change is included.','',
    '- Source SHA: `'+(report.sourceSha||'fixture')+'`.',
    '- Native renderer: '+escape(report.browser?.renderer||'fixture')+'.',
    '- Machine/browser: '+escape(JSON.stringify(report.machine||{}))+' / '+escape(report.browser?.version||'fixture')+'.',
    '- One native browser lifetime: '+(report.browser?.sessions??'fixture')+'. Desktop DPR1 is an engineering configuration; these captures are not physical-phone or performance measurements.',
    '- Matrix and raw packets: '+link('matrix.json')+'; '+link(report.rawMeasurements?.file||'measurements.jsonl.gz')+'.','',
    '| Cell | Tier / GPU | Registry routes | Coverage rows | Coverage failures | Findings | Overview |',
    '|---|---|---:|---:|---:|---:|---|'];
  for(const c of report.cells||[])lines.push('| '+escape(c.id)+' | '+c.tier+' / '+escape(c.gpu)+' | '+(c.registry?.routes?.length??0)+' | '+report.coverage.filter(r=>r.cell===c.id).length+' | '+gaps.filter(r=>r.cell===c.id).length+' | '+(report.findings||[]).filter(f=>f.cell===c.id).length+' | '+(c.overview?link(c.overview):'missing')+' |');
  lines.push('','## Coverage failures','',gaps.length+' explicit rows remain. Full selectors, measured copy, profile state, attempted UI paths and source anchors are in matrix.json.','',
    '| Cell / surface | Exact reason | Screenshot |','|---|---|---|');
  for(const r of gaps)lines.push('| '+escape(r.cell+' / '+r.surface)+' | '+escape(r.coverageReason||r.state?.error)+' | '+(r.screenshot?link(r.screenshot):'see cell overview')+' |');
  lines.push('','## Measured findings','',
    'Strict width/ink comparisons use no pixel allowance. Each case was repeated immediately in the same browser. Intentional scroll viewports retain explicit reasons and individual text bounds. Atlas rows retain real metrics, allocated cells, projected bounds and native atlas images.','',
    '| Case / surface / selector | VI / EN observed text | Required / available; axis | Screenshot / exact red replay |',
    '|---|---|---|---|');
  for(const f of report.findings||[])lines.push('| '+escape(f.id+' / '+f.cell+' / '+f.surface)+'<br>'+escape(f.selector)+' | '+escape(f.textByLocale?.vi||'[UNOBSERVED VI]')+'<br>'+escape(f.textByLocale?.en||'[UNOBSERVED EN]')+' | '+f.requiredWidth+' / '+f.availableWidth+'; '+escape(f.measurement?.axis)+' | '+link(f.screenshot)+'<br>`'+f.replay+'` |');
  if(report.reviewedFindings)lines.push('','## Retained NYBh findings','',
    report.reviewedFindings.count+' reviewed findings remain in '+link(report.reviewedFindings.file)+'. Their original source SHA is `'+report.reviewedFindings.sourceSha+'`; original matrix SHA-256 `'+report.reviewedFindings.originalSha256+'`. Screenshots and measurements are retained, and this historical snapshot is not a certificate for the current source.','',
    '`NYBH_FINDINGS='+shellQuote(path.resolve(evidenceDir,report.reviewedFindings.file))+' node --test tests/qa/nx132_l10n_overflow.test.mjs` produces one red named subtest per reviewed finding.');
  if(verification)lines.push('',verification.trim());
  lines.push('',validation.complete?'STATUS: GO':'STATUS: NO-GO: '+gaps.length+' coverage failures; '+validation.errors.length+' coverage/validation errors.');
  return lines.join('\n')+'\n';
}

// Idempotent teardown is shared by normal completion, errors and the signal
// handler. A failed close must still release the lease and close other owners.
export function createAuditCleanup({context,browser,server,release,error=()=>{}}) {
  let pending;
  return ()=>pending||=(async()=>{
    try {for(const [name,close]of [['context',context],['browser',browser],['server',server]])try{await close?.();}catch(e){error(name+': '+e.message);}}
    finally{release?.();}
  })();
}

const ROOT = path.resolve(fileURLToPath(new URL('../../../', import.meta.url)));
const sha = data => createHash('sha256').update(data).digest('hex');
const json = (file, value) => fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
const shellQuote = value => "'" + String(value).replaceAll("'", "'\\''") + "'";
const MIME = {'.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css',
  '.json':'application/json', '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg',
  '.webp':'image/webp', '.woff2':'font/woff2', '.wasm':'application/wasm', '.glb':'model/gltf-binary', '.ogg':'audio/ogg'};
const REGISTRY_READ = '\nexport function __nybhReadRegistry(){return {game, registered:[...apps.values()].map(a=>({id:a.id,title:a.title,solo:a.solo===true})), available:visiblePhoneApps().map(a=>({id:a.id,title:a.title,solo:a.solo===true}))};}\n';

async function audit(out, fixtureOnly) {
  if (process.platform !== 'darwin' || process.arch !== 'arm64') throw Error('Native arm64 macOS required');
  fs.mkdirSync(out, {recursive: true});
  if (fs.readdirSync(out).length) throw Error('--out must be empty; prior evidence is never overwritten');
  const started = Date.now(), report = {schema:'hp.nx132.overflow/1', sourceSha:execFileSync('git',['rev-parse','HEAD'],{cwd:ROOT,timeout:10000,encoding:'utf8'}).trim(),
    sourceHashes: {}, machine:{platform:process.platform,arch:process.arch,os:os.release(),cpu:os.cpus()[0]?.model,node:process.version},
    configuration:{fixtureOnly,headless:true,physicalPhone:false,desktopDpr1:'engineering configuration',
      screenshots:'CSS-pixel JPEG overviews/failures; native PNG atlas/cell readbacks',
      query:'?qa=1&v2=1&server=off&quality=lite&time=10:00&timefreeze=1&weather=clear',instrumentation:'Registry getter only; no source/CSS replacement or UI edits'},
    browser:{sessions:0}, cells:[], coverage:[], findings:[], errors:[], diagnostics:{pageErrors:[],consoleErrors:[],httpErrors:[],blocked:[]}};
  for (const file of ['js/phone/registry.js','js/jobs4/board.js','js/world_labels.js','js/i18n.js','tools/qa/mac/l10n_overflow.mjs'])
    report.sourceHashes[file] = sha(fs.readFileSync(path.join(ROOT,file)));
  let reviewed;
  if(process.env.NYBH_REVIEWED_FINDINGS){
    const file=path.resolve(process.env.NYBH_REVIEWED_FINDINGS);reviewed=JSON.parse(fs.readFileSync(file,'utf8'));
    if(reviewed.schema!==report.schema||!reviewed.findings?.length||reviewed.coverageCertificate!==false)throw Error('Expected an explicitly historical reviewed-findings snapshot');
    report.reviewedFindings={file:path.relative(out,file),sha256:sha(fs.readFileSync(file)),count:reviewed.findings.length,
      sourceSha:reviewed.sourceSha,originalSha256:reviewed.provenance.sourceSha256};
  }
  let browser, server, release, context, launching, interrupted = false;
  const profile = path.join(out, 'browser-tmp'); fs.mkdirSync(profile);
  const rawZip=createGzip({level:6}),rawFile=path.join(out,'measurements.jsonl.gz');
  const rawPipe=pipeline(rawZip,fs.createWriteStream(rawFile,{flags:'wx'}));let rawError;
  rawPipe.catch(error=>{rawError=error;});
  report.rawMeasurements={file:'measurements.jsonl.gz',encoding:'gzip JSON Lines; each row linked by rawMeasurementId and SHA-256',rows:0};
  const textPairs=new Map();
  json(path.join(out,'owned-process.json'),{pid:process.pid,ppid:process.ppid,cwd:process.cwd(),startedAt:new Date().toISOString()});
  const oldTemp = process.env.TMPDIR;
  const save = () => fs.writeFileSync(path.join(out,'matrix.json'), JSON.stringify(report) + '\n');
  const phase = (stage, detail = {}) => {console.log(JSON.stringify({stage,...detail}));save();};
  const close=createAuditCleanup({
    context:async()=>{await context?.close();context=null;},
    browser:async()=>{if(launching)browser=await launching.catch(()=>null);await browser?.close();browser=null;},
    server:async()=>{if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));server=null;}},
    release:()=>{release?.();release=null;report.browser.leaseReleased=true;save();},error:message=>report.errors.push('Cleanup '+message),
  });
  const signal = () => {interrupted = true; report.errors.push('Interrupted');void close().finally(save);};
  const deadline = setTimeout(signal, 7050000); deadline.unref();
  process.prependListener('SIGTERM',signal);process.prependListener('SIGINT',signal);
  const check = () => {if (interrupted) throw Error('Audit interrupted');};
  try {
    server = http.createServer((req,res) => {
      try {
        const u = new URL(req.url,'http://127.0.0.1'), name = decodeURIComponent(u.pathname);
        if (name === '/__nybh_fixture.html') {res.writeHead(200,{'content-type':'text/html'});res.end(FIXTURE_HTML);return;}
        const file = path.resolve(ROOT, '.' + (name === '/' ? '/index.html' : name));
        if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {res.writeHead(404);res.end('Not found');return;}
        // Refuse traversal and external asset mounts. Dependencies use the
        // supplied Playwright path, never a browser download or package install.
        if (!fs.realpathSync(file).startsWith(fs.realpathSync(ROOT) + path.sep)) {res.writeHead(403);res.end('Outside checkout');return;}
        res.writeHead(200,{'content-type':MIME[path.extname(file)]||'application/octet-stream','cache-control':'no-store'});
        if (name === '/js/phone/registry.js') res.end(fs.readFileSync(file,'utf8') + REGISTRY_READ);
        else {const stream=fs.createReadStream(file);stream.on('error',e=>res.destroy(e));res.on('close',()=>stream.destroy());stream.pipe(res);}
      } catch (error) {if (!res.headersSent) res.writeHead(500);res.end('Static server error');report.errors.push('Static server: '+error.message);}
    });
    server.requestTimeout=15000;server.headersTimeout=10000;server.timeout=30000;
    await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
    const origin = 'http://127.0.0.1:' + server.address().port; report.origin=origin;
    const {acquireGpu,gpuChromeArgs} = await import('../gpulock.mjs');
    const {PW_URL} = await import('../pw.mjs'), {chromium} = await import(PW_URL);
    const beforeSignals = Object.fromEntries(['SIGTERM','SIGINT'].map(s=>[s,new Set(process.listeners(s))]));
    phase('gpu-lease'); release=await acquireGpu('NX132 VI EN overflow audit',180000);
    if(interrupted){release();release=null;throw Error('Interrupted during GPU acquisition');}check();
    // gpulock has exit listeners; our signal handler closes the owned browser
    // before releasing, including on SIGTERM. Keep the helper's exit fallback.
    const helperSignals = Object.fromEntries(['SIGTERM','SIGINT'].map(s=>[s,process.listeners(s).filter(fn=>!beforeSignals[s].has(fn))]));
    for (const [s,list] of Object.entries(helperSignals)) for (const fn of list) process.removeListener(s,fn);
    report.browser.leaseHeld=true;
    const args=[...gpuChromeArgs(),'--use-angle=metal','--ignore-gpu-blocklist','--disable-background-networking',
      '--disable-component-update','--no-first-run','--no-default-browser-check','--disable-sync','--mute-audio',
      '--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'];
    if (args.some(a=>/swiftshader|llvmpipe|d3d11|disable-gpu/.test(a))) throw Error('Software/non-Metal arguments rejected');
    report.browser.args=[...new Set(args)];process.env.TMPDIR=profile;
    launching=chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:report.browser.args,timeout:90000});
    browser=await launching;check();
    report.browser.sessions++;report.browser.version=browser.version();
    const browserCdp=await browser.newBrowserCDPSession();
    report.browser.systemInfo=await browserCdp.send('SystemInfo.getInfo');await browserCdp.detach();
    const detectorSource=findTextOverflow.toString();
    async function newPage(view) {
      check();context=await browser.newContext({viewport:{width:view.width,height:view.height},deviceScaleFactor:view.dpr,
        hasTouch:view.width===390,isMobile:false,locale:'en-US',serviceWorkers:'block'});
      await context.route('**/*',route=>{
        const u=new URL(route.request().url());
        if (u.origin===origin || ['data:','blob:'].includes(u.protocol)) return route.continue();
        report.diagnostics.blocked.push({path:u.pathname,host:u.hostname});return route.abort('blockedbyclient');
      });
      if (context.routeWebSocket) await context.routeWebSocket('**/*',route=>route.close());
      const page=await context.newPage();page.setDefaultTimeout(30000);page.setDefaultNavigationTimeout(90000);
      page.on('pageerror',error=>report.diagnostics.pageErrors.push({cell:report.activeCell,message:error.message}));
      page.on('console',message=>{if(message.type()==='error')report.diagnostics.consoleErrors.push({cell:report.activeCell,message:message.text().slice(0,1000)});});
      page.on('response',response=>{if(response.status()>=400)report.diagnostics.httpErrors.push({cell:report.activeCell,status:response.status(),path:new URL(response.url()).pathname});});
      return page;
    }
    // Fixture and real captures deliberately share this one browser lifetime.
    phase('fixture');
    const fp=await newPage({width:390,height:844,dpr:3});
    await fp.goto(origin+'/__nybh_fixture.html');
    report.browser.renderer=await fp.evaluate(()=>{const c=document.createElement('canvas'),g=c.getContext('webgl2');if(!g)throw Error('WebGL2 unavailable');const d=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(d?d.UNMASKED_RENDERER_WEBGL:g.RENDERER);});
    if (!/ANGLE.*Metal/i.test(report.browser.renderer) || /swiftshader|llvmpipe|software/i.test(report.browser.renderer)) throw Error('Native ANGLE Metal renderer required: '+report.browser.renderer);
    const fixture=await fp.evaluate(source=>{const detect=(0,eval)('('+source+')');return {rows:detect(document.body,{measurementsOnly:true}),found:detect(document.body)};},detectorSource);
    const fixtureSelectors=[...new Set(fixture.found.map(f=>f.selector))];
    report.fixture={...fixture,pass:fixtureSelectors.length===1&&fixtureSelectors[0]==='#deliberate'&&!fixture.rows.some(row=>row.selector==='#closed-body')};
    await fp.screenshot({path:path.join(out,'fixture.jpg'),type:'jpeg',quality:65,scale:'css'});
    if (!report.fixture.pass) throw Error('Fixture must flag exactly #deliberate: '+JSON.stringify(fixtureSelectors));
    await context.close();context=null;
    if (fixtureOnly) {report.fixtureOnly=true;return report;}

    async function settle(page) {
      await page.evaluate(async()=>{
        await document.fonts.ready;
        await Promise.all(document.getAnimations().filter(a=>a.effect?.getTiming().iterations!==Infinity&&a.effect?.getComputedTiming().endTime<2000).map(a=>a.finished.catch(()=>{})));
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      });
    }
    async function waitForAppContent(page) {
      await page.waitForFunction(source=>{
        const ready=(0,eval)('('+source+')'),screen=document.querySelector('#phoneScreen');
        return !!screen&&ready({text:screen.innerText,elementCount:screen.querySelectorAll('*').length,
          busy:!!screen.querySelector('[aria-busy="true"],.v2k-skeleton')});
      },isLoadedAppContent.toString(),{timeout:45000});
    }
    async function capture(page,cell,surface,selectors,state={},representation='dom', supplied=null) {
      check();if (!cell.expected.includes(surface)) cell.expected.push(surface);
      await settle(page);
      const measured = supplied || await page.evaluate(({source,selectors})=>{
        const detect=(0,eval)('('+source+')'), roots=selectors.map(s=>document.querySelector(s));
        const missing=selectors.filter((_,i)=>!roots[i]);
        const modal=document.querySelector('dialog:modal');
        const occluded=selectors.filter((_,i)=>roots[i]&&modal&&!modal.contains(roots[i])&&!roots[i].contains(modal));
        const visibleRoots=roots.filter((root,i)=>root&&!occluded.includes(selectors[i]));
        const measurements=visibleRoots.flatMap(root=>detect(root,{measurementsOnly:true}));
        const accessible=visibleRoots.flatMap(root=>[root,...root.querySelectorAll('[aria-label],[aria-labelledby],[title],input[placeholder],img[alt]')])
          .filter(el=>el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden').map(el=>({selector:el.id?'#'+el.id:el.localName,
            label:el.getAttribute('aria-label'),labelledby:el.getAttribute('aria-labelledby'),title:el.getAttribute('title'),placeholder:el.getAttribute('placeholder'),alt:el.getAttribute('alt')}))
          .filter(a=>a.label||a.labelledby||a.title||a.placeholder||a.alt);
        const scrollPositions=visibleRoots.flatMap(root=>[root,...root.querySelectorAll('*')]).filter(el=>{
          const c=getComputedStyle(el);return el.clientWidth>0&&el.clientHeight>0&&(/auto|scroll/.test(c.overflowY)&&el.scrollHeight>el.clientHeight||/auto|scroll/.test(c.overflowX)&&el.scrollWidth>el.clientWidth);
        }).map(el=>({tag:el.tagName,id:el.id,top:el.scrollTop,left:el.scrollLeft,width:el.clientWidth,height:el.clientHeight,scrollWidth:el.scrollWidth,scrollHeight:el.scrollHeight}));
        return {elements:visibleRoots.reduce((n,r)=>n+1+r.querySelectorAll('*').length,0),measurements,accessible,missing,occluded,scrollPositions};
      },{source:detectorSource,selectors});
      const defects=findTextOverflow(measured.measurements);
      const rawMeasurementId='M'+String(++report.rawMeasurements.rows).padStart(6,'0');
      const rawLine=JSON.stringify({id:rawMeasurementId,cell:cell.id,surface,measurements:measured.measurements})+'\n';
      if(rawError)throw rawError;if(!rawZip.write(rawLine))await once(rawZip,'drain');
      const baseSurface=surface.replace(/\/scroll-\d+-\d+$/,'');
      for(const m of measured.measurements){
        const key=cell.viewport.width+'|'+baseSurface+'|'+m.textId;
        const pair=textPairs.get(key)||{},texts=pair[cell.locale]||=new Map(),packets=texts.get(m.text)||new Set();
        packets.add(rawMeasurementId);texts.set(m.text,packets);textPairs.set(key,pair);
      }
      const loadedContent=[...new Set(measured.measurements.map(r=>r.text))];
      const appReady=!surface.startsWith('phone:')||isLoadedAppContent({text:loadedContent.join(' '),elementCount:measured.elements});
      const factProbe=state.requiredFacts?probeRenderedFacts(state.requiredFacts,cell.locale,measured.measurements):null;
      const row={cell:cell.id,surface,locale:cell.locale,viewport:cell.viewport,representation,selectors,state,
        status:!measured.missing?.length&&!measured.occluded?.length&&measured.measurements.length&&appReady&&(!factProbe||factProbe.complete)?'measured':'coverage-failure',
        ...(!appReady?{coverageReason:'Visible production content is still pending; measurements are partial, not loaded coverage'}:{}),
        elements:measured.elements,loadedContent,accessibleLabels:measured.accessible||[],scrollPositions:measured.scrollPositions||[],
        scrollViewports:[...new Map(measured.measurements.filter(r=>r.scrollReason).map(r=>[JSON.stringify(r.scrollViewport||r.selector),{selector:r.scrollViewport||r.selector,reason:r.scrollReason}])).values()],
        rawMeasurementId,rawSha256:sha(rawLine),measurementCount:measured.measurements.length,
        checks:{strictWidthComparisons:measured.measurements.length,defects:defects.length,
          atlasFontsReady:representation==='canvas-atlas'?measured.measurements.every(m=>m.atlasStats?.fontLoaded):null},missing:measured.missing||[],occluded:measured.occluded||[]};
      if(row.occluded.length)row.coverageReason='A native modal dialog occludes the requested surface; text behind its top layer is not visible coverage';
      if(!appReady&&loadedContent.some(t=>t==='Opening the story…'||t==='Đang mở truyện…')){
        row.state={...state,storyActivation:cell.storyActivation};
        row.coverageReason='Expanded production story still displays pending copy after the normal notebook navigation attempt. phone/quests.js story() requires the production mountStory port installed by ui/story3.js createStoryUI. Activation outcome and the actual observed copy are retained in this row; no QA function replaces the missing owner.';
      }
      if(factProbe){
        row.state={...state,factProbe};
        if(!factProbe.complete)row.coverageReason='Normal Sổ entry opened and its real .so16-prose text was measured; requested facts[] has no matching visible text node. js/v2/so_view.js renderDetail reads row.body/brief or authored value.body, never facts[]. Profile entry confirmation cannot change that consumer.';
      }
      report.coverage.push(row);
      if(defects.length){
        const idFor=defect=>{
          const canonicalSurface=representation==='canvas-atlas'?'world-label:'+defect.textId:surface.split('/')[0];
          return 'NYBH-'+sha(cell.id+'|'+canonicalSurface+'|'+defect.textId+'|'+defect.text+'|'+defect.kind+'|'+defect.clipSelector+'|'+defect.requiredWidth+'|'+defect.availableWidth).slice(0,12);
        };
        // One canonical image per newly observed case. Repeated observations
        // retain their own state and measurements without redundant images.
        const needsShot=defects.some(d=>!report.findings.some(f=>f.id===idFor(d)));
        const shot=needsShot?'failure-'+sha(cell.id+'|'+surface+'|'+JSON.stringify(state)).slice(0,14)+'.jpg':null;
        if(shot)await page.screenshot({path:path.join(out,shot),type:'jpeg',quality:68,scale:'css'});
        // Repeat only the failing case immediately, before any navigation or
        // context change. No second full matrix or second browser is launched.
        await settle(page);
        let repeat;
        if (representation==='canvas-atlas') repeat=await worldRows(page,cell,state.labelId);
        else repeat=await page.evaluate(({source,selectors})=>{const detect=(0,eval)('('+source+')');return selectors.flatMap(s=>{const root=document.querySelector(s);return root?detect(root):[];});},{source:detectorSource,selectors});
        const again=representation==='canvas-atlas'?findTextOverflow(repeat.measurements):repeat;
        for(const defect of defects){
          const id=idFor(defect);
          const confirmed=again.some(d=>d.textId===defect.textId&&d.kind===defect.kind&&d.text===defect.text&&d.requiredWidth===defect.requiredWidth&&d.availableWidth===defect.availableWidth);
          const previous=report.findings.find(f=>f.id===id);
          if(previous){previous.observations.push({surface,state,...(shot?{screenshot:shot}:{}),confirmed});previous.confirmed&&=confirmed;continue;}
          report.findings.push({id,cell:cell.id,surface,locale:cell.locale,viewport:cell.viewport,representation,
            selector:defect.selector,text:defect.text,requiredWidth:defect.requiredWidth,availableWidth:defect.availableWidth,
            screenshot:shot,confirmed,measurement:defect,repeat:again.find(d=>d.textId===defect.textId)||null,observations:[{surface,state,screenshot:shot,confirmed}],
            replay:'NYBH_FINDINGS='+shellQuote(path.join(out,'matrix.json'))+' node --test --test-name-pattern='+shellQuote('^NYBH_FINDING '+id+' ')+' tests/qa/nx132_l10n_overflow.test.mjs'});
        }
      }
      save();return row;
    }
    async function scrollCapture(page,cell,surface,selector,state={}) {
      await settle(page);
      await page.locator(selector).evaluate(root=>{
        for(const el of [root,...root.querySelectorAll('*')]){
          const c=getComputedStyle(el);if(/auto|scroll/.test(c.overflowY+c.overflowX))el.scrollTo({top:0,left:0,behavior:'instant'});
        }
      });
      const initial=await capture(page,cell,surface,[selector],state),scrolls=initial.scrollPositions;
      // Resolve each owner by its document order at every step; don't add QA
      // attributes or change styles. Each horizontal slice of each vertical
      // viewport is visited, using positions captured WITH the text metrics.
      for(let i=0;i<scrolls.length;i++) {
        let step=0,row=i===0?initial:await capture(page,cell,surface+'/scroll-'+i+'-0',[selector],state);
        const move=async position=>page.locator(selector).evaluate((root,{i,position})=>{
          const owners=[root,...root.querySelectorAll('*')].filter(el=>{const c=getComputedStyle(el);return el.clientWidth>0&&el.clientHeight>0&&(/auto|scroll/.test(c.overflowY)&&el.scrollHeight>el.clientHeight||/auto|scroll/.test(c.overflowX)&&el.scrollWidth>el.clientWidth);});
          const el=owners[i];if(!el)throw Error('Scroll owner disappeared');el.scrollTo({...position,behavior:'instant'});
        },{i,position});
        const visit=async(position,previous)=>{
          if(++step>250)throw Error('Scroll coverage exceeds bounded 250 pages: '+surface);
          await move(position);
          const next=await capture(page,cell,surface+'/scroll-'+i+'-'+step,[selector],{...state,scrollOwner:scrolls[i],previousViewport:previous,requestedPosition:position,step});
          const actual=next.scrollPositions[i];
          if(!actual||actual.top===previous.top&&actual.left===previous.left)throw Error('Native scroll did not advance: '+surface);
          return next;
        };
        for(;;){
          const vertical=row.scrollPositions[i];if(!vertical)throw Error('Measured scroll owner disappeared');
          let horizontal=row,target;
          while((target=nextScrollPosition(horizontal.scrollPositions[i],'x')))horizontal=await visit(target,horizontal.scrollPositions[i]);
          if(horizontal!==row)await move({top:vertical.top,left:0});
          target=nextScrollPosition(vertical,'y');if(!target)break;
          row=await visit(target,vertical);
        }
        await move({top:0,left:0});
      }
    }
    async function expandPhoneDetails(page,cell,app,surface) {
      const visited=new Set();
      for(let index=0;index<128;index++){
        const summaries=page.locator('#phone details > summary');let control=null;
        for(let i=0;i<await summaries.count();i++)if(!visited.has(i)&&await summaries.nth(i).isVisible()&&
          await summaries.nth(i).evaluate(s=>!s.parentElement.open)){visited.add(i);control=summaries.nth(i);break;}
        if(!control)return;
        const label=await control.innerText();await control.scrollIntoViewIfNeeded();await control.click();
        const canMountStory=await page.evaluate(()=>typeof window.__nybhGame.mountStory==='function');
        if(canMountStory)await waitForAppContent(page);
        else await page.waitForFunction(()=>{
          // The tour's ordinary fetch can settle; the absent story integration
          // cannot. Capture retains its visible pending text as a failure.
          const progress=document.querySelector('#phone .u3-tour-progress');
          return !progress||!/Opening stamp book…|Đang mở sổ tem…/.test(progress.innerText);
        },null,{timeout:30000});
        await scrollCapture(page,cell,surface+'/expanded-'+index,'#phone',{app,summary:label,state:'Normal visible details/summary activation in this tab'});
        // Preserve the failed open state above, then close it with its summary
        // so an unreachable story does not obscure the other actual sections.
        if(!canMountStory&&await control.evaluate(s=>!!s.parentElement.querySelector('.u3-quest-story')))await control.click();
      }
      throw Error('More than 128 expandable sections: '+app);
    }
    async function worldRows(page,cell,labelId=null) {
      return page.evaluate(async({labelId})=>{
        const hp=window.__hp,{LANDMARKS}=await import('/js/landmarks.js'),rows=[];
        hp.scene.updateMatrixWorld(true);hp.camera.updateMatrixWorld(true);
        hp.scene.traverse(sprite=>{
          const d=sprite.userData;if(!d?.worldLabel||!d.labelEntry)return;
          const lm=LANDMARKS.find(l=>l.name.vi===d.labelText);if(labelId&&lm?.id!==labelId)return;
          const e=d.labelEntry,a=d.labelAtlas,ctx=a.canvas.getContext('2d');ctx.save();
          const stats=a.stats(),family=stats.font.slice(stats.font.indexOf('px')+3);ctx.font='600 '+e.size+'px '+family;
          const actual=ctx.measureText(e.text),inkWidth=actual.actualBoundingBoxLeft+actual.actualBoundingBoxRight;
          const required=Math.max(actual.width,Number.isFinite(inkWidth)?inkWidth:0);ctx.restore();
          const pos=sprite.getWorldPosition(new hp.THREE.Vector3()),scale=sprite.getWorldScale(new hp.THREE.Vector3());
          const center=pos.clone().project(hp.camera),right=new hp.THREE.Vector3().setFromMatrixColumn(hp.camera.matrixWorld,0),up=new hp.THREE.Vector3().setFromMatrixColumn(hp.camera.matrixWorld,1);
          const rotation=sprite.material.rotation||0,cos=Math.cos(rotation),sin=Math.sin(rotation),anchor=sprite.center;
          const corners=[[0,0],[1,0],[1,1],[0,1]].map(([u,v])=>{
            const x=(u-anchor.x)*scale.x,y=(v-anchor.y)*scale.y;
            return pos.clone().addScaledVector(right,x*cos-y*sin).addScaledVector(up,x*sin+y*cos).project(hp.camera);
          }).map(p=>({x:(p.x+1)*innerWidth/2,y:(1-p.y)*innerHeight/2,z:p.z}));
          rows.push({representation:'canvas-atlas',selector:'atlas:'+e.rect.x+','+e.rect.y+':'+(lm?.id||sprite.uuid),textId:lm?.id||d.labelText,
            text:e.text,visible:true,landmarkId:lm?.id||null,requiredWidth:required,availableWidth:e.rect.w-2*(e.padX+e.shadow+1),
            allocatedCell:{...e.rect},displayText:e.displayText,truncated:e.displayText!==e.text,
            metrics:{fontSize:e.size,advance:actual.width,actualBoundingBoxLeft:actual.actualBoundingBoxLeft,actualBoundingBoxRight:actual.actualBoundingBoxRight,
              actualBoundingBoxAscent:actual.actualBoundingBoxAscent,actualBoundingBoxDescent:actual.actualBoundingBoxDescent},
            projectedBounds:{left:Math.min(...corners.map(p=>p.x)),right:Math.max(...corners.map(p=>p.x)),top:Math.min(...corners.map(p=>p.y)),bottom:Math.max(...corners.map(p=>p.y)),center: {x:center.x,y:center.y,z:center.z},corners},
            spriteVisible:sprite.visible,spriteAnchor:{x:anchor.x,y:anchor.y},spriteRotation:rotation,atlasStats:stats});
        });
        return {elements:rows.length,measurements:rows,missing:labelId&&!rows.length?['atlas:'+labelId]:[]};
      },{labelId});
    }

    for(const view of [{width:390,height:844,dpr:3},{width:1920,height:1080,dpr:1}])for(const locale of ['vi','en']){
      const id=locale+'/'+view.width+'x'+view.height+'@'+view.dpr;
      const cell={id,locale,viewport:view,expected:[],fontsReady:false,registry:null};report.cells.push(cell);report.activeCell=id;
      phase('cell-start',{cell:id});
      const page=await newPage(view);
      try {
        await page.goto(origin+'/index.html'+report.configuration.query+'&lang='+locale,{waitUntil:'domcontentloaded'});
        await page.waitForFunction(()=>window.__hp?.renderer&&!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:480000,polling:1000});
        await page.evaluate(()=>{document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();const solo=document.getElementById('mpSolo');(solo&&!solo.disabled&&getComputedStyle(solo).display!=='none'?solo:document.getElementById('startBtn'))?.click();});
        await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:120000});
        await page.evaluate(async()=>{
          const registry=await import('/js/phone/registry.js'),{game}=registry.__nybhReadRegistry();
          await game.v2.whenV2Ready(game);window.__nybhGame=game;
        });
        // Onboarding is dismissed using its actual existing controls.
        if(await page.locator('.v2-origin-layer .v2-origin').count()){
          await page.locator('.v2-origin-footer > button').click();
          await page.locator('.v2-origin-layer').waitFor({state:'hidden',timeout:30000});
          // onChosen removes the picker BEFORE its awaited openStory import.
          // Wait for that actual next surface; a one-shot isVisible check races
          // the import and lets its dialog intercept the portrait control.
          const story=page.locator('#v2-story-scene');
          await story.waitFor({state:'visible',timeout:30000});
          await story.getByRole('button',{name:/^(Đóng|Close)$/}).click();
          await story.waitFor({state:'hidden',timeout:10000});
          cell.onboarding='Origin chosen and its asynchronous chapter-zero scene closed through the existing controls';
        }
        const rotateDismiss=page.locator('#rotateDismiss');
        if(await rotateDismiss.isVisible()){await rotateDismiss.click();cell.portraitPrompt='Existing Keep portrait control activated after onboarding';}
        await page.evaluate(async language=>{(await import('/js/i18n.js')).setLang(language);},locale);await settle(page);
        // Read the live registry after all V2 modules have registered.
        Object.assign(cell,await page.evaluate(async()=>{const {__nybhReadRegistry}=await import('/js/phone/registry.js'),r=__nybhReadRegistry();return {tier:__hp.tier,gpu:__hp.gpu,fontsReady:document.fonts.status==='loaded',hudLayout:document.body.dataset.hudLayout,
          runtimeViewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio,renderPixelRatio:__hp.renderer.getPixelRatio(),touchPoints:navigator.maxTouchPoints},
          fontChecks:['400 14px "Be Vietnam Pro"','600 32px "Be Vietnam Pro"'].map(font=>({font,loaded:document.fonts.check(font,'Ủy ban Nhà hát Lê Chân')})),
          registry:{registered:r.registered,available:r.available,unavailable:r.registered.filter(a=>!a.solo).map(a=>({...a,reason:'Online controller is unavailable in a fresh solo profile'}))},
          readinessHooks:{mountStory:typeof window.__nybhGame.mountStory,mountResidentGuide:typeof window.__nybhGame.mountResidentGuide},
          landmarks:(await import('/js/landmarks.js')).LANDMARKS.map(l=>({id:l.id,name:l.name})),
          catalogJobs:window.__nybhGame.i1Client.jobs.tables.jobs.rows.map(j=>({id:j.id,name:j.name,group:j.group}))};}));
        cell.registry.routes=[...cell.registry.available,...cell.registry.registered.filter(a=>a.solo&&!cell.registry.available.some(b=>b.id===a.id)).map(a=>({...a,compatibilityRoute:true}))];
        cell.expected=['hud/initial','hud/expanded','phone:home/initial',...cell.registry.routes.map(a=>'phone:'+a.id+'/initial'),...cell.catalogJobs.map(j=>'job-card:'+j.id),...cell.landmarks.map(l=>'world-label:'+l.id)];
        for(const app of cell.registry.unavailable){
          const surface='phone:'+app.id+'/initial';cell.expected.push(surface);
          const attempt=await page.evaluate(async appId=>{
            const registry=await import('/js/phone/registry.js');registry.openPhone();
            const opened=registry.openPhone(appId),screen=document.querySelector('#phoneScreen');
            return {opened,netPresent:!!window.__nybhGame.net,online:window.__nybhGame.net?.online===true,
              screenHidden:screen.hidden,launcherEntries:[...document.querySelectorAll('#phoneHome [data-app]')].map(e=>e.dataset.app),
              query:location.search,serverProfile:localStorage.getItem('hp3d.server'),
              gate:'registry solo() = !game.net.online; routes phoneRouteController rejects online-only tabs/controllers'};
          },app.id);
          if(attempt.opened){cell.registry.routes.push(app);continue;}
          const shot='unavailable-'+locale+'-'+view.width+'.jpg';
          if(!fs.existsSync(path.join(out,shot)))await page.screenshot({path:path.join(out,shot),type:'jpeg',quality:65,scale:'css'});
          report.coverage.push({cell:id,surface,locale,viewport:view,representation:'dom',selectors:['#phoneScreen'],
            status:'coverage-failure',elements:0,loadedContent:[],screenshot:shot,state:{app:app.id,mode:'solo',attempt,
              sourceAnchors:['js/phone/registry.js: solo, openPhone','js/phone/routes.js: phoneRouteController','js/server-config.js: resolveServer','js/net/net.js: goOnline, online getter']},
            coverageReason:'Public openPhone('+app.id+') returned false. Browser profile/query data selects a server but does not create game.net.online; online mode requires the normal account/join flow. No permitted profile-only fixture supplies that authority. No controller flag, network object or runtime hook was replaced.'});
        }
        await page.evaluate(async()=>{(await import('/js/phone/registry.js')).closePhone();});
        if(/swiftshader|llvmpipe|software/i.test(cell.gpu)||!/Apple|Metal/i.test(cell.gpu))throw Error('Real Apple GPU required: '+cell.gpu);
        cell.overview='overview-'+locale+'-'+view.width+'.jpg';await page.screenshot({path:path.join(out,cell.overview),type:'jpeg',quality:68,scale:'css'});
        await scrollCapture(page,cell,'hud/initial','#hud');
        const collapsed=page.locator('#hud .hud-toggle[aria-expanded="false"],#hud .hud-objective-fold[aria-expanded="false"]');
        for(let i=await collapsed.count()-1;i>=0;i--){const b=collapsed.nth(i);if(await b.isVisible())await b.click();}
        await scrollCapture(page,cell,'hud/expanded','#hud',{state:'existing HUD group controls expanded'});
        if(view.width===1920){
          cell.expected.push('hud/menu');await page.keyboard.press('Escape');
          await page.locator('#hud-pc-menu[open]').waitFor({state:'visible',timeout:10000});
          await scrollCapture(page,cell,'hud/menu','#hud-pc-menu',{state:'Existing desktop Escape menu opened'});
        }
        // Loading a legacy scene from the EXISTING V2 notebook installs the
        // production story mount. Do not manufacture game.mountStory or mount a
        // detached component. The notebook's real Open scene button owns this.
        const storySurface='phone:quests/story-activation';cell.expected.push(storySurface);
        cell.storyActivation={before:cell.readinessHooks.mountStory,
          controls:['#hud-pc-menu → Other activities','#v2-story-book details[data-group="s_tuan_dau_linh"] > summary',
            '#v2-story-book [data-quest-id="story.1.1"] button'],fixture:'Existing fresh solo profile; no story definition, clock, gameplay state or function changed'};
        try{
          if(view.width===1920){
            cell.storyActivation.step='Other activities';
            await page.locator('#hud-pc-menu[open]').waitFor({state:'visible',timeout:10000});
            await page.locator('#hud-pc-menu').getByRole('button',{name:locale==='en'?'Other activities':'Nhiệm vụ khác',exact:true}).click();
            await page.locator('#hud-pc-menu').waitFor({state:'hidden',timeout:10000});
          }else{
            // dot3q publishes this existing navigation port at start(). It is
            // the SAME openBook controller behind the desktop menu, not a QA
            // mount, a replacement callback or a forced hidden-button click.
            cell.storyActivation.controls[0]='game.openV2Book (production notebook navigation port)';
            cell.storyActivation.sourceAnchors=['js/dot3q.js: openBook, start'];
            await page.evaluate(async()=>{
              if(typeof window.__nybhGame.openV2Book!=='function')throw Error('Production notebook navigation port unavailable');
              await window.__nybhGame.openV2Book();
            });
          }
          cell.storyActivation.step='Story notebook';
          await page.locator('#v2-story-book').waitFor({state:'visible',timeout:45000});
          const group=page.locator('#v2-story-book details[data-group="s_tuan_dau_linh"]');
          if(await group.getAttribute('open')===null)await group.locator(':scope > summary').click();
          cell.storyActivation.step='Open scene story.1.1';
          const scene=page.locator('#v2-story-book [data-quest-id="story.1.1"] button');
          await scene.scrollIntoViewIfNeeded();await scene.click();
          await page.waitForFunction(()=>typeof window.__nybhGame.mountStory==='function',null,{timeout:45000});
          await waitForAppContent(page);
          cell.storyActivation.after=await page.evaluate(()=>typeof window.__nybhGame.mountStory);
          await scrollCapture(page,cell,storySurface,'#phone',{state:'Existing story notebook → First Week with Linh → Open scene',questId:'story.1.1'});
          Object.assign(cell.readinessHooks,await page.evaluate(()=>({mountStory:typeof window.__nybhGame.mountStory,mountResidentGuide:typeof window.__nybhGame.mountResidentGuide})));
        }catch(error){
          cell.storyActivation.error=error.message.split('\n')[0];
          cell.storyActivation.errorDetail=error.message.slice(0,4000);
          const shot='story-unavailable-'+locale+'-'+view.width+'.jpg';
          await page.screenshot({path:path.join(out,shot),type:'jpeg',quality:65,scale:'css'});
          report.coverage.push({cell:id,surface:storySurface,locale,viewport:view,representation:'dom',selectors:cell.storyActivation.controls,
            status:'coverage-failure',elements:0,loadedContent:[],state:cell.storyActivation,screenshot:shot,
            coverageReason:'Normal story notebook activation failed: '+cell.storyActivation.error});
          const menu=page.locator('#hud-pc-menu');
          if(await menu.isVisible())await menu.getByRole('button',{name:locale==='en'?'Close menu':'Đóng menu',exact:true}).click();
          const notebook=page.locator('#v2-story-book');
          if(await notebook.isVisible())await notebook.getByRole('button',{name:locale==='en'?'Close':'Đóng',exact:true}).click();
        }
        phase('story-activation',{cell:id,...cell.storyActivation});
        await page.evaluate(async()=>{(await import('/js/phone/registry.js')).closePhone();});
        // Opening the real legacy story registers its message controller.
        // Re-enumerate instead of freezing the startup registry at 30 entries.
        const afterNavigation=await page.evaluate(async()=>{
          const r=(await import('/js/phone/registry.js')).__nybhReadRegistry();return {registered:r.registered,available:r.available};
        });
        cell.registry.beforeNavigationRegistered=cell.registry.registered;
        Object.assign(cell.registry,afterNavigation);
        cell.registry.routes=[...cell.registry.available,...cell.registry.registered.filter(a=>a.solo&&!cell.registry.available.some(b=>b.id===a.id)).map(a=>({...a,compatibilityRoute:true}))];
        for(const app of cell.registry.routes)if(!cell.expected.includes('phone:'+app.id+'/initial'))cell.expected.push('phone:'+app.id+'/initial');
        await page.evaluate(async()=>{(await import('/js/phone/registry.js')).openPhone();});
        await scrollCapture(page,cell,'phone:home/initial','#phone');
        const weatherStates=await page.evaluate(async()=>[...(await import('/js/weather.js')).STATES]);
        for(const state of weatherStates){
          const surface='phone:home/weather-'+state;cell.expected.push(surface);
          await page.evaluate(state=>{if(!__hp.weather.force(state,true))throw Error('Weather QA force refused');},state);
          await page.waitForFunction(state=>__hp.weather.current?.state===state,state,{timeout:10000});
          await page.evaluate(async()=>{(await import('/js/phone/registry.js')).openPhone();});
          const weatherCopy=await page.evaluate(()=>({label:__hp.weather.current.label,hour:__hp.dayNight.hours}));
          await capture(page,cell,surface,['#phone'],{weather:state,...weatherCopy,source:'production weather.force/current and phone home renderer'});
        }
        const clearNight='phone:home/weather-clear-night';cell.expected.push(clearNight);
        await page.evaluate(()=>{__hp.setTime(20/24);__hp.weather.force('clear',true);});
        await page.waitForFunction(()=>__hp.dayNight.hours>=18&&__hp.weather.current?.state==='clear',null,{timeout:10000});
        await page.evaluate(async()=>{(await import('/js/phone/registry.js')).openPhone();});
        await capture(page,cell,clearNight,['#phone'],{weather:'clear',hour:20,source:'Existing QA setTime/force; actual night copy'});
        await page.evaluate(()=>{__hp.setTime(10/24);__hp.weather.force('clear',true);});
        // Seed only the disposable browser's real solo store so that long
        // authored Sổ detail can be reached through its ordinary tile buttons.
        cell.soloFixture=await page.evaluate(async()=>{
          const {solo,so}=window.__nybhGame.i1Client,at=Date.UTC(2026,10,12);
          const value=solo.store.get('hp3d.v2.so.v1')||{version:1,accounts:{}};
          const state=value.accounts.solo||{entries:{},evidence:{fishMaxG:{},missions:{}},toldStories:[],receipts:{},photoClaims:{}};
          let count=0;for(const row of so.content.catalog.rows){if(row.waiting)continue;state.entries[row.id]={id:row.id,page:row.page,state:'confirmed',seenAt:at,confirmedAt:at,...(row.page==='am_thuc'?{stamps:{tim:at,nem:at,hoc:at}}:{})};count++;}
          value.accounts.solo=state;solo.store.set('hp3d.v2.so.v1',value);const result=await so.refresh();if(!result.ok)throw Error('Solo Sổ fixture refused');
          const details=[];for(const page of ['cong_trinh','stories']){
            const candidates=await Promise.all(so.content.catalog.rows.filter(r=>r.page===page&&!r.waiting).map(async row=>{const authored=await so.content.authored(row);return {id:row.id,page,title:authored?.title||row.title,body:authored?.body||row.body,facts:authored?.facts||[]};}));
            details.push(...candidates.filter(r=>r.body).sort((a,b)=>Math.max(b.body.vi?.length||0,b.body.en?.length||0)-Math.max(a.body.vi?.length||0,a.body.en?.length||0)).slice(0,3));
          }
          return {scope:'ephemeral localStorage only; no online account, source, production storage or authority changes',confirmedEntries:count,details};
        });
        for(const detail of cell.soloFixture.details)cell.expected.push('so-detail:'+detail.id);
        for(const app of cell.registry.routes){
          phase('app',{cell:id,app:app.id});
          try {
          check();
          await page.evaluate(async id=>{if(!(await import('/js/phone/registry.js')).openPhone(id))throw Error('Registered app could not open: '+id);},app.id);
          if(app.id==='photo'){
            const photo=page.locator('.u3-photo4:not([hidden])');await photo.waitFor({state:'visible',timeout:45000});
            try {
              await scrollCapture(page,cell,'phone:photo/initial','.u3-photo4:not([hidden])',{app:'photo',state:'Production launcher automatically opens the real camera UI'});
              await photo.locator('[data-coach="photo.settings"]').click();
              await scrollCapture(page,cell,'phone:photo/options','.u3-photo4:not([hidden])',{app:'photo',state:'Existing Angle & frames control opened'});
              await page.keyboard.press('Escape');
              await photo.locator('.a4-photo-pose').click();
              await scrollCapture(page,cell,'phone:photo/poses','.u3-photo4:not([hidden])',{app:'photo',state:'Existing Pose control opened'});
              await page.keyboard.press('Escape');
              await photo.locator('.a4-photo-library').click();
              await scrollCapture(page,cell,'phone:photo/library','.u3-photo4:not([hidden])',{app:'photo',state:'Existing Library control opened; no capture or download'});
              await page.keyboard.press('Escape');
            }finally{if(await photo.count())await photo.locator('.a4-photo-top [data-coach="photo.back"]').click();}
            continue;
          }
          await waitForAppContent(page);
          const dataErrors=await page.locator('#phoneScreen [data-error]').count();if(dataErrors)throw Error('App content service failed: '+app.id);
          await scrollCapture(page,cell,'phone:'+app.id+'/initial','#phone',{app:app.id,mode:'solo',data:'live production service/catalog'});
          const full=page.locator('#phone button[data-detent="full"][aria-pressed="false"]');
          if(await full.count()&&await full.isVisible()){await full.click();await scrollCapture(page,cell,'phone:'+app.id+'/full','#phone',{app:app.id,state:'Existing Full tray control activated'});}
          await expandPhoneDetails(page,cell,app.id,'phone:'+app.id+'/initial');
          // Enumerate the actual tab/section controls after mount. Tabs are
          // activated through normal clicks; never remove hidden attributes.
          const tabs=await page.locator('#phone [role="tab"],#phone button[data-page],#phone button[data-job-filter]').evaluateAll(els=>els.filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').map((e,i)=>({index:i,id:e.id,text:e.textContent,role:e.getAttribute('role'),page:e.dataset.page,filter:e.dataset.jobFilter,tab:e.dataset.tab,disabled:e.disabled||e.getAttribute('aria-disabled')==='true'})));
          for(const tab of tabs){
            // A normal wallet link can navigate to a different app; Sổ hides
            // its index after opening a page. Re-enter through the public
            // registry before each branch, then activate the real control.
            await page.evaluate(async id=>{(await import('/js/phone/registry.js')).openPhone(id);},app.id);
            await waitForAppContent(page);
            await settle(page);
            const full=page.locator('#phone button[data-detent="full"][aria-pressed="false"]');if(await full.count()&&await full.isVisible())await full.click();
            const selector=tab.id?'#'+tab.id:tab.page?'#phone button[data-page="'+tab.page+'"]':tab.filter?'#phone button[data-job-filter="'+tab.filter+'"]':tab.tab?'#phone [role="tab"][data-tab="'+tab.tab+'"]':'#phone [role="tab"]';
            const control=tab.id||tab.page||tab.filter||tab.tab?page.locator(selector):page.locator(selector).nth(tab.index);
            if(!await control.count())throw Error('Tab disappeared: '+app.id+':'+tab.text);
            if(tab.disabled){await control.scrollIntoViewIfNeeded();await capture(page,cell,'phone:'+app.id+'/locked-tab-'+tab.index,[selector],{app:app.id,tab:tab.text,state:'Production control is disabled; visible locked copy measured'});continue;}
            await control.scrollIntoViewIfNeeded();await control.click();await settle(page);
            await scrollCapture(page,cell,'phone:'+app.id+'/tab-'+(tab.page||tab.filter||tab.index),'#phone',{app:app.id,tab:tab.text});
            await expandPhoneDetails(page,cell,app.id,'phone:'+app.id+'/tab-'+(tab.page||tab.filter||tab.index));
          }
          }catch(error){
            const shot='coverage-failure-'+locale+'-'+view.width+'-'+app.id+'.jpg';
            await page.screenshot({path:path.join(out,shot),type:'jpeg',quality:65,scale:'css',timeout:10000}).catch(()=>{});
            report.errors.push(id+': phone:'+app.id+': '+error.message.slice(0,4000));
            report.coverage.push({cell:id,surface:'phone:'+app.id+'/failure',status:'coverage-failure',selectors:['#phoneScreen'],elements:0,loadedContent:[],screenshot:shot,state:{error:error.message.split('\n')[0]}});save();
          }
        }
        for(const detail of cell.soloFixture.details){
          await page.evaluate(async detail=>{(await import('/js/phone/registry.js')).openPhone('so',{page:detail.page,entryId:detail.id});},detail);
          await page.locator('.so16-detail[data-detail-id="'+detail.id+'"] .so16-prose p').waitFor({state:'visible',timeout:30000});
          await page.waitForFunction(()=>!['Đang mở trang…','Opening the page…'].includes(document.querySelector('.so16-prose')?.textContent),null,{timeout:30000});
          await scrollCapture(page,cell,'so-detail:'+detail.id,'#phone',{entryId:detail.id,body:detail.body,facts:detail.facts,
            actualConsumer:'so_view.renderDetail authored body; facts are probed independently against the real detail text below'});
          if(detail.facts.length){
            const selector='.so16-detail[data-detail-id="'+detail.id+'"] .so16-prose';
            await page.locator(selector).scrollIntoViewIfNeeded();
            const row=await capture(page,cell,'so-facts:'+detail.id,[selector],{entryId:detail.id,requiredFacts:detail.facts,
              actualConsumer:'Observed production detail DOM; no fact markup or text is inserted by QA'});
            if(row.status!=='measured'){
              row.screenshot='facts-unrendered-'+locale+'-'+view.width+'-'+detail.id+'.jpg';
              await page.screenshot({path:path.join(out,row.screenshot),type:'jpeg',quality:65,scale:'css'});
            }
          }
        }
        // The current phone uses the production kit board. The Node contract
        // test separately calls renderBoard with this same canonical catalog.
        await page.evaluate(async()=>{
          const registry=await import('/js/phone/registry.js');registry.openPhone('jobs4');
        });
        await page.waitForFunction(()=>document.querySelector('#phone [data-job-filter="all"]')&&!document.querySelector('#phone .v2k-skeleton'),null,{timeout:45000});await settle(page);
        const allFilter=page.locator('#phone [data-job-filter="all"]');await allFilter.waitFor({state:'visible'});await allFilter.click();await settle(page);
        const jobIds=await page.locator('#phone [data-job-id]').evaluateAll(els=>[...new Set(els.map(e=>e.dataset.jobId))]);cell.jobIds=jobIds;
        for(const job of jobIds){
          const selector='#phone [data-job-id="'+job+'"]';
          await page.locator(selector).first().scrollIntoViewIfNeeded();
          await capture(page,cell,'job-card:'+job,[selector],{jobId:job,producer:'live jobs4 offers'});
        }
        if(!jobIds.length)report.errors.push('No real job cards: '+id);
        const missingJobs=cell.catalogJobs.filter(j=>!jobIds.includes(j.id));if(missingJobs.length)report.errors.push('Catalog jobs absent from live board '+id+': '+missingJobs.map(j=>j.id).join(','));
        await page.evaluate(async()=>{(await import('/js/phone/registry.js')).closePhone();});
        const world=await worldRows(page,cell);cell.worldLabels=world.measurements.length;
        await capture(page,cell,'world-labels/all',['canvas'],{view:'current production camera'},'canvas-atlas',world);
        for(const lm of cell.landmarks){
          const measured=await worldRows(page,cell,lm.id);
          await capture(page,cell,'world-label:'+lm.id,['atlas:'+lm.id],{labelId:lm.id,name:lm.name[locale]},'canvas-atlas',measured);
        }
        const atlas=await page.evaluate(()=>{let a;__hp.scene.traverse(s=>{if(s.userData?.labelAtlas)a=s.userData.labelAtlas;});return a?.canvas.toDataURL('image/png');});
        if(atlas){cell.atlasScreenshot='atlas-'+locale+'-'+view.width+'.png';fs.writeFileSync(path.join(out,cell.atlasScreenshot),Buffer.from(atlas.split(',')[1],'base64'));}
        for(const finding of report.findings.filter(f=>f.cell===id&&f.representation==='canvas-atlas')){
          const crop=await page.evaluate(({rect})=>{let atlas;__hp.scene.traverse(s=>{if(s.userData?.labelAtlas)atlas=s.userData.labelAtlas;});if(!atlas)throw Error('Atlas disappeared');const c=document.createElement('canvas');c.width=rect.w;c.height=rect.h;c.getContext('2d').drawImage(atlas.canvas,rect.x,rect.y,rect.w,rect.h,0,0,rect.w,rect.h);return c.toDataURL('image/png');},{rect:finding.measurement.allocatedCell});
          finding.projectedScreenshot=finding.screenshot;finding.screenshot='atlas-failure-'+finding.id+'.png';
          fs.writeFileSync(path.join(out,finding.screenshot),Buffer.from(crop.split(',')[1],'base64'));
        }
        cell.registry.finalRegistered=await page.evaluate(async()=>(await import('/js/phone/registry.js')).__nybhReadRegistry().registered);
        for(const app of cell.registry.finalRegistered)if(!cell.expected.includes('phone:'+app.id+'/initial')){
          const surface='phone:'+app.id+'/initial';cell.expected.push(surface);
          report.coverage.push({cell:id,surface,locale,viewport:view,representation:'dom',selectors:['#phoneScreen'],status:'coverage-failure',elements:0,loadedContent:[],
            state:{app:app.id,source:'Registry reread after every production UI route'},coverageReason:'Controller registered after the captured route inventory; it has no measured production surface in this run'});
        }
      }catch(error){cell.error=error.stack;report.errors.push(id+': '+error.message);await page.screenshot({path:path.join(out,'coverage-failure-'+locale+'-'+view.width+'.jpg'),type:'jpeg',quality:65,scale:'css',timeout:10000}).catch(()=>{});}
      finally {await context?.close();context=null;save();}
    }
    // Pair observed VI/EN text using stable surface/text-node IDs. The evidence
    // preserves locale-specific text even when the other locale has no match.
    for(const f of report.findings){
      const key=f.viewport.width+'|'+f.surface.replace(/\/scroll-\d+-\d+$/,'')+'|'+f.measurement.textId;
      const pair=textPairs.get(key)||{},texts={};for(const language of ['vi','en']){
        const candidates=[...(pair[language]?.keys()||[])];texts[language]=candidates.length===1?candidates[0]:null;
        if(candidates.length>1)(f.localePairCandidates||={})[language]=candidates;
        if(texts[language])(f.localePairEvidence||={})[language]=[...(pair[language].get(texts[language])||[])];
      }
      texts[f.locale]=f.text;f.textByLocale=texts;
      (f.localePairEvidence||={})[f.locale]=[...(pair[f.locale]?.get(f.text)||[])];
      for(const language of ['vi','en'])if(!texts[language]){
        const cell=report.cells.find(c=>c.locale===language&&c.viewport.width===f.viewport.width),surface='locale-counterpart:'+f.id;
        if(cell&&!cell.expected.includes(surface))cell.expected.push(surface);
        report.coverage.push({cell:cell?.id||language,locale:language,viewport:f.viewport,surface,representation:'dom',
          selectors:[f.selector],status:'coverage-failure',elements:0,loadedContent:[],screenshot:f.screenshot,
          state:{findingId:f.id,observedCell:f.cell,candidates:f.localePairCandidates?.[language]||[],
            source:'Only measured locale packets count; no authored/source reconstruction'},
          coverageReason:'No unique observed '+language+' counterpart for this text identity in the measured surface/state. This remains an explicit coverage gap; catalog/source reconstruction is not observed DOM evidence.'});
      }
    }
    // The reviewed transient is still an acceptance obligation even if that
    // event does not reoccur in this run. Preserve the absent locale honestly;
    // don't replace it with a catalog string or an unrelated current notice.
    for(const f of reviewed?.findings||[])for(const language of ['vi','en'])if(!f.textByLocale?.[language]){
      const cell=report.cells.find(c=>c.locale===language&&c.viewport.width===f.viewport.width),surface='reviewed-locale-counterpart:'+f.id;
      cell?.expected.push(surface);
      report.coverage.push({cell:cell?.id||language,locale:language,viewport:f.viewport,surface,representation:'dom',selectors:[f.selector],
        status:'coverage-failure',elements:0,loadedContent:[],screenshot:path.join(path.dirname(report.reviewedFindings.file),f.screenshot),
        state:{findingId:f.id,observedText:f.text,observedCell:f.cell,sourceSha:reviewed.sourceSha},
        coverageReason:'The reviewed notification has no observed '+language+' counterpart. Its producer is the real UTC/monotonic street schedule, and registry notices exist only in memory. No localStorage, IndexedDB or query consumer can replay that exact notification; source reconstruction or a direct notify/clock hook would not be production DOM coverage.'});
    }
    if(report.diagnostics.pageErrors.length)report.errors.push('Page/renderer exceptions: '+report.diagnostics.pageErrors.length);
    for(const e of report.diagnostics.consoleErrors.filter(e=>/WebGL.*(?:error|lost)|GL_INVALID|CONTEXT_LOST/i.test(e.message)))report.errors.push(e);
  }catch(error){report.errors.push(error.stack);}
  finally{
    await close();clearTimeout(deadline);process.removeListener('SIGTERM',signal);process.removeListener('SIGINT',signal);
    rawZip.end();await rawPipe.catch(error=>report.errors.push('Raw measurement stream: '+error.message));
    if(fs.existsSync(rawFile))report.rawMeasurements.sha256=sha(fs.readFileSync(rawFile));
    if(oldTemp===undefined)delete process.env.TMPDIR;else process.env.TMPDIR=oldTemp;
    report.finishedAt=new Date().toISOString();report.elapsedMs=Date.now()-started;
    report.validation=fixtureOnly?{complete:report.fixture?.pass===true&&!report.errors.length,errors:report.errors}:validateMatrix(report);
    report.auditResult=report.findings.length?'FAIL':report.validation.complete?'PASS':'INCOMPLETE';save();
    fs.writeFileSync(path.join(out,'NX132_REPORT.md'),renderAuditReport(report,{evidenceDir:out}));
    // Only this runner's temporary profile directory is removed after Chrome
    // has closed. All screenshots and measurements remain evidence.
    fs.rmSync(profile,{recursive:true,force:true});
    console.log(JSON.stringify({complete:report.validation.complete,auditResult:report.auditResult,findings:report.findings.length,cells:report.cells.length,coverage:report.coverage.length,errors:report.errors.length}));
  }
  return report;
}

if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  const args=process.argv.slice(2),at=args.indexOf('--out'),out=at>=0?args[at+1]:null;
  if(!out||args.some((a,i)=>i!==at+1&&!['--out','--fixture'].includes(a)))throw Error('Usage: node tools/qa/mac/l10n_overflow.mjs --out DIR [--fixture]');
  const report=await audit(path.resolve(out),args.includes('--fixture'));process.exitCode=report.validation.complete?0:1;
}
