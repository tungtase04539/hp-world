"""Run the unchanged CD9/CD10 tools with job-local Mac paths (stdlib only)."""
import argparse
import importlib
import os
import pathlib
import runpy
import subprocess
import sys
import tempfile


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('command', choices=['run', 'analyze', 'gate', 'export'])
    parser.add_argument('--root', default=str(pathlib.Path(__file__).resolve().parents[3]))
    args, remaining = parser.parse_known_args()
    root = pathlib.Path(args.root).resolve()
    out = pathlib.Path(os.environ.get('OUT', '/Users/macstudio/hp-world-work/jobs-out/TRJAMR')).resolve()
    inputs = pathlib.Path(os.environ.get('INPUT', str(out / 'in/TRJAM-in'))).resolve()
    work = out / 'work'
    work.mkdir(parents=True, exist_ok=True)
    for name, default in [('CD9_ATTACH', inputs / 'CD10'), ('CD9_EVIDENCE', out / 'ev'),
                          ('CD9_SOURCES', out / 'src'), ('TMPDIR', out / 'tmp')]:
        os.environ.setdefault(name, str(default))
    pathlib.Path(os.environ['TMPDIR']).mkdir(parents=True, exist_ok=True)
    os.environ.setdefault('CD10_GIT_BASE', subprocess.check_output(
        ['git', 'rev-parse', 'HEAD'], cwd=root, text=True).strip())

    # Redirect path construction, not runner source or simulation decisions.
    original_path = pathlib.Path
    native_path = type(original_path())

    class JobPath(native_path):
        def __new__(cls, *parts, **kwargs):
            path = native_path(*parts, **kwargs)
            if str(path) == '/work' or str(path).startswith('/work/'):
                path = work / path.relative_to('/work')
            return super().__new__(cls, path)

    pathlib.Path = JobPath
    original_temporary = tempfile.TemporaryDirectory

    def job_temporary(*positional, **keywords):
        if keywords.get('dir') is not None:
            keywords['dir'] = str(JobPath(keywords['dir']))
        return original_temporary(*positional, **keywords)

    tempfile.TemporaryDirectory = job_temporary
    sys.path[:0] = [str(root / 'tools/qa/cd10'), str(root / 'tools/qa')]
    runner = importlib.import_module('traffic_cd9_run')
    original_launch = runner._launch
    git_dir = subprocess.check_output(['git', 'rev-parse', '--absolute-git-dir'], cwd=root, text=True).strip()

    def launch(job):
        # A detached worktree's .git is a pointer file, not a GIT_DIR directory.
        job = dict(job, env={**job['env'], 'GIT_DIR': git_dir})
        if os.environ.get('TRJAM_SIDECAR') == '1':
            register = native_path(__file__).resolve().with_name('register.mjs')
            job['command'] = [job['command'][0], '--import', str(register), *job['command'][1:]]
            evidence = native_path(os.environ['CD9_EVIDENCE'])
            relative = native_path(job['prefix']).relative_to(evidence)
            job['env']['TRJAM_LOG'] = str(evidence / relative.parts[0] / 'sidecar' /
                                        native_path(*relative.parts[1:])) + '.json.gz'
        return original_launch(job)

    runner._launch = launch
    entry = {'run': root / 'tools/qa/cd10/run.py',
             'analyze': root / 'tools/qa/cd10/analyze.py',
             'gate': inputs / 'ref/check_gate.py',
             'export': root / 'tools/qa/cd10/export_sources.py'}[args.command]
    sys.argv = [str(entry), *remaining]
    runpy.run_path(str(entry), run_name='__main__')


if __name__ == '__main__':
    main()
