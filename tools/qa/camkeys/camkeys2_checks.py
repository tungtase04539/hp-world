"""CAMKEYS2: serial file-level checks with bounded, owned temporary directories."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import tempfile
import time
import shutil

root = Path(__file__).resolve().parents[3]
parser = argparse.ArgumentParser()
parser.add_argument('--files', required=True)
parser.add_argument('--out', required=True)
parser.add_argument('--wait-selector')
parser.add_argument('--base', action='store_true')
args = parser.parse_args()
out = Path(args.out)
out.mkdir(parents=True, exist_ok=True)
if args.wait_selector:
    deadline = time.monotonic() + 5400
    while not any(line.startswith('TEST_SELECT pass=') for line in Path(args.wait_selector).read_text().splitlines()):
        if time.monotonic() > deadline:
            raise TimeoutError('selector completion marker')
        time.sleep(5)
files = json.loads(Path(args.files).read_text())
rows = []
for file in files:
    for mode in ['plain', 'preload']:
        command = ['timeout', '360', 'node']
        if mode == 'preload':
            command += ['--import', './tests/net/register.mjs']
        if args.base:
            command += ['--import', './tools/qa/camkeys/camkeys2_base.mjs']
        command += ['--test', file]
        name = file.replace('/', '__') + '.' + mode + '.log'
        started = time.monotonic()
        temp = tempfile.mkdtemp(prefix='checks-', dir='/Users/macstudio/hp-world-work/tmp/CAMKEYS2')
        env = {**os.environ, 'TMPDIR': temp, 'TMP': temp, 'TEMP': temp, 'HPW_NO_DEPLOY': '1'}
        if args.base:
            env['CAMKEYS2_BASE_ALL'] = '1'
        try:
            with (out / name).open('w') as log:
                result = subprocess.run(command, cwd=root, env=env, stdout=log, stderr=subprocess.STDOUT)
            row = {'file': file, 'mode': mode, 'code': result.returncode,
                   'seconds': round(time.monotonic() - started, 3), 'log': name, 'command': command}
            rows.append(row)
            (out / 'results.json').write_text(json.dumps(rows, indent=2) + '\n')
            print(json.dumps(row), flush=True)
        finally:
            shutil.rmtree(temp)
