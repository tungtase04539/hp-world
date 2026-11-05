"""E1b helpers; the frozen CD9 runner and gates remain read-only."""
import os, subprocess, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
os.environ.setdefault('CD9_ATTACH', '/work/attach/CD10')
from traffic_cd9_run import ROOT, OUT, SOURCES, save, digest
BASE = subprocess.check_output(['git', 'rev-list', '--max-parents=0', 'HEAD'], cwd=ROOT, text=True).strip()
from traffic_cd9_run import snapshot, verify_snapshot, jobs, launch

HEADLINE = '15,1,1;15,3,3'
HARNESS = '1,13;3,13;1,25;3,25'
