"""Container-only CD10 paths and shared CD9 simulation slots."""
import os,sys
from pathlib import Path
os.environ.setdefault('CD9_ATTACH','/work/attach/CD10')
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from traffic_cd9_run import ROOT,OUT,ATTACH,SOURCES,save,digest
BASE='5e9da24'
