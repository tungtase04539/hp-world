# OPS3 — host CI notes (2026-11-10)

`CI_HOST=vps2` routes full/rerun/prev/bisect through hp-box:2 on VPS2: up to 16 files, separate server pool capped at 4, unchanged browser/serial rules and timeouts. The laptop keeps parsing, state and CIFIX creation. Two consecutive infrastructure failures emit `CI_HOST_FALLBACK` and latch the laptop runner until restart.

Keep `HPW_NO_PUSH` enabled. Transfer missing commits as delta Git bundles over vpssync2's SSH transport, then fetch into a unique CI ref. Fetch with umask 022 / sharedRepository=all so container UID 10001 can read objects; uploaded control files stay in a private 0700 directory. Pin noibo only inside the CI work volume; leave the mirror's noibo ref to vpssync2.

Remote mode requires only 1 GiB free on the laptop for result files and ignores its RAM floor. The remote worker and laptop fallback keep the existing RAM/disk floors. Download only allowlisted DONE/results, TAP/JUnit and container.log, never source trees or node_modules. Stage `.next` files; the orchestrator performs the swap described in OPS3_REPORT.md.
