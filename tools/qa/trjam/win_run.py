"""Run the immutable TRJAM port on Windows with job-local simulation locks."""
import argparse
from contextlib import contextmanager
import importlib
import os
from pathlib import Path
import sys
import time


def main():
    if os.name != 'nt':
        raise SystemExit('win_run.py requires Windows')
    if os.environ.get('PYTHONUTF8') != '1':
        os.execve(sys.executable, [sys.executable, *sys.argv],
                  {**os.environ, 'PYTHONUTF8': '1'})
    sys.dont_write_bytecode = True
    parser = argparse.ArgumentParser(add_help=False)
    parser.add_argument('--root', default=str(Path(__file__).resolve().parents[3]))
    args, _ = parser.parse_known_args()
    root = Path(args.root).resolve()
    out = Path(os.environ['OUT']).resolve()
    inputs = Path(os.environ.get('INPUT', str(out / 'in/TRJAM-in'))).resolve()
    for name, value in [('CD9_ATTACH', inputs / 'CD10'), ('CD9_EVIDENCE', out / 'ev'),
                        ('CD9_SOURCES', out / 'src'), ('TMPDIR', out / 'tmp')]:
        os.environ.setdefault(name, str(value))
    # Node's Windows os.tmpdir() reads TEMP/TMP rather than TMPDIR.
    os.environ['TEMP'] = os.environ['TMPDIR']
    os.environ['TMP'] = os.environ['TMPDIR']
    os.environ['TRJAM_SIDECAR'] = '1'
    import win_fcntl
    sys.modules['fcntl'] = win_fcntl
    sys.path[:0] = [str(root / 'tools/qa/cd10'), str(root / 'tools/qa')]
    # Bind the runner's native WindowsPath before port.main replaces pathlib.Path.
    runner = importlib.import_module('traffic_cd9_run')
    native_path = type(out)
    runner.Path = native_path
    native_launch = runner._launch

    def windows_launch(job):
        command = list(job['command'])
        for index in range(1, len(command)):
            if command[index - 1] == '--import' and native_path(command[index]).is_absolute():
                command[index] = native_path(command[index]).as_uri()
        return native_launch(dict(job, command=command))

    runner._launch = windows_launch

    @contextmanager
    def simulation_slot():
        directory = out / 'work/cd9-sim-slots'
        directory.mkdir(parents=True, exist_ok=True)
        while True:
            for slot in range(5):
                file = (directory / str(slot)).open('a+')
                try:
                    win_fcntl.flock(file, win_fcntl.LOCK_EX | win_fcntl.LOCK_NB)
                except BlockingIOError:
                    file.close()
                    continue
                try:
                    yield slot
                finally:
                    win_fcntl.flock(file, win_fcntl.LOCK_UN)
                    file.close()
                return
            time.sleep(2)

    runner.simulation_slot = simulation_slot
    from port import main as port_main
    port_main()


if __name__ == '__main__':
    main()
