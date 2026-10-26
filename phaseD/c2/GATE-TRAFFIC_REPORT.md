# GATE-TRAFFIC report

## Changes
- Corrected junction queue-front selection to use the vehicle nearest the junction (`s` maximum), and corrected exit occupancy geometry.
- Restricted following-speed limits to vehicles on the same directed edge, avoiding false cross-edge leader chains.

## Evidence
- `phaseD/c2/traffic-evidence/before.log`: baseline D16 simulation: 40 vehicles stalled over 150 s.
- `phaseD/c2/traffic-evidence/after2.log`: 23 stalls after queue/leader correction; wrong-way/overlap checks remain zero.
- `phaseD/c2/traffic-evidence/review.log`: traffic review test passed.

## Remaining
The strict ten-minute congestion gate still reports 23 stalled vehicles in the deterministic run, so NO-GO-ONLINE is not fully cleared by this package. Further investigation must focus on signal ownership/exit reservation around edges 317/318 and 78.
