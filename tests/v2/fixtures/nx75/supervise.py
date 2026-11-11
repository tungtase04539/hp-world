"""Linux fixture supervisor: subreap descendants before removing their scratch root."""
import ctypes
import errno
import json
import os
import pathlib
import shutil
import signal
import subprocess
import sys
import tempfile
import time


def require_host():
    requirement = ('NX75 supervisor requires Linux with readable /proc, '
                   'prctl(PR_SET_CHILD_SUBREAPER), and Python 3 (python3 on PATH)')
    try:
        if sys.version_info.major < 3 or sys.platform != 'linux':
            raise RuntimeError('unsupported platform/interpreter: ' + sys.platform)
        pathlib.Path('/proc/self/stat').read_text()
        pathlib.Path('/proc/self/environ').read_bytes()
        if os.getpid() not in processes():
            raise RuntimeError('/proc cannot enumerate the supervisor')
        libc = ctypes.CDLL(None, use_errno=True)
        if libc.prctl(36, 1, 0, 0, 0) != 0:
            raise OSError(ctypes.get_errno(), 'PR_SET_CHILD_SUBREAPER')
        enabled = ctypes.c_int()
        if libc.prctl(37, ctypes.byref(enabled), 0, 0, 0) != 0 or enabled.value != 1:
            raise RuntimeError('PR_GET_CHILD_SUBREAPER did not confirm adoption')
    except (OSError, AttributeError, RuntimeError) as exc:
        raise RuntimeError(requirement + '; ' + str(exc)) from exc


def read_text(name):
    try:
        return pathlib.Path(name).read_text().strip()
    except OSError:
        return None


def processes():
    rows = {}
    for entry in pathlib.Path('/proc').iterdir():
        if not entry.name.isdigit():
            continue
        try:
            stat = (entry / 'stat').read_text().rsplit(')', 1)[1].split()
            rows[int(entry.name)] = {'pid': int(entry.name), 'state': stat[0],
                'ppid': int(stat[1]), 'pgid': int(stat[2]), 'start': stat[19],
                'rss': int(stat[21]) * os.sysconf('SC_PAGE_SIZE')}
        except (OSError, ValueError, IndexError):
            pass
    return rows


