"""Container-only CD10 paths and shared CD9 simulation slots."""
import os,sys
from pathlib import Path
os.environ.setdefault('CD9_ATTACH','/work/attach/CD10')
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from traffic_cd9_run import ROOT,OUT,ATTACH,SOURCES,save,digest
# Host history is flattened when importing a box; use this checkout's input commit.
import subprocess
BASE=os.environ.get('CD10_GIT_BASE') or subprocess.check_output(['git','rev-list','--max-parents=0','HEAD'],cwd=ROOT,text=True).strip()
BASE_TESTS=os.environ.get('CD10_BASE_TESTS','base-git-all')
