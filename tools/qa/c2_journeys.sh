#!/usr/bin/env bash
set -u
cd /c/Users/Admin/hp-world-work/phaseC/wt
out=../c2
node ../c2/journey/browser_tutorial.mjs full --human > "$out/logs/tutorial-solo.log" 2>&1
echo "$?" > "$out/logs/tutorial-solo.exit"
node ../c2/journey/browser_online_full.mjs full --human > "$out/logs/tutorial-online.log" 2>&1
echo "$?" > "$out/logs/tutorial-online.exit"
