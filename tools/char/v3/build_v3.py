"""Opt-in entry point; common CC0 pipeline remains in mh/build_mh.py."""
import os, sys, runpy
HERE=os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0,HERE)
sys.path.insert(0,os.path.join(HERE,'..','mh'))
from classes import BY_ID
from face import configure
configure(BY_ID)
os.environ['N1_V3']='1'
runpy.run_path(os.path.join(HERE,'..','mh','build_mh.py'),run_name='__main__')
