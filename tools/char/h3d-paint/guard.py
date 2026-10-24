"""Windows commit/disk guard. Supervisor deliberately never imports torch."""
import ctypes
from ctypes import wintypes
import json
import os
from pathlib import Path
import shutil
import signal
import subprocess
import sys
import time

ROOT = Path('C:/Users/Admin/hp-world-work/char/h3d')
GIB = 1024**3

class MemoryStatus(ctypes.Structure):
    _fields_ = [('length', wintypes.DWORD), ('load', wintypes.DWORD)] + [
        (n, ctypes.c_ulonglong) for n in ('total_phys', 'avail_phys', 'total_commit',
                                        'avail_commit', 'total_virtual', 'avail_virtual', 'extended')]

class ProcessMemory(ctypes.Structure):
    _fields_ = [('cb', wintypes.DWORD), ('faults', wintypes.DWORD)] + [
        (n, ctypes.c_size_t) for n in ('peak_rss', 'rss', 'peak_paged', 'paged',
                                      'peak_nonpaged', 'nonpaged', 'pagefile', 'peak_pagefile', 'private')]

def snapshot(pid=None):
    m = MemoryStatus()
    m.length = ctypes.sizeof(m)
    if not ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m)):
        raise ctypes.WinError()
    data = dict(epoch=time.time(), commit_used_gib=(m.total_commit-m.avail_commit)/GIB,
                commit_free_gib=m.avail_commit/GIB, commit_limit_gib=m.total_commit/GIB,
                ram_used_gib=(m.total_phys-m.avail_phys)/GIB, ram_free_gib=m.avail_phys/GIB,
                disk_free_gib=shutil.disk_usage('C:/').free/GIB)
    if pid:
        kernel = ctypes.windll.kernel32
        kernel.OpenProcess.restype = wintypes.HANDLE
        kernel.OpenProcess.argtypes = [wintypes.DWORD, wintypes.BOOL, wintypes.DWORD]
        kernel.CloseHandle.argtypes = [wintypes.HANDLE]
        handle = kernel.OpenProcess(0x410, False, pid)
        if handle:
            p = ProcessMemory()
            p.cb = ctypes.sizeof(p)
            ctypes.windll.psapi.GetProcessMemoryInfo.argtypes = [wintypes.HANDLE, ctypes.c_void_p, wintypes.DWORD]
            try:
                if ctypes.windll.psapi.GetProcessMemoryInfo(handle, ctypes.byref(p), p.cb):
                    data.update(process_rss_gib=p.rss/GIB, process_peak_rss_gib=p.peak_rss/GIB,
                                process_private_gib=p.private/GIB, process_peak_commit_gib=p.peak_pagefile/GIB)
            finally:
                kernel.CloseHandle(handle)
    return data

def check(stage):
    data = snapshot(os.getpid())
    print('RESOURCE_CHECK', stage, json.dumps(data), flush=True)
    if data['commit_free_gib'] < 4 or data['disk_free_gib'] < 38:
        raise RuntimeError(f'RESOURCE_STOP before {stage}: {json.dumps(data)}')
    return data

def supervise():
    import psutil
    exporting = len(sys.argv) == 3 and sys.argv[1] == '--export'
    cid = sys.argv[2] if exporting else None
    if exporting and cid not in ('N1_Nam', 'N1_Nu'):
        raise ValueError('Unknown character')
    path = ROOT/(f'paint-export-guard-{cid}.json' if exporting else 'paint-guard.json')
    report = dict(status='preflight', interval_seconds=2, samples=[], peaks={}, minima={})
    owned = {}
    def capture(pid):
        try:
            root = psutil.Process(pid)
            processes = [root, *root.children(recursive=True)]
            owned.update({p.pid:p for p in processes})
            return processes[-1].pid
        except psutil.Error:
            return pid
    def record(pid=None):
        data = snapshot(capture(pid) if pid else None)
        report['samples'].append(data)
        for key, value in data.items():
            if key != 'epoch':
                report['peaks'][key] = max(value, report['peaks'].get(key, value))
                report['minima'][key] = min(value, report['minima'].get(key, value))
        return data
    def persist():
        path.write_text(json.dumps(report, indent=2), encoding='utf-8')
    def stop_tree():
        # Only processes descended from our launcher, never other Python/Chrome jobs.
        for process in reversed(list(owned.values())):
            try:
                process.terminate()
            except psutil.NoSuchProcess:
                pass
        _, alive = psutil.wait_procs(list(owned.values()), timeout=3)
        for process in alive:
            try:
                process.kill()
            except psutil.NoSuchProcess:
                pass
        _, alive = psutil.wait_procs(alive, timeout=3)
        if alive:
            raise RuntimeError(f'Worker processes still alive: {[p.pid for p in alive]}')
    first = record()
    if first['commit_free_gib'] < 4 or first['disk_free_gib'] < 38:
        report.update(status='resource_stop', stop_measurement=first)
        persist()
        return 2
    command = (['C:/Program Files/Blender Foundation/Blender 5.2/blender.exe', '--background',
                '--python', str(Path(__file__).with_name('export.py')), '--', cid] if exporting else
               [sys.executable, '-u', str(Path(__file__).with_name('paint.py')), *sys.argv[1:]])
    child = subprocess.Popen(command, creationflags=subprocess.CREATE_NEW_PROCESS_GROUP)
    report.update(status='running', pid=child.pid)
    deadline = time.monotonic()
    try:
        while child.poll() is None:
            data = record(child.pid)
            if data['commit_free_gib'] < 4 or data['disk_free_gib'] < 38:
                report.update(status='resource_stop', stop_measurement=data)
                # Native calls may not dispatch Python signals. Freeze the owned tree
                # immediately, then terminate to release CPU/CUDA/OS resources.
                for process in reversed(list(owned.values())):
                    try:
                        process.suspend()
                    except psutil.NoSuchProcess:
                        pass
                stop_tree()
                break
            persist()
            deadline += 2
            time.sleep(max(0, deadline-time.monotonic()))
        report.update(exit_code=child.wait())
        if report['status'] == 'running':
            report['status'] = 'completed' if child.returncode == 0 else 'worker_failed'
    except BaseException as exc:
        report.update(status='supervisor_error', error=repr(exc))
        raise
    finally:
        capture(child.pid)
        try:
            stop_tree()
        finally:
            try:
                record()
            except BaseException as exc:
                report['final_snapshot_error'] = repr(exc)
            persist()
    print('GUARD_RESULT', json.dumps({k:v for k,v in report.items() if k != 'samples'}), flush=True)
    return 2 if report['status'] == 'resource_stop' else child.returncode

if __name__ == '__main__':
    raise SystemExit(supervise())
