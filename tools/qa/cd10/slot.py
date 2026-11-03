"""Run a bounded Node check using the same five simulation slots as the matrix."""
from common import *
from traffic_cd9_run import simulation_slot
import sys,subprocess
args=sys.argv[1:]
if args and args[0]=='--':args=args[1:]
assert args,'supply a command'
with simulation_slot():result=subprocess.run(args,cwd=ROOT,env={**os.environ,'NODE_OPTIONS':'--max-old-space-size=512'})
raise SystemExit(result.returncode)
