"""Disposable BOX process supervisor; no service, account or network access."""
import ctypes
import json
import os
from pathlib import Path
import signal
import subprocess
import sys
import time


def main():
    request = json.load(sys.stdin)
    deadline = request.get('deadlineMs', 120000)
    if not 0 < deadline <= 120000:
        raise ValueError('Each child needs a deadline of at most 120 seconds')
    # Adopt and wait for orphaned grandchildren, including detached process groups.
    if ctypes.CDLL(None, use_errno=True).prctl(36, 1, 0, 0, 0) != 0:
        raise OSError(ctypes.get_errno(), 'Cannot become a child subreaper')
    started = time.monotonic()
    interrupted = []
    for sig in (signal.SIGTERM, signal.SIGINT):
        signal.signal(sig, lambda number, frame: interrupted.append(number))
    child = subprocess.Popen(request['command'], cwd=request['cwd'], env=request['env'],
                             stdout=subprocess.PIPE, stderr=subprocess.PIPE, start_new_session=True)
    seen = {}
    peak = 0
    samples = 0

    def sample():
        nonlocal peak, samples
        rows = {}
        for entry in Path('/proc').iterdir():
            if not entry.name.isdigit():
                continue
            try:
                fields = (entry / 'stat').read_text().rsplit(')', 1)[1].split()
                rows[int(entry.name)] = {'pid': int(entry.name), 'state': fields[0],
                    'ppid': int(fields[1]), 'group': int(fields[2]), 'startTicks': fields[19],
                    'rssKiB': int(fields[21]) * os.sysconf('SC_PAGE_SIZE') // 1024}
            except (FileNotFoundError, ProcessLookupError, PermissionError):
                continue
        owned = {child.pid, os.getpid()}
        owned.update(pid for pid, old in seen.items()
                     if pid in rows and rows[pid]['startTicks'] == old['startTicks'])
        while True:
            extra = {pid for pid, row in rows.items() if row['ppid'] in owned}
            if extra <= owned:
                break
            owned.update(extra)
        current = []
        now = round((time.monotonic() - started) * 1000, 3)
        for pid in owned - {os.getpid()}:
            row = rows.get(pid)
            if not row:
                continue
            old = seen.setdefault(pid, {**row, 'firstSeenMs': now, 'lastSeenMs': now,
                                        'peakRssKiB': 0})
            old.update(lastSeenMs=now, state=row['state'],
                       peakRssKiB=max(old['peakRssKiB'], row['rssKiB']))
            current.append(row)
        peak = max(peak, sum(row['rssKiB'] for row in current))
        samples += 1
        return current

    reason = None
    while True:
        sample()
        if interrupted:
            reason = 'abort'
        elif (time.monotonic() - started) * 1000 >= deadline:
            reason = 'deadline'
        if reason:
            for row in sample():
                try:
                    os.kill(row['pid'], signal.SIGKILL)
                except ProcessLookupError:
                    pass
        try:
            stdout, stderr = child.communicate(timeout=0.05)
            break
        except subprocess.TimeoutExpired:
            continue
    exited_ms = round((time.monotonic() - started) * 1000, 3)
    before = sample()
    reaped = []
    cleanup_until = time.monotonic() + 3
    while True:
        for row in sample():
            try:
                os.kill(row['pid'], signal.SIGKILL)
            except ProcessLookupError:
                pass
        while True:
            try:
                pid, status = os.waitpid(-1, os.WNOHANG)
                if not pid:
                    break
                reaped.append({'pid': pid, 'waitStatus': status})
            except ChildProcessError:
                break
        remaining = sample()
        if not remaining or time.monotonic() >= cleanup_until:
            break
        time.sleep(0.01)
    result = {'command': request['command'], 'cwd': request['cwd'], 'nodeVersion': request['nodeVersion'],
        'pid': child.pid, 'exit': child.returncode if child.returncode >= 0 else None,
        'signal': signal.Signals(-child.returncode).name if child.returncode < 0 else None,
        'stopReason': reason, 'deadlineMs': deadline, 'childLifetimeMs': exited_ms,
        'durationMs': round((time.monotonic() - started) * 1000, 3),
        'stdout': stdout.decode('utf-8', errors='replace'), 'stderr': stderr.decode('utf-8', errors='replace'),
        'resources': {'sampleIntervalMs': 50, 'samples': samples, 'peakTreeRssKiB': peak,
                      'processes': list(seen.values()),
                      'limitations': 'Sampled RSS and observed lifetimes; short-lived children may be missed. RSS can count shared pages more than once.'},
        'cleanup': {'descendantsBeforeCleanup': before, 'remainingProcesses': remaining, 'reaped': reaped}}
    print(json.dumps(result))
    return 0 if not remaining else 1


if __name__ == '__main__':
    sys.exit(main())
