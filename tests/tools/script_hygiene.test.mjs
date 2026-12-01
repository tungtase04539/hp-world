import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

// BEGIN RULE CORE (also exercised verbatim by the external mutation proof).
const ruleNames = ['sh_inline_comment_loop', 'sh_syntax', 'ps_count_unwrapped', 'grep_perl_flag', 'bare_wsl_bash'];
const scope = ['phaseD', 'tools', 'mac-kit', 'server/ops', 'advreview'];
const normalize = source => source.replace(/\r\n/g, '\n').normalize('NFC');
const lineHash = line => createHash('sha256').update(normalize(line), 'utf8').digest('hex');
function hitAt(source, index, detail) {
  const line = source.slice(0, index).split('\n').length;
  return { line, text: source.split('\n')[line - 1], ...(detail ? { detail } : {}) };
}
const uniqueLines = hits => [...new Map(hits.map(hit => [hit.line, hit])).values()];

// A small lexical mask, not a language parser. Keep offsets and newlines intact.
// Here-documents/strings are data; their generated scripts are outside this lint.
function lex(source, language) {
  const visible = source.split(''), code = source.split(''), strings = [], comments = [];
  const blank = (target, start, end) => {
    for (let at = start; at < end; at++) if (source[at] !== '\n') target[at] = ' ';
  };
  const hide = (start, end) => { blank(visible, start, end); blank(code, start, end); };
  const heredocs = [];
  let i = 0;
  while (i < source.length) {
    const c = source[i], next = source[i + 1];
    if (language === 'sh' && c === '\n' && heredocs.length) {
      i++;
      for (const { delimiter, tabs } of heredocs.splice(0)) {
        const start = i;
        while (i < source.length) {
          const end = source.indexOf('\n', i), stop = end < 0 ? source.length : end;
          const line = source.slice(i, stop);
          i = end < 0 ? source.length : end + 1;
          if ((tabs ? line.replace(/^\t+/, '') : line) === delimiter) break;
        }
        hide(start, i);
      }
      continue;
    }
    if (language === 'sh' && c === '<' && next === '<' && source[i + 2] !== '<') {
      const match = /^<<(-?)[ \t]*(?:'([^'\n]+)'|"([^"\n]+)"|\\?([A-Za-z_]\w*))/.exec(source.slice(i));
      if (match) heredocs.push({ delimiter: match[2] || match[3] || match[4], tabs: !!match[1] });
    }
    if (language === 'ps1' && c === '@' && /['"]/.test(next || '') &&
        /^[ \t]*\r?\n/.test(source.slice(i + 2))) {
      const rest = source.slice(i + 2), terminator = new RegExp(`(?:^|\\n)[ \\t]*${next}@`).exec(rest);
      const end = terminator ? i + 2 + terminator.index + terminator[0].length : source.length;
      blank(code, i, end);
      strings.push({ start: i, end, value: source.slice(i + 2, end) });
      i = end; continue;
    }
    const isHash = (language === 'ps1' || (language === 'sh' && source[i + 1] !== '!' &&
      (i === 0 || /[\s;|&()<>]/.test(source[i - 1])))) && c === '#';
    if (isHash || (language === 'mjs' && c === '/' && next === '/')) {
      const end = source.indexOf('\n', i), stop = end < 0 ? source.length : end;
      comments.push({ start: i, end: stop }); hide(i, stop); i = stop; continue;
    }
    if ((language === 'mjs' && c === '/' && next === '*') || (language === 'ps1' && c === '<' && next === '#')) {
      const marker = language === 'mjs' ? '*/' : '#>', end = source.indexOf(marker, i + 2);
      const stop = end < 0 ? source.length : end + 2;
      comments.push({ start: i, end: stop }); hide(i, stop); i = stop; continue;
    }
    if (language === 'mjs' && c === '/' && /(?:^|[=(:,[!&|?{};]|\b(?:return|throw|case|yield))\s*$/.test(source.slice(Math.max(0, i - 80), i))) {
      const start = i++; let inClass = false;
      while (i < source.length && source[i] !== '\n') {
        if (source[i] === '\\') { i += 2; continue; }
        if (source[i] === '[') inClass = true;
        if (source[i] === ']') inClass = false;
        if (source[i++] === '/' && !inClass) break;
      }
      while (/[a-z]/i.test(source[i] || '')) i++;
      hide(start, i); continue;
    }
    if (language === 'cmd' && (i === 0 || source[i - 1] === '\n')) {
      const end = source.indexOf('\n', i), stop = end < 0 ? source.length : end;
      if (/^\s*@?(?:rem(?:\s|$)|::)/i.test(source.slice(i, stop))) {
        hide(i, stop); i = stop; continue;
      }
    }
    if (c === '\\' && language !== 'ps1' && language !== 'cmd' || c === '`' && language === 'ps1') {
      blank(code, i, Math.min(i + 2, source.length)); i += 2; continue;
    }
    if (c === "'" || c === '"' || (c === '`' && language !== 'ps1' && language !== 'cmd')) {
      const start = i++, quote = c;
      while (i < source.length) {
        if ((language === 'ps1' && source[i] === '`') ||
            (language !== 'ps1' && language !== 'cmd' && source[i] === '\\' && (quote !== "'" || language === 'mjs'))) {
          i += 2; continue;
        }
        if (source[i] === quote) {
          if (language === 'ps1' && source[i + 1] === quote) { i += 2; continue; }
          i++; break;
        }
        i++;
      }
      const end = Math.min(i, source.length);
      blank(code, start, end);
      let value = source.slice(start + 1, end - (source[end - 1] === quote ? 1 : 0));
      if (language === 'mjs') value = value.replace(/\\([\\'"`nrt])/g,
        (_, escaped) => ({ n: '\n', r: '\r', t: '\t' }[escaped] || escaped));
      strings.push({ start, end, value }); continue;
    }
    i++;
  }
  return { visible: visible.join(''), code: code.join(''), strings, comments };
}

function sh_inline_comment_loop(source) {
  source = normalize(source);
  const mask = lex(source, 'sh'), hits = [];
  for (const { start, end } of mask.comments) {
    const lineStart = source.lastIndexOf('\n', start - 1) + 1;
    const prefix = mask.code.slice(lineStart, start);
    // A keyword must begin a command, rather than be an argument to echo.
    const openings = [];
    for (const token of prefix.matchAll(/(?:^\s*|[;&|]\s*)(do|then|done|fi)(?=\s|;|$)/g)) {
      if (token[1] === 'do' || token[1] === 'then') openings.push(token[1]);
      else if (openings.at(-1) === (token[1] === 'done' ? 'do' : 'then')) openings.pop();
    }
    // After #, apostrophes and further hashes are ordinary comment text.
    const suffix = source.slice(start + 1, end);
    if (openings.some(open => new RegExp(`(?:^|[;\\s])${open === 'do' ? 'done' : 'fi'}(?=[;\\s]|$)`).test(suffix))) {
      hits.push(hitAt(source, start));
    }
  }
  return uniqueLines(hits);
}

// Pure classification of a completed bash -n result. A timeout/spawn error fails
// closed. EOF errors attach to the last physical line for a hashable exception.
function sh_syntax(source, result) {
  if (result.status === 0 && !result.error) return [];
  source = normalize(source);
  const lines = source.split('\n');
  if (lines.at(-1) === '') lines.pop();
  const reported = /(?:\bline\s+|:)(\d+):/.exec(result.stderr || '');
  const line = Math.max(1, Math.min(Number(reported?.[1] || 1), lines.length));
  return [{ line, text: lines[line - 1] || '', detail: (result.stderr || result.error?.message || `bash exit ${result.status}`).trim() }];
}

// Conservative regex plus balanced parentheses: no dataflow/type inference.
// False negatives: $unknown.Count, aliases, dynamic/quoted member names, and
// obfuscated/backtick-split Count. @(...).Count and array variables stay valid.
function ps_count_unwrapped(source) {
  source = normalize(source);
  const { code } = lex(source, 'ps1'), stack = [], pairs = new Map(), hits = [];
  for (let i = 0; i < code.length; i++) {
    if (code[i] === '(') stack.push(i);
    else if (code[i] === ')' && stack.length) pairs.set(i, stack.pop());
  }
  for (const match of code.matchAll(/\)\s*\.\s*Count\b/gi)) {
    const open = pairs.get(match.index);
    if (open !== undefined && code[open - 1] !== '@') hits.push(hitAt(source, match.index));
  }
  return uniqueLines(hits);
}

// Tokenize literal command words, preserving their offsets. A quoted example is
// one argument, so echo "grep -P" is not mistaken for a grep invocation.
function commandSegments(source, language = 'sh', offset = 0) {
  const segments = [], nested = [];
  let tokens = [], boundary = '\n', i = 0;
  const flush = separator => { if (tokens.length) segments.push({ tokens, boundary }); tokens = []; boundary = separator; };
  while (i < source.length) {
    if (source[i] === '\n' || /[;|&(){}]/.test(source[i])) { flush(source[i++]); continue; }
    if (/\s/.test(source[i])) { i++; continue; }
    if ((source[i] === '\\' || language === 'ps1' && source[i] === '`') && source[i + 1] === '\n') { i += 2; continue; }
    const start = i; let value = '', quoted = false;
    while (i < source.length && !/[\s;|&(){}]/.test(source[i])) {
      const c = source[i];
      if (c === "'" || c === '"') {
        quoted = true; const quote = c; i++;
        while (i < source.length && source[i] !== quote) {
          if (quote === '"' && language === 'sh' && source.slice(i, i + 2) === '$(') {
            const inner = i + 2; let end = inner, depth = 1;
            while (end < source.length && depth) {
              if (source[end] === '(') depth++;
              if (source[end] === ')') depth--;
              if (depth) end++;
            }
            nested.push(...commandSegments(source.slice(inner, end), language, offset + inner));
            value += '$()'; i = Math.min(end + 1, source.length); continue;
          }
          if ((language === 'ps1' && source[i] === '`' || language !== 'ps1' && quote === '"' && source[i] === '\\') && i + 1 < source.length) i++;
          value += source[i++];
        }
        if (source[i] === quote) i++;
      } else if ((c === '\\' && language === 'sh' || c === '`' && language === 'ps1') && i + 1 < source.length) {
        value += source[i + 1]; i += 2;
      } else { value += c; i++; }
    }
    tokens.push({ value, start: start + offset, quoted });
  }
  flush('\n'); return [...segments, ...nested];
}

function commandStart(tokens) {
  let i = 0;
  if (/^\$[\w:]+$/.test(tokens[0]?.value || '') && tokens[1]?.value === '=') i = 2;
  while (i < tokens.length && (/^(?:!|if|while|until|then|do|exec|command|env|nohup|time)$/i.test(tokens[i].value) ||
    /^[A-Za-z_]\w*=/.test(tokens[i].value))) i++;
  return i;
}
const executable = value => value.replaceAll('\\', '/').split('/').at(-1).toLowerCase().replace(/\.exe$/, '');
function perlOption(tokens) {
  for (let i = 0; i < tokens.length; i++) {
    const value = tokens[i].value;
    if (value === '--') return false;
    if (value === '--perl-regexp') return true;
    if (/^-[A-Za-z]+$/.test(value)) {
      for (const flag of value.slice(1)) {
        if (flag === 'P') return true;
        // These options consume their following argument (or remaining chars).
        if ('efmABCdD'.includes(flag)) { if (value.endsWith(flag)) i++; break; }
      }
    } else if (/^--(?:regexp|file|max-count|after-context|before-context|context)$/.test(value)) i++;
  }
  return false;
}
function grepCommand(tokens) {
  let i = commandStart(tokens);
  if (executable(tokens[i]?.value || '') === 'git') {
    i++;
    while (tokens[i]?.value.startsWith('-')) {
      if (/^(?:-C|-c|--git-dir|--work-tree)$/.test(tokens[i].value)) i++;
      i++;
    }
  }
  return executable(tokens[i]?.value || '') === 'grep' && perlOption(tokens.slice(i + 1)) ? tokens[i] : null;
}

function argvTokens(mask, start, end) {
  const tokens = []; let field = start + 1, depth = 0;
  for (let i = field; i <= end; i++) {
    if (i === end || mask.code[i] === ',' && depth === 0) {
      const literal = mask.strings.find(string => string.start >= field && string.end <= i);
      if (literal && mask.code.slice(field, i).trim() === '') tokens.push({ value: literal.value, start: literal.start });
      else if (mask.visible.slice(field, i).trim()) tokens.push({ value: '<computed>', start: field });
      field = i + 1;
    } else if ('([{'.includes(mask.code[i])) depth++;
    else if (')]}'.includes(mask.code[i])) depth--;
  }
  return tokens;
}

function grep_perl_flag(source, extension = '.sh') {
  source = normalize(source);
  const language = extension === '.mjs' ? 'mjs' : extension === '.ps1' ? 'ps1' : 'sh';
  const mask = lex(source, language), hits = [];
  const inspect = tokens => { const command = grepCommand(tokens); if (command) hits.push(hitAt(source, command.start)); };
  if (language !== 'mjs') {
    for (const { tokens } of commandSegments(mask.visible, language)) inspect(tokens);
  } else {
    for (const string of mask.strings) {
      for (const { tokens } of commandSegments(string.value, 'sh', string.start + 1)) inspect(tokens);
    }
    const stack = [], byStart = new Map(mask.strings.map(string => [string.start, string]));
    for (let i = 0; i < mask.code.length; i++) {
      const string = byStart.get(i);
      if (string) stack.at(-1)?.tokens.push({ value: string.value, start: string.start, quoted: true });
      if (mask.code[i] === '[') stack.push({ start: i, tokens: [] });
      if (mask.code[i] === ']' && stack.length) {
        const array = stack.pop();
        // Preserve computed argument slots: -e patternVariable must not consume
        // a later literal -P just because the pattern is not a string literal.
        const candidate = /^(?:grep|git)$/.test(executable(array.tokens[0]?.value || ''));
        if (candidate) inspect(argvTokens(mask, array.start, i));
        // Also support spawn/execFile('grep', ['-P', ...]) without evaluation.
        const before = mask.code.slice(Math.max(0, array.start - 200), array.start);
        if (/\b(?:spawn|spawnSync|execFile|execFileSync)\s*\(\s*,\s*$/.test(before)) {
          const command = mask.strings.findLast(value => value.end <= array.start);
          if (command) inspect([{ value: command.value, start: command.start }, ...argvTokens(mask, array.start, i)]);
        }
      }
    }
  }
  // Computed commands/flags, string concatenation and nested template code are
  // intentionally not evaluated. This is a lint for literal command forms.
  return uniqueLines(hits);
}

function bare_wsl_bash(source, extension = '.ps1') {
  source = normalize(source);
  const language = /\.(?:cmd|bat)$/i.test(extension) ? 'cmd' : 'ps1';
  const { visible } = lex(source, language), prefixes = [], hits = [];
  let offset = 0;
  for (const line of visible.split('\n')) {
    const assignment = language === 'ps1'
      ? /^\s*\$env:PATH\s*=\s*(.*)$/i.exec(line)
      : /^\s*@?set\s+"?PATH=(.*)$/i.exec(line);
    const rhs = assignment?.[1] || '';
    const oldPath = language === 'ps1' ? /\$env:PATH\b/i.exec(rhs) : /%PATH%/i.exec(rhs);
    const gitBin = /(?:^|[\\/])Git[\\/]usr[\\/]bin[\\/]?(?=[;"']|$)/i.exec(rhs);
    if (gitBin && oldPath && gitBin.index < oldPath.index && !rhs.slice(0, gitBin.index).includes(';') &&
        rhs.slice(gitBin.index, oldPath.index).includes(';')) {
      prefixes.push(offset + line.indexOf(rhs) + oldPath.index + oldPath[0].length);
    }
    offset += line.length + 1;
  }
  for (const { tokens, boundary } of commandSegments(visible, language)) {
    const assigned = language === 'ps1' && /^\$[\w:]+=(Start-Process|bash(?:\.exe)?)$/i.exec(tokens[0]?.value || '');
    if (assigned) tokens[0] = { ...tokens[0], value: assigned[1], start: tokens[0].start + assigned[0].length - assigned[1].length };
    let i = commandStart(tokens);
    if (language === 'cmd' && /^@?call$/i.test(tokens[i]?.value || '')) i++;
    const value = (tokens[i]?.value || '').replace(/^@/, ''), lower = value.toLowerCase();
    let call;
    if (/^bash(?:\.exe)?$/i.test(value) && (!tokens[i].quoted || boundary === '&' || language === 'cmd')) call = tokens[i];
    if (lower === 'start-process') {
      const named = tokens.findIndex((token, index) => index > i && /^-FilePath$/i.test(token.value));
      const file = tokens[named >= 0 ? named + 1 : i + 1];
      if (/^bash(?:\.exe)?$/i.test(file?.value || '')) call = file;
    }
    if (language === 'cmd' && /^@?start$/i.test(value)) {
      const file = tokens[i + (tokens[i + 1]?.quoted ? 2 : 1)];
      if (/^bash(?:\.exe)?$/i.test(file?.value || '')) call = file;
    }
    if (call && !prefixes.some(prefix => prefix < call.start)) hits.push(hitAt(source, call.start));
  }
  // No control-flow proof: a literal preceding prepend is the documented escape
  // hatch. Indirect executable/PATH variables and computed launches need review.
  return uniqueLines(hits);
}

const allowKey = row => `${row.rule}\0${row.path}\0${row.line}\0${row.sha256}`;
function validateAllowlist(value) {
  if (value?.schema !== 'script-hygiene-allow/1' || !Array.isArray(value.rows)) throw new Error('Invalid allowlist schema');
  const seen = new Set();
  for (const row of value.rows) {
    if (!row || Object.keys(row).sort().join(',') !== 'line,path,reason,rule,sha256' || !ruleNames.includes(row.rule) ||
        typeof row.path !== 'string' || !scope.some(dir => row.path.startsWith(dir + '/')) || row.path.split('/').includes('..') ||
        !Number.isSafeInteger(row.line) || row.line < 1 || !/^[a-f0-9]{64}$/.test(row.sha256) ||
        typeof row.reason !== 'string' || row.reason.trim().length < 15) throw new Error('Invalid allowlist row');
    const key = allowKey(row);
    if (seen.has(key)) throw new Error('Duplicate allowlist row');
    seen.add(key);
  }
  return value.rows;
}
function applyAllowlist(hits, rows) {
  const byKey = new Map(rows.map(row => [allowKey(row), row])), used = new Set(), allowed = [], unallowed = [];
  for (const hit of hits) {
    const row = byKey.get(allowKey({ ...hit, sha256: lineHash(hit.text) }));
    if (row) { used.add(row); allowed.push(hit); } else unallowed.push(hit);
  }
  return { allowed, unallowed, stale: rows.filter(row => !used.has(row)) };
}
// END RULE CORE

// Syntax checking needs no startup files or unrelated inherited environment.
const bashEnv = { PATH: process.env.PATH || '', BASH_ENV: '', ENV: '', LC_ALL: 'C' };
function probeBash(command) {
  const result = spawnSync(command, ['--noprofile', '--norc', '-c', 'printf "%s\\n" "$BASH_VERSION"'],
    { encoding: 'utf8', timeout: 3000, env: bashEnv });
  return result.status === 0 && /^\d+\./.test(result.stdout || '')
    ? { command, version: result.stdout.trim(), major: Number(result.stdout.split('.')[0]) } : null;
}
const candidates = process.env.HP_BASH ? [process.env.HP_BASH]
  : ['/opt/homebrew/bin/bash', '/usr/local/bin/bash', 'bash'];
const bashProbes = candidates.map(probeBash).filter(Boolean);
const scanBash = bashProbes.find(bash => bash.major >= 4);
const fixtureBash = bashProbes[0] || probeBash('/bin/bash') || probeBash('bash');

// Synthetic Windows paths are script data, not host filesystem inputs to E10.
const fixtureWindowsPath = (...parts) => ['C:', ...parts].join('\\');
const fixtureGitBin = fixtureWindowsPath(['Program', 'Files'].join(' '), 'Git', 'usr', 'bin');
const fixtureShortGitBin = fixtureWindowsPath('Git', 'usr', 'bin');
const fixtureSystemBin = fixtureWindowsPath('Windows', 'System32');

const fixtures = [
  { rule: 'sh_inline_comment_loop', scan: sh_inline_comment_loop, cases: [
    ['loop swallowed', true, 'for x in a; do   # note; echo "$x"; done'],
    ['conditional swallowed', true, 'if true; then # note; echo ok; fi'],
    ['apostrophe and second hash in comment', true, "for x in a; do # don't # hide this; done"],
    ['quoted closer before real closer', true, 'for x in a; do # "done"; done'],
    ['argument count', false, 'for x in a; do echo $#; done'],
    ['parameter length', false, 'for x in a; do echo ${#a}; done'],
    ['quoted hashes', false, 'if true; then echo "#" \'#\'; fi'],
    ['escaped hash', false, 'for x in a; do echo \\#; done'],
    ['embedded word hash', false, 'for x in a; do echo a#b; done'],
    ['own line comment', false, 'for x in a; do\n  # note\n  echo "$x"\ndone'],
    ['comment after closer', false, 'if true; then :; fi # note'],
    ['closer mentioned after a complete conditional', false, 'if true; then :; fi # fi'],
    ['quoted whole example', false, 'printf \'for x in a; do # note; done\\n\''],
    ['here-document example', false, "cat <<'END'\nfor x in a; do # note; done\nEND"],
    ['interpreter line', false, '#!/bin/bash'],
  ] },
  { rule: 'ps_count_unwrapped', scan: ps_count_unwrapped, cases: [
    ['single result', true, '(Get-X).Count'],
    ['pipeline result', true, '$(Get-X | Where-Object { $_.Ready }).Count'],
    ['nested expression', true, '(Get-X -Name (Get-Y)).Count'],
    ['array subexpression', false, '@(Get-X).Count'],
    ['array pipeline', false, '@(Get-X | Where-Object { $_.Ready }).Count'],
    ['array variable', false, '$array = @(Get-X)\n$array.Count'],
    ['line comment', false, '# (Get-X).Count'],
    ['block comment', false, '<#\n(Get-X).Count\n#>'],
    ['quoted example', false, 'Write-Output "(Get-X).Count"'],
    ['here-string example', false, '@"\n(Get-X).Count\n"@'],
  ] },
  { rule: 'grep_perl_flag', scan: grep_perl_flag, cases: [
    ['plain flag', true, 'grep -P pattern file', '.sh'],
    ['combined flag', true, 'git grep -oP pattern', '.sh'],
    ['combined flag first', true, 'grep -Po pattern', '.sh'],
    ['git global option', true, 'git -C . grep -nP pattern', '.sh'],
    ['long flag', true, '& git grep --perl-regexp pattern', '.ps1'],
    ['command string', true, 'execSync("git grep -nP pattern");', '.mjs'],
    ['argv array', true, "spawnSync(['grep', file, '-P']);", '.mjs'],
    ['absolute executable argv', true, "spawnSync(['/usr/bin/grep', '-P', pattern]);", '.mjs'],
    ['multiline argv', true, "const args = ['git',\n 'grep', ...opts, '-oP', pattern];", '.mjs'],
    ['executable plus argv', true, "spawnSync('grep', ['-P', pattern]);", '.mjs'],
    ['variable pattern before flag', true, "spawnSync('grep', ['-e', pattern, '-P', file]);", '.mjs'],
    ['variable git directory', true, "const args = ['git', '-C', cwd, 'grep', '-P', pattern];", '.mjs'],
    ['command after regex', true, 'const re = /[\'"/]/g; execSync("grep -P pattern");', '.mjs'],
    ['command substitution', true, 'value="$(grep -P pattern file)"', '.sh'],
    ['parent PID', false, 'pgrep -P "$parent"', '.sh'],
    ['other search tool', false, 'rg -P pattern', '.sh'],
    ['portable flag', false, 'git grep -nE pattern', '.sh'],
    ['option terminator', false, 'grep -- -P file', '.sh'],
    ['pattern argument', false, "grep -e '-P' file", '.sh'],
    ['printed example', false, 'echo "grep -P pattern"', '.sh'],
    ['line comment', false, '# git grep -P pattern', '.ps1'],
    ['block comment', false, '/* execSync("grep -P pattern"); */', '.mjs'],
    ['comment inside argv', false, "const args = ['grep', /* '-P' */ '-E'];", '.mjs'],
    ['portable variable pattern', false, "const args = ['grep', '-e', pattern, '-E'];", '.mjs'],
    ['regex example', false, 'const re = /grep -P pattern/;', '.mjs'],
    ['here-document example', false, "cat <<'END'\ngrep -P pattern\nEND", '.sh'],
    ['quoted comment marker', true, "execSync('grep -P \"#pattern\" file');", '.mjs'],
  ] },
  { rule: 'bare_wsl_bash', scan: bare_wsl_bash, cases: [
    ['call operator', true, '& bash job.sh', '.ps1'],
    ['quoted executable', true, "& 'bash.exe' job.sh", '.ps1'],
    ['process positional', true, 'Start-Process bash -ArgumentList job.sh', '.ps1'],
    ['process named', true, "Start-Process -FilePath 'bash' -ArgumentList job.sh", '.ps1'],
    ['assigned process', true, '$process = Start-Process bash', '.ps1'],
    ['compact assigned process', true, '$process=Start-Process bash', '.ps1'],
    ['direct executable', true, 'bash.exe job.sh', '.ps1'],
    ['batch invocation', true, '@call bash job.sh', '.cmd'],
    ['batch start', true, 'start "" bash.exe job.sh', '.cmd'],
    ['late PATH', true, `& bash job.sh\n$env:PATH = "${fixtureGitBin};$env:PATH"`, '.ps1'],
    ['appended PATH', true, `$env:PATH += ";${fixtureGitBin}"\n& bash job.sh`, '.ps1'],
    ['Git directory is not first', true, `$env:PATH = "${fixtureSystemBin};${fixtureShortGitBin};$env:PATH"\n& bash job.sh`, '.ps1'],
    ['wrong bin subdirectory', true, `$env:PATH = "${fixtureShortGitBin}\\other;$env:PATH"\n& bash job.sh`, '.ps1'],
    ['commented PATH prefix', true, `# $env:PATH = "${fixtureShortGitBin};$env:PATH"\n& bash job.sh`, '.ps1'],
    ['full executable', false, `& "${fixtureGitBin}\\bash.exe" job.sh`, '.ps1'],
    ['full process path', false, `Start-Process -FilePath '${fixtureGitBin}\\bash.exe'`, '.ps1'],
    ['PATH prefix', false, `$env:PATH = "${fixtureGitBin};$env:PATH"\n& bash job.sh`, '.ps1'],
    ['PATH concatenation', false, `$env:PATH = '${fixtureShortGitBin};' + $env:PATH\nStart-Process bash`, '.ps1'],
    ['same line PATH prefix', false, `$env:PATH = "${fixtureShortGitBin};$env:PATH"; & bash job.sh`, '.ps1'],
    ['batch PATH prefix', false, `set "PATH=${fixtureGitBin};%PATH%"\nbash job.sh`, '.bat'],
    ['commented call', false, '# & bash job.sh', '.ps1'],
    ['quoted example', false, 'Write-Output "& bash job.sh"', '.ps1'],
    ['batch comment', false, 'rem bash job.sh', '.cmd'],
  ] },
];

for (const { rule, scan, cases } of fixtures) {
  test(`${rule}: known positive and negative fixtures`, async t => {
    for (const [name, bad, source, extension = '.sh'] of cases) {
      await t.test(name, () => assert.equal(scan(source, extension).length > 0, bad, source));
    }
  });
}

test('sh_syntax: known positive and negative fixtures with any available bash', async t => {
  assert.ok(fixtureBash, 'A bash executable is required for the syntax fixtures');
  t.diagnostic(`fixture bash: ${fixtureBash.command} ${fixtureBash.version}`);
  for (const [name, bad, source] of [
    ['broken loop', true, 'for x in a; do # swallowed; done\n'],
    ['missing fi', true, 'if true; then echo ok\n'],
    ['valid loop', false, 'for x in a; do echo "$x"; done\n'],
    ['valid conditional', false, 'if true; then echo "#"; fi\n'],
  ]) {
    await t.test(name, () => {
      const result = spawnSync(fixtureBash.command, ['--noprofile', '--norc', '-n'],
        { input: source, encoding: 'utf8', timeout: 20000, env: bashEnv });
      assert.equal(sh_syntax(source, result).length > 0, bad, source);
    });
  }
});

test('allowlist identity, normalization and stale-row enforcement', () => {
  const hit = { rule: 'grep_perl_flag', path: 'tools/example.sh', line: 2, text: 'grep -P a\u0301 file' };
  const row = { rule: hit.rule, path: hit.path, line: hit.line, sha256: lineHash(hit.text), reason: 'pre-existing; fixture for exact identity' };
  const rows = validateAllowlist({ schema: 'script-hygiene-allow/1', rows: [row] });
  assert.equal(lineHash('a\u0301\r\n'), lineHash('á\n'));
  assert.equal(applyAllowlist([hit], rows).allowed.length, 1);
  assert.equal(applyAllowlist([hit], rows).stale.length, 0);
  for (const changed of [{ ...hit, line: 3 }, { ...hit, text: hit.text + ' ' }, { ...hit, path: 'tools/moved.sh' }]) {
    const result = applyAllowlist([changed], rows);
    assert.equal(result.unallowed.length, 1);
    assert.equal(result.stale.length, 1);
  }
  assert.equal(applyAllowlist([], rows).stale.length, 1);
  assert.throws(() => validateAllowlist({ schema: 'script-hygiene-allow/1', rows: [{ ...row, reason: 'short' }] }));
  assert.throws(() => validateAllowlist({ schema: 'script-hygiene-allow/1', rows: [row, row] }));
  assert.throws(() => validateAllowlist({ schema: 'other', rows: [] }));
});

const repoRoot = fileURLToPath(new URL('../../', import.meta.url));
function syntaxFile(bash, file) {
  return new Promise(resolve => {
    execFile(bash.command, ['--noprofile', '--norc', '-n', '--', path.join(repoRoot, file)],
      { encoding: 'utf8', env: bashEnv, timeout: 20000, killSignal: 'SIGKILL', maxBuffer: 1 << 20 },
      (error, stdout, stderr) => resolve({ status: error ? (typeof error.code === 'number' ? error.code : null) : 0, error, stdout, stderr }));
  });
}
async function boundedMap(items, limit, work) {
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) { const index = cursor++; await work(items[index]); }
  }));
}

test('real repository: tracked scripts have no unallowlisted hygiene hits', { timeout: 290000 }, async t => {
  const started = performance.now();
  const listed = spawnSync('git', ['ls-files', '-z', '--', ...scope],
    { cwd: repoRoot, encoding: 'utf8', timeout: 10000, maxBuffer: 8 << 20 });
  assert.equal(listed.status, 0, listed.error?.message || listed.stderr);
  const files = listed.stdout.split('\0').filter(file => /\.(?:sh|ps1|mjs|cmd|bat)$/i.test(file));
  assert.ok(files.length > 0, 'Tracked scope must not be empty');
  assert.ok(files.every(file => !file.split('/').includes('node_modules')), 'Dependencies are outside the scan scope');
  const rows = validateAllowlist(JSON.parse(readFileSync(new URL('./script_hygiene.allow.json', import.meta.url), 'utf8')));
  const emptyCounts = () => Object.fromEntries(ruleNames.map(rule => [rule, { files: 0, hits: 0, allowed: 0, unallowed: 0 }]));
  const summary = {
    scope, trackedFiles: files.length, extensions: {}, rules: emptyCounts(),
    directories: Object.fromEntries(scope.map(dir => [dir, { files: 0, extensions: {}, rules: emptyCounts() }])),
    bash: scanBash ? `${scanBash.command} ${scanBash.version}` : null,
    syntaxConcurrency: 4, syntaxTimeoutMs: 20000,
  };
  const hits = [], shellFiles = [];
  const directoryOf = file => scope.find(dir => file.startsWith(dir + '/'));
  const addHits = (rule, file, found) => {
    summary.rules[rule].files++;
    summary.directories[directoryOf(file)].rules[rule].files++;
    hits.push(...found.map(hit => ({ rule, path: file, ...hit })));
  };
  for (const file of files) {
    const extension = path.extname(file).toLowerCase(), dir = summary.directories[directoryOf(file)];
    summary.extensions[extension] = (summary.extensions[extension] || 0) + 1;
    dir.files++; dir.extensions[extension] = (dir.extensions[extension] || 0) + 1;
    const source = readFileSync(path.join(repoRoot, file), 'utf8');
    if (extension === '.sh') {
      addHits('sh_inline_comment_loop', file, sh_inline_comment_loop(source));
      shellFiles.push({ file, source });
    }
    if (extension === '.ps1') addHits('ps_count_unwrapped', file, ps_count_unwrapped(source));
    if (['.sh', '.ps1', '.mjs'].includes(extension)) addHits('grep_perl_flag', file, grep_perl_flag(source, extension));
    if (['.ps1', '.cmd', '.bat'].includes(extension)) addHits('bare_wsl_bash', file, bare_wsl_bash(source, extension));
  }
  await t.test('sh_syntax: tracked scripts with bash >= 4', async syntaxTest => {
    if (!scanBash) {
      summary.rules.sh_syntax.skipped = true;
      syntaxTest.skip(`ENV: bash>=4 unavailable (checked ${candidates.join(', ')})`); return;
    }
    syntaxTest.diagnostic(`scan bash: ${summary.bash}`);
    await boundedMap(shellFiles, 4, async ({ file, source }) => addHits('sh_syntax', file, sh_syntax(source, await syntaxFile(scanBash, file))));
  });
  // Every row must match a hit; skipping R2 never silently exempts stale rows.
  const result = applyAllowlist(hits, rows);
  for (const [key, values] of [['hits', hits], ['allowed', result.allowed], ['unallowed', result.unallowed]]) {
    for (const hit of values) {
      summary.rules[hit.rule][key]++;
      summary.directories[directoryOf(hit.path)].rules[hit.rule][key]++;
    }
  }
  summary.allowlistRows = rows.length;
  summary.staleRows = result.stale.length;
  summary.runtimeMs = Number((performance.now() - started).toFixed(2));
  t.diagnostic(`SCRIPT_HYGIENE ${JSON.stringify(summary)}`);
  const diagnostics = [
    ...result.unallowed.map(hit => `${hit.rule} ${hit.path}:${hit.line} ${hit.text}${hit.detail ? `\n${hit.detail}` : ''}`),
    ...result.stale.map(row => `stale allowlist ${row.rule} ${row.path}:${row.line} ${row.reason}`),
  ];
  assert.equal(diagnostics.length, 0, diagnostics.join('\n'));
  assert.ok(summary.runtimeMs < 280000, `Scan runtime ${summary.runtimeMs}ms exceeds 280s`);
});
