"""CD11 paths; keep the existing observer, runners, seeds and slot lock."""
import os,sys
from pathlib import Path
os.environ.setdefault('CD9_ATTACH','/work/attach/CD10')
os.environ.setdefault('CD10_BASE_TESTS','cd11-base-all')
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'cd10'))
from common import ROOT,OUT,ATTACH,SOURCES,BASE,BASE_TESTS,save,digest
from traffic_cd9_analyze import read,summary,key
from analyze import compare,tests

