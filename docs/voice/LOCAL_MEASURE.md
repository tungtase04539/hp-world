# Local digital audio measurement, 24 October 2026

Final repeat: 17 waveform windows, p50 52.4 ms, p95 52.4 ms, minimum normalized correlation 0.678. Synthetic fake microphone -> decoded HRTF PCM in independent Chrome processes over localhost. Not physical mouth-to-ear or Cloudflare latency. Waveform samples and clock calibration are retained outside git in measure/pcm.json.

Six independent receiver paths from one fake source: process tree CPU 18.14% of one core, working set 536.74 MiB, JS heap 1.18 MiB. Includes browser/audio-service overhead; not incremental game memory. Shared machine, standalone page, GPU disabled, global gpulock, no whole-game performance gate. PCM messaging disabled during resource sampling.

Reproduce: node tools/qa/voice_measure.mjs; python tools/qa/voice_correlate.py ../measure. Production local client/phone: node tools/qa/voice_client_e2e.mjs (21 assertions, zero JS errors). Backend authorization is tested separately. Real Cloudflare tests use eligible account fixtures over local WebSocket and bypass login; authenticated game gateway behavior has separate server tests. These scopes are not interchangeable.
