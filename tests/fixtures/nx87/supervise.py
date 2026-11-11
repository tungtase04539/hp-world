"""Linux-only supervisor for the NX87 consumer's bounded child processes."""
import ctypes
import errno
import json
import os
import signal
import sys
import time

deadline_ms, meta_path, *command = sys.argv[1:]
deadline_ms = int(deadline_ms)
if not 0 < deadline_ms <= 120000:
    raise ValueError("child deadline must be in (0,120000]")
started = time.monotonic()
parent = os.getppid()
libc = ctypes.CDLL(None, use_errno=True)
for option, value in [(36, 1), (1, signal.SIGTERM)]:  # subreaper, parent-death signal
    if libc.prctl(option, value, 0, 0, 0) != 0:
        raise OSError(ctypes.get_errno(), "prctl")
requested = None

def on_signal(number, _frame):
    global requested
    requested = "signal:" + signal.Signals(number).name

signal.signal(signal.SIGTERM, on_signal)
signal.signal(signal.SIGINT, on_signal)
if os.getppid() != parent:
    requested = "parent-exited"

child = os.fork()
if child == 0:
    os.setsid()
    signal.signal(signal.SIGTERM, signal.SIG_DFL)
    signal.signal(signal.SIGINT, signal.SIG_DFL)
    try:
        os.execvpe(command[0], command, os.environ)
    except BaseException as error:
        print(str(error), file=sys.stderr, flush=True)
        os._exit(127)

observed = {}
reaped = []
peak_sum = 0
samples = 0
root_status = None
terminated_at = None
forced = False

def members():
    processes = []
    for item in os.scandir("/proc"):
        if not item.name.isdigit():
            continue
        try:
            with open(item.path + "/stat") as handle:
                fields = handle.read().rsplit(")", 1)[1].split()
            processes.append({"pid": int(item.name), "ppid": int(fields[1]),
                              "group": int(fields[2]), "state": fields[0], "proc": item.path})
        except (FileNotFoundError, ProcessLookupError):
            pass
    owned = {os.getpid()}
    selected = {}
    while True:
        before = len(owned)
        for row in processes:
            if row["pid"] != os.getpid() and (row["ppid"] in owned or row["group"] == child):
                owned.add(row["pid"])
                selected[row["pid"]] = row
        if before == len(owned):
            break
    records = []
    for row in selected.values():
        try:
            with open(row["proc"] + "/status") as handle:
                status = handle.read().splitlines()
            sizes = {}
            for line in status:
                if line.startswith(("VmRSS:", "VmHWM:")):
                    sizes[line.split(":")[0]] = int(line.split()[1])
            records.append({"pid": row["pid"], "ppid": row["ppid"], "state": row["state"],
                            "rssKiB": sizes.get("VmRSS", 0), "hwmKiB": sizes.get("VmHWM", 0)})
        except (FileNotFoundError, ProcessLookupError):
            pass
    return records

def terminate(number):
    try:
        os.killpg(child, number)
    except ProcessLookupError:
        pass
    for row in members():
        try:
            os.kill(row["pid"], number)
        except ProcessLookupError:
            pass

while True:
    now = time.monotonic()
    rows = members()
    samples += 1
    peak_sum = max(peak_sum, sum(row["rssKiB"] for row in rows))
    for row in rows:
        old = observed.get(row["pid"], {})
        observed[row["pid"]] = {**row, "peakRssKiB": max(old.get("peakRssKiB", 0), row["rssKiB"]),
                                "peakHwmKiB": max(old.get("peakHwmKiB", 0), row["hwmKiB"])}
    no_children = False
    while True:
        try:
            pid, status, usage = os.wait4(-1, os.WNOHANG)
        except ChildProcessError:
            no_children = True
            break
        if pid == 0:
            break
        entry = {"pid": pid, "exit": os.waitstatus_to_exitcode(status),
                 "maxRssKiB": usage.ru_maxrss, "userSeconds": usage.ru_utime,
                 "systemSeconds": usage.ru_stime, "reapedAfterMs": (time.monotonic() - started) * 1000}
        reaped.append(entry)
        if pid == child:
            root_status = entry["exit"]
    if root_status is not None and no_children and not members():
        break
    if requested is None and (now - started) * 1000 >= deadline_ms:
        requested = "deadline"
    if root_status is not None and requested is None:
        requested = "descendants-after-root-exit"
    if requested is not None and terminated_at is None:
        terminate(signal.SIGTERM)
        terminated_at = now
    elif terminated_at is not None and now - terminated_at >= 0.5:
        terminate(signal.SIGKILL)
        forced = True
    time.sleep(0.025)

elapsed = (time.monotonic() - started) * 1000
result = {
    "command": command, "cwd": os.getcwd(), "nodePid": child, "supervisorPid": os.getpid(),
    "deadlineMs": deadline_ms, "durationMs": elapsed, "requested": requested,
    "exitCode": root_status if root_status is not None and root_status >= 0 else None,
    "signal": signal.Signals(-root_status).name if root_status is not None and root_status < 0 else None,
    "forcedKill": forced, "sampleIntervalMs": 25, "sampleCount": samples,
    "sampledPeakAggregateRssKiB": peak_sum,
    "maxWaitedRssKiB": max((row["maxRssKiB"] for row in reaped), default=0),
    "observedProcesses": list(observed.values()), "reaped": reaped,
    "remainingProcesses": members(),
    "measurementLimits": "RSS sum sampled every 25ms may miss short-lived peaks; wait4 maxRSS is a maximum per waited process, not a simultaneous process-tree sum. Native children waited by Node are not individually reaped by this supervisor."
}
with open(meta_path, "w") as handle:
    json.dump(result, handle, indent=2)
    handle.write("\n")
if requested is not None:
    sys.exit(124 if requested == "deadline" else 125)
sys.exit(root_status if root_status is not None and root_status >= 0 else 128 - (root_status or 0))
