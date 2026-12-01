import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// J11_ROOT lets the same assertions run against the immutable box baseline.
const root = process.env.J11_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const portrait = '#phone.phoneNative[data-phone-layout=portrait]';
const section = file => { const source = read(file), at = source.indexOf('/* J11'); return at < 0 ? '' : source.slice(at); };

test('F5: portrait map chips use a spaced scroll row with icons and a removable edge fade', () => {
  const css = section('css/map2.css');
  assert.ok(css.includes(portrait));
  assert.match(css, /#map2Filters\s*\{[^}]*display:flex[^}]*gap:var\(--space-2\)[^}]*overflow-x:auto[^}]*overflow-y:hidden[^}]*scroll-snap-type:x proximity/s);
  assert.match(css, /#map2Filters button\s*\{[^}]*flex:none[^}]*white-space:nowrap[^}]*height:40px/s);
  assert.match(css, /#map2Filters svg\s*\{[^}]*display:block[^}]*width:16px;height:16px/s);
  assert.match(css, /mask-image:linear-gradient\(90deg,#000 calc\(100% - 32px\),transparent\)/);
  assert.match(css, /#map2Filters\.at-end[^}]*mask-image:none/);
  assert.match(css, /#map2Filters button::before[^}]*inset:-2px 0;margin-block:-1px/);
  assert.match(css, /#map2Search\s*\{[^}]*height:44px/s);
  assert.match(read('js/map2/index.js'), /row\.scrollLeft\+row\.clientWidth>=row\.scrollWidth-1/);
});

test('F1: label exclusions are a guarded frame snapshot, never observed or measured per label', () => {
  const labels = read('js/map2/labels.js'), render = read('js/map2/render.js'), index = read('js/map2/index.js');
  assert.doesNotMatch(labels + render, /ResizeObserver|MutationObserver/);
  // The delivered snapshot also has pre-J11 canvas/sheet ResizeObservers in
  // dom.js/index.js. They are outside this fix; no new observer is permitted.
  const mapFiles = fs.readdirSync(path.join(root,'js/map2')).filter(f=>f.endsWith('.js'));
  const mapSource = mapFiles.map(f=>read('js/map2/'+f)).join('\n');
  assert.doesNotMatch(mapSource, /MutationObserver/);
  assert.equal([...mapSource.matchAll(/new ResizeObserver/g)].length, 2);
  assert.match(render, /if \(!large \|\| !document\.querySelector\('#phone\.phoneNative\[data-phone-layout=portrait\]:not\(\[hidden\]\)'\)\) return \[\];/);
  for (const id of ['map2Top','map2Filters','map2Actions','map2Sheet']) assert.ok(render.includes(id));
  assert.match(labels, /createLabelPlacer\(width,height,ppm,measure,exclusions=\[\]\)/);
  assert.doesNotMatch(labels, /getBoundingClientRect|getComputedStyle|document|portraitView|portraitBoxes/);
  assert.match(index, /createLabelPlacer\([^\n]*portraitLabelExclusions\(large\)\)/);
});

test('fishing has one outer scroll owner, compact gear spacing, and a 140px water minimum', () => {
  const css = section('css/ui3/act-hobby.css');
  assert.match(css, /body\.touch:not\(\.touch-pc\)/);
  assert.match(css, /\.act-body[^}]*overflow:auto/s);
  assert.match(css, /\.hobby-fish-grid\s*\{[^}]*overflow:visible/s);
  assert.match(css, /\.hobby-gear\[open\]>\*:not\(summary\)\s*\{[^}]*margin-top:0/s);
  assert.match(css, /\.hobby-playfield\s*\{[^}]*min-height:140px/s);
});

test('portrait scroll ends reserve footer space and half sheets show a fade cue', () => {
  const css = section('css/phone.css');
  assert.ok(css.includes(portrait));
  assert.match(css, /padding-bottom:[^;}]*(?:safe|phone)/);
  assert.match(css, /scroll-padding-bottom:/);
  assert.match(css, /phoneTrayFooter::before[^}]*linear-gradient/s);
  assert.match(section('css/phone-quests.css'), /data-detent=half[^}]*\.u3-tour-banner[^}]*height:/s);
});

// owner 21/11: bỏ nấc liếc. The idle stick moves above Half; captured gestures keep their own origin.
test('the portrait idle joystick stays above half and usable; live gestures retain their position', () => {
  const rule = read('css/phone.css').match(/body\.touch:not\(\.touch-pc\):has\(#phone\.phoneNative\[data-phone-layout=portrait\]\[data-detent=half\]:not\(\[hidden\]\)\) #touchControls #joystick\.idle\{([^}]+)\}/);
  assert.ok(rule);
  assert.match(rule[1], /top:calc\(var\(--phone-tray-top\) - \d+px\)/);
  assert.match(rule[1], /opacity:1/);
  assert.match(rule[1], /visibility:inherit/);
  assert.doesNotMatch(rule[1], /left:|pointer-events:|display:none/);
});

test('only the theme group restores a wider auto choice and equal-height labels', () => {
  const css = section('css/ui3/apps4.css');
  assert.ok(css.includes(portrait));
  assert.match(css, /\.a4-theme-choices[^}]*flex-wrap:nowrap/s);
  assert.match(css, /label:first-child[^}]*flex:2\.7/s);
  assert.match(css, /label>span[^}]*height:100%/s);
  assert.match(read('js/phone/settings4.js'), /modes\.classList\.add\('a4-theme-choices'\)/);
});

test('F6: finish changes both brand keys and clips the redundant live ready status', () => {
  const source = read('js/boot.js');
  const finish = source.slice(source.indexOf('function finish()'), source.indexOf('function armStart('));
  assert.match(finish, /hello\.dataset\.outCopy\s*=\s*'readyHello'/);
  assert.match(finish, /heading\.dataset\.outCopy\s*=\s*'readyTitle'/);
  assert.match(finish, /onLangChange\(paintReady\)/);
  assert.match(finish, /strings\.vi\[el\.dataset\.outCopy\]/);
  assert.doesNotMatch(finish, /Phố đã sẵn sàng|The city is ready/);
  assert.match(finish, /aria-live/);
  assert.match(finish, /clip:'rect\(0, 0, 0, 0\)'/);
  const brand=read('js/brand.js');
  assert.match(brand,/readyHello:'Chào bạn, mời vào phố'/);
  assert.match(brand,/readyHello:'Welcome, step into the city'/);
  assert.match(brand,/readyTitle:'Phố đã sẵn sàng'/);
  assert.match(brand,/readyTitle:'The city is ready'/);
});

test('appearance restores a saved pressed choice and explains the unchosen state without bypassing its gate', () => {
  const source = read('js/ui/appearance.js');
  assert.match(source, /valid\(saved\?\.gender\)[^\n]*chosen = true/);
  assert.match(source, /aria-pressed', String\(chosen && b\.dataset\.gender === gender\)/);
  assert.match(source, /Chọn một nhân vật để vào phố/);
  assert.match(source, /Choose a character to enter the city/);
  assert.match(source, /hint\.hidden\s*=\s*chosen/);
  assert.match(source, /ensureChosen\(resume\)[\s\S]*if \(chosen\) return true;[\s\S]*return false/);
});

test('touch coach copy wraps within two readable lines and retains a 44px close target', () => {
  const css = read('css/ui3/touch-fit.css');
  assert.match(css, /\.coach-copy/);assert.match(css, /#resident-coach p/);
  assert.match(css, /-webkit-line-clamp:\s*2/);
  assert.match(css, /white-space:\s*normal/);
  assert.match(css, /font-size:\s*14px/);
  assert.match(css, /height:\s*auto/);
  assert.match(css, /min-height:\s*44px/);
  assert.match(css, /width:\s*44px;\s*height:\s*44px/);
});

test('touch-fit loads immediately after lean-hud with the same deferred stylesheet contract', () => {
  assert.match(read('index.html'), /<link rel="stylesheet" href="css\/lean-hud\.css" data-game-css disabled>\s*<link rel="stylesheet" href="css\/ui3\/touch-fit\.css" data-game-css disabled>/);
});

test('every J11 CSS rule excludes the desktop HUD', t => {
  const followup = '/* F1bFUFU review: the layer panel scrolls, so fade its lower edge and keep rows whole. */';
  // Reviewed structural runs, not a list of permitted selectors. EOF is an
  // explicit boundary only for blocks that currently finish their stylesheet.
  // map2's followup is separately required; phone's G1 clock starts an independent
  // run. Unknown rules within a run are always checked, regardless of guard.
  const ownership = [
    { file: 'css/map2.css', blocks: [
      ['/* J11 — portrait controls leave a readable map between filters and place sheet. */', followup],
      [followup, 'EOF']
    ] },
    { file: 'css/phone.css', blocks: [['/* J11 — leave a clear scroll end above the detent footer and safe area. */', 'CLOCK']] },
    { file: 'css/phone-quests.css', blocks: [["/* J11 — keep the next stop's direction above the portrait half-sheet fade. */", 'EOF']] },
    { file: 'css/ui3/act-hobby.css', blocks: [['/* J11 — a single scroll owner on portrait; default gear and Cast fit together. */', 'EOF']] },
    { file: 'css/ui3/apps4.css', blocks: [['/* J11 — only the theme row needs the longer automatic label. */', 'EOF']] },
    { file: 'css/ui3/outgame.css', blocks: [['/* J11 — explain the required first choice without preselecting a character. */', 'EOF']] },
    { file: 'css/ui3/touch-fit.css', whole: true }
  ];

  for (const { file, blocks, whole } of ownership) {
    const source = read(file).replace(/\r\n?/g, '\n'), tokens = [], stack = [];
    const fail = (kind, detail, at = 0) => assert.fail(`J11 ${kind}: ${file}:${source.slice(0, at).split('\n').length}: ${detail}`);
    // A small fail-closed lexer for this test's CSS subset. Strings/comments are
    // atomic, so braces, commas and guard text inside them never become syntax.
    for (let i = 0; i < source.length;) {
      const start = i, c = source[i]; let kind = 'punct';
      if (/\s/.test(c)) { kind = 'space'; while (/\s/.test(source[++i] || '') && i < source.length) {} }
      else if (source.startsWith('/*', i)) {
        kind = 'comment'; const end = source.indexOf('*/', i + 2);
        if (end < 0) fail('syntax', 'unclosed comment', start); i = end + 2;
      } else if (c === '"' || c === "'") {
        kind = 'string'; i++;
        while (i < source.length && source[i] !== c) {
          if (source[i] === '\\') i += 2;
          else { if (source[i] === '\n') fail('syntax', 'newline in string', start); i++; }
        }
        if (i >= source.length) fail('syntax', 'unclosed string', start); i++;
      } else if (/[-_a-zA-Z]/.test(c)) {
        kind = 'ident'; i++; while (/[-_a-zA-Z0-9]/.test(source[i] || '') && i < source.length) i++;
      } else i++;
      const token = { kind, value: source.slice(start, i), start, end: i, index: tokens.length };
      tokens.push(token);
      if (kind !== 'punct') continue;
      if ('([{'.includes(c)) stack.push(token);
      if (')]}'.includes(c)) {
        const open = stack.pop();
        if (!open || '([{'.indexOf(open.value) !== ')]}'.indexOf(c)) fail('syntax', `unmatched ${c}`, start);
        open.close = token.index;
      }
    }
    if (stack.length) fail('syntax', `unclosed ${stack.at(-1).value}`, stack.at(-1).start);
    const noise = token => token.kind === 'space' || token.kind === 'comment';
    const significant = (a, b) => tokens.slice(a, b).filter(token => !noise(token));
    const raw = (a, b) => a < b ? source.slice(tokens[a].start, tokens[b - 1].end).trim() : '';
    const canonical = (a, b) => significant(a, b).map(token => token.value).join('');
    const split = (a, b, delimiter) => {
      const ranges = []; let start = a;
      for (let i = a; i < b; i++) {
        if (tokens[i].value === delimiter && tokens[i].kind === 'punct') { ranges.push([start, i]); start = i + 1; }
        else if (tokens[i].close !== undefined) i = tokens[i].close;
      }
      ranges.push([start, b]); return ranges;
    };
    const cssNodes = (a, b) => {
      const nodes = [];
      for (let i = a; i < b;) {
        if (tokens[i].kind === 'space') { i++; continue; }
        if (tokens[i].kind === 'comment') { nodes.push({ kind: 'comment', a: i, b: i + 1 }); i++; continue; }
        const start = i;
        while (i < b && !['{', ';'].includes(tokens[i].value)) {
          if (tokens[i].close !== undefined) i = tokens[i].close;
          i++;
        }
        if (i === b) fail('syntax', 'unclassified rule without block: ' + raw(start, b), tokens[start].start);
        const atRule = tokens[start].value === '@';
        if (tokens[i].value === ';') {
          if (!atRule) fail('syntax', 'unclassified statement: ' + raw(start, i), tokens[start].start);
          nodes.push({ kind: 'statement', a: start, h: i, b: i + 1 }); i++;
        } else {
          const end = tokens[i].close;
          nodes.push({ kind: atRule ? 'at' : 'rule', a: start, h: i, body: i + 1, end, b: end + 1 }); i = end + 1;
        }
      }
      return nodes;
    };
    const declarations = node => {
      for (let i = node.body; i < node.end; i++) {
        if (tokens[i].value === '{' && tokens[i].kind === 'punct') fail('syntax', 'nested style rule is unsupported', tokens[i].start);
      }
      for (const [a, b] of split(node.body, node.end, ';')) {
        const parts = significant(a, b); if (!parts.length) continue;
        if (parts[0].kind !== 'ident' || parts[1]?.value !== ':' || parts.length < 3)
          fail('syntax', 'unclassified declaration: ' + raw(a, b), parts[0].start);
      }
    };

    // Parse selector lists and compounds rather than searching selector text.
    // Only :is/:where contribute positive alternatives. :not can supply the
    // exact .touch-pc exclusion; :has and other negated text supply no guard.
    const selectorList = (a, b, relative = false) => split(a, b, ',').map(([start, end]) => {
      const compounds = [], links = []; let i = start;
      const skip = () => { while (i < end && noise(tokens[i])) i++; };
      skip(); const memberStart = i;
      if (relative && ['>', '+', '~'].includes(tokens[i]?.value)) { i++; skip(); }
      while (i < end) {
        const atoms = [];
        while (i < end && tokens[i].kind !== 'space' && !['>', '+', '~'].includes(tokens[i].value)) {
          const token = tokens[i], value = token.value;
          if (token.kind === 'comment') { i++; continue; }
          if (token.kind === 'ident' || value === '*') {
            if (atoms.length) fail('syntax', 'type must start its compound: ' + raw(start, end), token.start);
            atoms.push({ key: 'tag:' + value }); i++;
          }
          else if (value === '#' || value === '.') {
            const name = tokens[i + 1];
            if (name?.kind !== 'ident' || name.start !== token.end) fail('unsupported selector', raw(start, end), token.start);
            atoms.push({ key: (value === '#' ? 'id:' : 'class:') + name.value }); i += 2;
          } else if (value === '[') {
            const parts = significant(i + 1, token.close);
            const name = parts[0];
            if (name?.kind !== 'ident') fail('unsupported selector', raw(i, token.close + 1), token.start);
            let attrValue;
            if (parts.length > 1) {
              let pos = 1;
              if (['~', '|', '^', '$', '*'].includes(parts[pos].value)) pos++;
              const equal = parts[pos++], attr = parts[pos++], flag = parts[pos++];
              if (equal?.value !== '=' || !['ident', 'string'].includes(attr?.kind) ||
                  (pos > 4 && parts[1].end !== equal.start) ||
                  (flag && (flag.kind !== 'ident' || !['i', 's'].includes(flag.value) || flag.start === attr.end)) || pos < parts.length)
                fail('unsupported selector', raw(i, token.close + 1), token.start);
              if (parts[1].value === '=' && !flag) attrValue = attr.kind === 'string' ? attr.value.slice(1, -1) : attr.value;
            }
            atoms.push({ key: 'attr:' + name.value, attrValue }); i = token.close + 1;
          } else if (value === ':') {
            const double = tokens[i + 1]?.value === ':'; i += double ? 2 : 1;
            const name = tokens[i++];
            if (name?.kind !== 'ident') fail('unsupported selector', raw(start, end), token.start);
            let args;
            if (tokens[i]?.value === '(') {
              if (double || !['is', 'where', 'not', 'has'].includes(name.value)) fail('unsupported selector', ':' + name.value, token.start);
              args = selectorList(i + 1, tokens[i].close, name.value === 'has'); i = tokens[i].close + 1;
            } else {
              if (['is', 'where', 'not', 'has'].includes(name.value)) fail('syntax', 'missing function arguments: :' + name.value, token.start);
              const supported = double
                ? 'before after first-letter first-line marker selection backdrop placeholder file-selector-button -webkit-scrollbar -webkit-scrollbar-thumb -webkit-scrollbar-track -webkit-scrollbar-corner'
                : 'before after active any-link autofill checked default defined disabled empty enabled first-child first-of-type focus focus-visible focus-within fullscreen hover indeterminate invalid last-child last-of-type link only-child only-of-type open optional placeholder-shown read-only read-write required root scope target user-invalid user-valid valid visited';
              if (!supported.split(' ').includes(name.value)) fail('unsupported selector', ':' + name.value, token.start);
            }
            atoms.push({ pseudo: name.value, args });
          } else fail('unsupported selector', raw(start, end), token.start);
        }
        if (!atoms.length || atoms.filter(atom => atom.key?.startsWith('tag:')).length > 1) fail('syntax', 'invalid selector: ' + raw(start, end), tokens[start].start);
        compounds.push(atoms); skip();
        if (i < end) {
          let link = ' ';
          if (['>', '+', '~'].includes(tokens[i].value)) { link = tokens[i++].value; skip(); }
          if (i === end) fail('syntax', 'trailing combinator: ' + raw(start, end), tokens[start].start);
          links.push(link);
        }
      }
      if (!compounds.length) fail('syntax', 'empty selector-list member', tokens[start]?.start);
      return { compounds, links, text: raw(memberStart, end), at: tokens[memberStart].start };
    });
    const guarded = state => state.safe ||
      (state.keys.has('id:phone') && state.keys.has('class:phoneNative') && state.keys.has('portrait')) ||
      (state.keys.has('tag:body') && state.keys.has('class:touch') && state.keys.has('not:touch-pc'));
    const states = atoms => {
      let result = [{ keys: new Set(), safe: false }];
      for (const atom of atoms) {
        if (atom.key) for (const state of result) {
          state.keys.add(atom.key);
          if (atom.key === 'attr:data-phone-layout' && atom.attrValue === 'portrait') state.keys.add('portrait');
        }
        else if (atom.pseudo === 'not' && atom.args?.some(arg => arg.compounds.length === 1 && arg.compounds[0].length === 1 && arg.compounds[0][0].key === 'class:touch-pc'))
          for (const state of result) state.keys.add('not:touch-pc');
        else if (['is', 'where'].includes(atom.pseudo) && atom.args) {
          const choices = atom.args.flatMap(arg => arg.compounds.length === 1 ? states(arg.compounds[0]) : [{ keys: new Set(), safe: safeSelector(arg, guarded) }]);
          if (result.length * choices.length > 256) fail('unsupported selector', 'too many functional alternatives');
          result = result.flatMap(left => choices.map(right => ({ keys: new Set([...left.keys, ...right.keys]), safe: left.safe || right.safe })));
        }
      }
      return result;
    };
    const safeSelector = (selector, predicate) => {
      let safe = false;
      selector.compounds.forEach((atoms, i) => {
        // A sibling can leave the guarded subtree. Fail closed on that form.
        if (['+', '~'].includes(selector.links[i - 1])) safe = false;
        safe ||= states(atoms).every(predicate);
      });
      return safe;
    };
    const desktop = selector => selector.compounds.some(atoms => states(atoms).some(state => state.keys.has('tag:body') && state.keys.has('class:hud-pc')) || atoms.some(atom => atom.args?.some(desktop)));
    const keys = selector => new Set(selector.compounds.flatMap(atoms => atoms.flatMap(atom => atom.key ? [atom.key] : ['is', 'where'].includes(atom.pseudo) ? (atom.args || []).flatMap(arg => [...keys(arg)]) : [])));
    // Targets come from the subject compound, not from the ancestor guard.
    // This also prevents a shared `body`/`#phone` ancestor from claiming clocks.
    const targetKeys = selector => new Set(selector.compounds.at(-1).flatMap(atom => atom.key ? [atom.key] : ['is', 'where'].includes(atom.pseudo) ? (atom.args || []).flatMap(arg => [...targetKeys(arg)]) : []));
    const check = selector => {
      if (desktop(selector)) fail('desktop HUD', selector.text, selector.at);
      if (!safeSelector(selector, guarded)) fail('guard', selector.text, selector.at);
    };
    const rules = nodes => nodes.flatMap(node => {
      if (node.kind === 'comment') return [];
      if (node.kind === 'rule') {
        declarations(node); return selectorList(node.a, node.h);
      }
      const header = canonical(node.a, node.h), name = significant(node.a, node.h)[1]?.value;
      if (node.kind !== 'at') fail('unsupported at-rule', raw(node.a, node.h), tokens[node.a].start);
      if (['media', 'supports', 'container', 'layer'].includes(name)) {
        if (name !== 'layer' && significant(node.a, node.h).length <= 2) fail('syntax', 'empty @' + name + ' prelude', tokens[node.a].start);
        return rules(cssNodes(node.body, node.end));
      }
      if (name === 'keyframes' || name === '-webkit-keyframes') {
        const prelude = significant(node.a, node.h);
        if (prelude.length !== 3 || prelude[2].kind !== 'ident') fail('syntax', 'invalid keyframes name', tokens[node.a].start);
        const steps = cssNodes(node.body, node.end);
        if (!steps.length) fail('syntax', 'empty keyframes', tokens[node.a].start);
        for (const step of steps) {
          if (step.kind === 'comment') continue;
          if (step.kind !== 'rule' || !/^(?:from|to|(?:\d+(?:\.\d+)?|\.\d+)%)(?:,(?:from|to|(?:\d+(?:\.\d+)?|\.\d+)%))*$/.test(canonical(step.a, step.h))) fail('syntax', 'invalid keyframe step: ' + raw(step.a, step.h), tokens[step.a].start);
          declarations(step);
        }
        return []; // Keyframe steps are declarations, never element selectors.
      }
      fail('unsupported at-rule', header, tokens[node.a].start);
    });

    const nodes = cssNodes(0, tokens.length), inventory = [], ownedTargets = new Set();
    const marker = text => {
      const found = nodes.map((node, i) => node.kind === 'comment' && raw(node.a, node.b) === text ? i : -1).filter(i => i >= 0);
      if (found.length !== 1) fail('ownership', `start marker must occur once: ${text}`);
      return found[0];
    };
    let afterClock;
    const runs = whole ? [[0, nodes.length, 'whole stylesheet', 'EOF']] : blocks.map(([start, end]) => {
      const from = marker(start) + 1; let to = nodes.length;
      if (end === 'CLOCK') {
        to = nodes.findIndex((node, i) => i >= from && node.kind === 'rule' && canonical(node.a, node.h) === '[data-pho-clock-well]');
        if (to < 0) fail('ownership', 'missing independent clock boundary [data-pho-clock-well]');
        afterClock = to;
      } else if (end !== 'EOF') to = marker(end);
      if (to <= from) fail('ownership', `empty owned block: ${start}`);
      return [from, to, start, end];
    });
    for (const [from, to, start, end] of runs) {
      const selectors = rules(nodes.slice(from, to));
      if (!selectors.length) fail('ownership', `empty owned block: ${start}`);
      for (const selector of selectors) { check(selector); for (const key of targetKeys(selector)) ownedTargets.add(key); }
      inventory.push({ start, end, selectors: selectors.map(selector => ({ line: source.slice(0, selector.at).split('\n').length, selector: selector.text })) });
    }
    if (afterClock !== undefined) {
      for (const node of nodes.slice(afterClock)) if (node.kind === 'comment' && /^\/\* J11\b/.test(raw(node.a, node.b))) fail('ownership', 'unclassified J11 marker after clock boundary', tokens[node.a].start);
      for (const selector of rules(nodes.slice(afterClock))) {
        if ([...keys(selector)].some(key => ownedTargets.has(key))) check(selector);
        else if (!safeSelector(selector, state => state.keys.has('attr:data-pho-clock-well')))
          fail('ownership', 'unclassified rule after clock boundary: ' + selector.text, selector.at);
      }
    }
    t.diagnostic('J11_INVENTORY ' + JSON.stringify({ file, blocks: inventory }));
  }
});

test('F2: map labels stay click-through and rounded controls have no fit-only overlays', () => {
  const walk = dir => fs.readdirSync(path.join(root,dir),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(dir+'/'+e.name):e.name.endsWith('.css')?[dir+'/'+e.name]:[]);
  for (const file of walk('css')) {
    for (const [,selector,body] of read(file).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (selector.includes('.map2-label')) assert.doesNotMatch(body,/pointer-events:\s*auto/,file);
      if (selector.includes('::before') && /phoneNotice|hobby-primary|a4-theme-choices|appearanceChoice|lean-coach-close|resident\.later|map2Filters/.test(selector))
        assert.doesNotMatch(body,/inset:\s*0(?:[;}\s]|$)/,file);
    }
  }
  assert.match(read('css/map2.css'),/#map2Labels\s*\{[^}]*pointer-events:none/);
});

test('F3: touch coach occupies the top band with room for the left HUD and minimap', () => {
  const css=read('css/ui3/touch-fit.css');
  assert.match(css,/top:calc\(var\(--lean-top\) \+ 104px\)!important;bottom:auto!important/);
  assert.match(css,/left:64px!important;right:76px!important;width:auto!important/);
  assert.doesNotMatch(css,/bottom:max|top:auto/);
});

test('F3: awake HUD parks the coach pill below the expanded objective card', () => {
  const css=read('css/ui3/touch-fit.css');
  assert.match(css,/top:calc\(var\(--lean-top\) \+ 104px\)!important/);
  assert.doesNotMatch(css,/#hud-objective\.lean-near-turn/);
});

test('F4: only keyboard hints append a nonbreaking key suffix', () => {
  assert.match(read('js/coach/index.js'),/key&&!isTouch\(\)\?`\u00a0·\u00a0\$\{key\}`:''/);
});

test('ACT1: portrait coach has one fixed safe position across idle and awake HUD',()=>{
  const css=read('css/ui3/touch-fit.css').replace(/\/\*[\s\S]*?\*\//g,'');
  const positions=[...css.matchAll(/top:([^;]+)!important/g)].map(m=>m[1]);
  assert.deepEqual(positions,['calc(var(--lean-top) + 104px)']);
  assert.doesNotMatch(css,/transition:\s*top/);
  assert.doesNotMatch(css,/:has\(#hud:not\(\.lean-idle\)\)/);
});

test('F7: fishing bag occupies a full-width disclosure below the gear', () => {
  const css=section('css/ui3/act-hobby.css');
  assert.match(css,/\.hobby-fish-grid>\.hobby-sidebar\{flex-direction:column;gap:var\(--space-2\)/);
  assert.match(css,/\.hobby-sidebar>details\{width:100%\}/);
  assert.match(css,/\.hobby-bag summary\{min-height:44px[;}]/);
  assert.doesNotMatch(css,/\.hobby-gear\{flex:2/);
  assert.match(css,/\.act-hobby:has\(\.hobby-fish-grid\)\{height:min\(600px/);
  assert.match(css,/\.hobby-bag summary::after[^}]*border-right:2px solid currentColor/);
});

test('F8: half-sheet quest hero has 56px of image and an inset badge', () => {
  const css=section('css/phone-quests.css');
  assert.match(css,/data-detent=half[^}]*\.u3-tour-banner\{height:56px\}/);
  assert.match(css,/data-detent=half[^}]*\.u3-tour-badge\{top:var\(--space-2\)\}/);
});

test('F9: half-sheet scroll cue is a 32px soft fade', () => {
  assert.match(section('css/phone.css'),/phoneTrayFooter::before[^}]*top:-32px;height:var\(--space-8\);background:linear-gradient\(color-mix\(in srgb,var\(--bg\) 0%,transparent\),var\(--bg\)\)/);
});
