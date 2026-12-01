"""Start both baseline streams, cap the frozen five-slot runner at four Nodes."""
import argparse, fcntl, json, os, signal, subprocess, time
from pathlib import Path

p = argparse.ArgumentParser()
p.add_argument('--timeout-min', type=float, default=170)
a = p.parse_args()
root = Path(__file__).resolve().parents[3]
out = Path('/work/evidence/e2b')
out.mkdir(parents=True, exist_ok=True)
slots = Path('/work/cd9-sim-slots')
slots.mkdir(exist_ok=True)
start = time.time()
(out / 'start.json').write_text(json.dumps({'started': start, 'deadline': start + a.timeout_min * 60,
    'base': subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=root, text=True).strip()}))
children = []
def launch(args, name):
    log = (out / (name + '.log')).open('w')
    proc = subprocess.Popen(args, cwd=root, stdout=log, stderr=subprocess.STDOUT, start_new_session=True)
    children.append((proc, log))
    return proc
def wait(proc):
    remaining = start + a.timeout_min * 60 - time.time()
    return proc.wait(timeout=max(.01, remaining))

# Reserve the extra CD9 slot; all later diagnostic jobs use the other four.
with (slots / '4').open('a+') as cap:
    fcntl.flock(cap, fcntl.LOCK_EX)
    (out / 'four-slot-cap.pid').write_text(str(os.getpid()))
    try:
        common = ['python3', 'tools/qa/cd10/run.py']
        h = launch(common + ['base-repro', '--kind', 'harness', '--cells', '3,25;1,25;1,10;3,10;1,22', '--workers', '4'], 'base-harness')
        w = launch(common + ['base-walk', '--kind', 'headline', '--cells', '15,3,3;15,1,1;15,3,2;15,1,2', '--walk-queues', '--workers', '4'], 'base-walk')
        assert wait(h) == 0
        q = launch(common + ['base-repro', '--kind', 'headline', '--cells', '15,3,3;15,1,1;15,3,2;15,1,2', '--workers', '4'], 'base-headline')
        assert wait(q) == 0
        assert wait(w) == 0
        subprocess.run(['python3', 'tools/qa/cd10/analyze.py', 'baselines'], cwd=root, check=True,
                       stdout=(out / 'baselines.log').open('w'), stderr=subprocess.STDOUT)
        (out / 'baseline-complete.json').write_text(json.dumps({'seconds': time.time() - start}))
        # Keep the four-process cap until explicitly stopped or the hard deadline.
        while time.time() < start + a.timeout_min * 60:
            time.sleep(min(30, max(0, start + a.timeout_min * 60 - time.time())))
    finally:
        for proc, log in children:
            if proc.poll() is None:
                os.killpg(proc.pid, signal.SIGTERM)
            log.close()
