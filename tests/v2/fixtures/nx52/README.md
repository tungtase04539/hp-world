The compact numeric oracle in `d3_retail.json` is a one-time literal transcription
of the approved NX52-in retail projection, independent of the production generator.
Its `sourceHashes` pin the four original D3 JSON files. It contains only three
shops, their 15 fixture recipes, shared material definitions, finish rows and rig
metadata (about 28 KB). CI needs no attachment or runtime assets.

Rect tuples are `[id, prop, x, z, w, d, options, keyOrNull]`; point tuples are
`[id, act, x, z, yaw, options]`. No numeric values, level gates or options are
reinterpreted. The tests compute expected transforms analytically around each
rectangle centre and compare every emitted instance matrix, colour and taper.
The initial red test specifically probes the asymmetric shelf backs and cooler
face, then runs the same assertions against the legacy fallback on the base.

The family has no seat groups, furniture seats or seatList entries. Empty decor
and wall slots remain metadata. The clothing mirror is the only non-slot wall
fixture; its frame and plane follow the literal wall interval.