def main():
    # Fail before creating scratch or launching a target; absence is never a skip.
    require_host()
    config = json.loads(pathlib.Path(sys.argv[1]).read_text())
    out = pathlib.Path(config['out'])
    out.mkdir(parents=True, exist_ok=True)
    # require_host enabled subreaping, including detached grandchildren.
    token = config['token']
    root_parent = pathlib.Path(config.get('tmpParent', tempfile.gettempdir())).resolve()
    scratch = pathlib.Path(tempfile.mkdtemp(prefix='nx75-child-', dir=root_parent))
    env = dict(os.environ)
    env.update(config.get('env', {}))
    env.update(TMPDIR=str(scratch), NX75_OWNER=token)
    env.pop('NODE_TEST_CONTEXT', None)
    started = time.time()
    deadline = started + config['timeoutMs'] / 1000
    absolute = config.get('absoluteDeadline')
    if absolute:
        deadline = min(deadline, absolute - 10)
    stop_reason = None
    stop_at = None
    kill_at = None
    owned = {}
    history = []
    memory = []
    rss_peak = 0
    errors = []
    child = None
    spawn_error = None
    code = None
    events_before = read_text('/sys/fs/cgroup/memory.events')
    peak_before = read_text('/sys/fs/cgroup/memory.peak')

    def interrupt(signum, _frame):
        nonlocal stop_reason
        stop_reason = stop_reason or signal.Signals(signum).name

    signal.signal(signal.SIGTERM, interrupt)
    signal.signal(signal.SIGINT, interrupt)
    (out / 'ready.pending').write_text(json.dumps({'pid': os.getpid(), 'scratch': str(scratch)}) + '\n')
    (out / 'ready.pending').rename(out / 'ready.json')

    def snapshot():
        nonlocal rss_peak
        rows = processes()
        pids = {os.getpid()}
        changed = True
        while changed:
            changed = False
            for pid, row in rows.items():
                if row['ppid'] in pids and pid not in pids:
                    pids.add(pid)
                    changed = True
        # Record token-bearing detached children even if their intermediate parent exited.
        for pid, row in rows.items():
            if pid in pids:
                continue
            try:
                if ('NX75_OWNER=' + token).encode() in pathlib.Path(f'/proc/{pid}/environ').read_bytes().split(b'\0'):
                    pids.add(pid)
            except OSError:
                pass
        active = []
        for pid in pids - {os.getpid()}:
            row = rows.get(pid)
            if not row:
                continue
            key = (pid, row['start'])
            if key not in owned:
                owned[key] = dict(row, first=time.time())
            owned[key]['last'] = time.time()
            active.append(row)
        rss = sum(row['rss'] for row in active) + rows.get(os.getpid(), {}).get('rss', 0)
        rss_peak = max(rss_peak, rss)
        memory.append({'at': time.time(), 'treeRssBytes': rss,
                       'containerCurrent': read_text('/sys/fs/cgroup/memory.current'),
                       'pids': [row['pid'] for row in active]})
        return active

    def notify(rows, sig):
        groups = {row['pgid'] for row in rows if row['pgid'] != os.getpgrp()}
        for group in groups:
            try:
                os.killpg(group, sig)
                history.append({'at': time.time(), 'pgid': group, 'signal': signal.Signals(sig).name})
            except ProcessLookupError:
                pass
        for row in rows:
            if row['pgid'] in groups:
                continue
            try:
                os.kill(row['pid'], sig)
            except ProcessLookupError:
                pass

    with (out / 'stdout.tap').open('wb') as stdout, (out / 'stderr.log').open('wb') as stderr:
        try:
            child = subprocess.Popen(config['command'], cwd=config['cwd'], env=env,
                                     stdin=subprocess.DEVNULL, stdout=stdout, stderr=stderr,
                                     start_new_session=True)
        except (OSError, ValueError) as exc:
            spawn_error = {'type': type(exc).__name__, 'message': str(exc)}
        while child is not None:
            rows = snapshot()
            code = child.poll()
            # poll() must reap the direct child before generic adopted-child reaping.
            if code is not None:
                while True:
                    try:
                        pid, status = os.waitpid(-1, os.WNOHANG)
                        if pid == 0:
                            break
                        history.append({'at': time.time(), 'reaped': pid, 'waitStatus': status})
                    except ChildProcessError:
                        break
                rows = snapshot()
                if not rows:
                    break
                stop_reason = stop_reason or 'descendants-after-parent'
            if time.time() >= deadline:
                stop_reason = stop_reason or 'deadline'
            if stop_reason and stop_at is None:
                stop_at = time.time()
                notify(rows, signal.SIGTERM)
            if stop_at is not None and kill_at is None and time.time() - stop_at >= 2:
                kill_at = time.time()
                notify(rows, signal.SIGKILL)
            if kill_at is not None:
                notify(rows, signal.SIGKILL)
                if time.time() - kill_at > 7:
                    errors.append('owned descendants did not exit within TERM/KILL bound')
                    break
            time.sleep(.05)
    remaining = snapshot()
    clean = not remaining
    removed = False
    if clean:
        try:
            st = scratch.lstat()
            assert scratch.parent.resolve() == root_parent
            assert scratch.name.startswith('nx75-child-') and scratch.is_dir() and not scratch.is_symlink()
            shutil.rmtree(scratch)
            removed = not scratch.exists()
        except (OSError, AssertionError) as exc:
            errors.append('scratch cleanup: ' + str(exc))
    result = {'command': config['command'], 'cwd': config['cwd'], 'token': token,
              'started': started, 'ended': time.time(), 'durationMs': (time.time() - started) * 1000,
              'code': code if code is None or code >= 0 else None,
              'signal': signal.Signals(-code).name if code is not None and code < 0 else None,
              'spawnError': spawn_error, 'stopReason': stop_reason, 'scratch': str(scratch),
              'scratchRemoved': removed, 'remaining': remaining, 'owned': list(owned.values()),
              'signalsAndReaps': history, 'cleanupErrors': errors, 'treeRssPeakBytes': rss_peak,
              'memoryEventsBefore': events_before, 'memoryEventsAfter': read_text('/sys/fs/cgroup/memory.events'),
              'containerPeakBefore': peak_before, 'containerPeakAfter': read_text('/sys/fs/cgroup/memory.peak'),
              'nodeTestContextCleared': 'NODE_TEST_CONTEXT' not in env}
    (out / 'memory.json').write_text(json.dumps(memory) + '\n')
    (out / 'process.json').write_text(json.dumps(result, indent=2) + '\n')
    return 0 if clean and removed and not errors else 2


if __name__ == '__main__':
    sys.exit(main())
