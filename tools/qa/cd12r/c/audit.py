"""Byte/scope audit for an unchanged-runtime CD12Rc diagnostic handoff."""
import argparse
import hashlib
import json
import re
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]


def sha(data):
    return hashlib.sha256(data).hexdigest()


def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT)


def audit(base, out):
    paths = git('diff', '--name-only', base).decode().splitlines()
    untracked = git('ls-files', '--others', '--exclude-standard').decode().splitlines()
    paths = sorted(set(paths + untracked))
    allowed = lambda p: p in ['js/traffic_control.js', 'tests/net/traffic_cd12c_ref42_stop.test.mjs',
                              'docs/CD12Rc_REPORT.md', 'KNOWLEDGE.md'] or (
        p.startswith('tools/qa/cd12r/c/') and '__pycache__' not in p and not p.endswith('.pyc')) or bool(
            re.fullmatch(r'tests/net/traffic_cd12r_c_[^/]+\.test\.mjs', p))
    old_knowledge = git('show', base + ':KNOWLEDGE.md')
    knowledge = (ROOT / 'KNOWLEDGE.md').read_bytes()
    append = knowledge[len(old_knowledge):]
    runtime = []
    preserved = []
    for entry in git('ls-tree', '-rz', base).split(b'\0'):
        if not entry:
            continue
        meta, raw_name = entry.split(b'\t')
        name = raw_name.decode()
        selected = name.startswith('js/') or (
            name.startswith('tests/') and Path(name).name.startswith('traffic') and
            name.endswith(('.test.mjs', '.test.js'))) or name.startswith((
                'tools/qa/cd12r/a/', 'tools/qa/cd12r/b/')) or name in (
                    'docs/CD12Ra_REPORT.md', 'docs/CD12Rb_REPORT.md')
        if not selected:
            continue
        before = git('cat-file', 'blob', meta.split()[2].decode())
        p = ROOT / name
        after_hash = sha(p.read_bytes()) if p.is_file() and not p.is_symlink() else None
        row = {'path': name, 'beforeSHA256': sha(before), 'afterSHA256': after_hash,
               'equal': sha(before) == after_hash}
        (runtime if name.startswith('js/') else preserved).append(row)
    changed = out / 'changed-files'
    if changed.exists():
        shutil.rmtree(changed)
    (changed / 'js').mkdir(parents=True)
    for name in paths:
        p = ROOT / name
        if p.is_file() and not p.is_symlink():
            q = changed / name
            q.parent.mkdir(parents=True, exist_ok=True)
            q.write_bytes(append if name == 'KNOWLEDGE.md' else p.read_bytes())
    (out / 'diff-stat.txt').write_bytes(git('diff', '--stat', base))
    (out / 'diff-name-status.txt').write_bytes(git('diff', '--name-status', base))
    result = {'base': base, 'paths': paths, 'scopePass': all(allowed(p) for p in paths),
              'noChangedSymlinks': all(not (ROOT / p).is_symlink() for p in paths),
              'runtimeAllEqual': all(r['equal'] for r in runtime), 'runtime': runtime,
              'preservedFilesEqual': all(r['equal'] for r in preserved), 'preservedFiles': preserved,
              'knowledgePrefixEqual': knowledge.startswith(old_knowledge),
              'knowledgeBaseBytes': len(old_knowledge), 'knowledgeBaseSHA256': sha(old_knowledge),
              'knowledgeAppendSHA256': sha(append),
              'knowledgeSections': len(re.findall(rb'^## CD12Rc \(', append, re.M)),
              'changedFileHashes': {p: sha((ROOT / p).read_bytes()) for p in paths}}
    result['pass'] = (result['scopePass'] and result['noChangedSymlinks'] and result['runtimeAllEqual']
                      and result['preservedFilesEqual'] and result['knowledgePrefixEqual']
                      and result['knowledgeSections'] == 1)
    (out / 'scope-source-audit.json').write_text(json.dumps(result, indent=2) + '\n')
    print(json.dumps({k: result[k] for k in ['pass', 'scopePass', 'runtimeAllEqual',
                                           'preservedFilesEqual', 'knowledgePrefixEqual', 'knowledgeSections']}))
    return result['pass']


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--base', required=True)
    p.add_argument('--out', type=Path, required=True)
    a = p.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
    raise SystemExit(0 if audit(a.base, a.out) else 1)
