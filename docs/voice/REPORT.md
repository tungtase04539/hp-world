# Voice pilot report - 24 October 2026

Closed pilot implemented and committed locally. No push or deployment. Credentials already exist; no new key/account/login is needed.

## Working behavior

Nearby PTT/VAD microphone with HRTF, 15-25 m fade, server-selected maximum six peers (three low tier); friend phone invite/ring/accept/reject/busy/missed/DND/hangup; speaking indicator; peer mute/volume/block/report; simple Phone pose. Authenticated game socket enforces age/trust/friends/block/rate policy. Guests and under-16 remain disabled; parental verification service is not implemented. No continuous recording.

Cloudflare SFU carries proximity, mandatory Cloudflare TURN carries friend calls. No privacy toggle. Selected call candidates are relay at both ends; server rejects host/srflx and strips related addresses from forwarded SDP/ICE. Long-lived secrets remain in Node backend. Public missing-key fallback is disabled; local-direct requires explicit QA mode and loopback game listener. Voice defaults OFF until closed pilot is enabled.

## Actual waveform latency

Independent system Chrome processes, generated fake-mic chirps, actual Cloudflare WAN SFU/TURN. Cross-correlation matches observed input to decoded HRTF PCM, not RTT. Last run uses 30-second capture per route. Shared-machine output-clock calibration has millisecond uncertainty; physical ADC/DAC, acoustic mouth-to-ear, independent devices/ISPs, mobile handover and sustained speech are excluded.

| Path / direction | Matched windows | p50 ms | p95 ms |
|---|---:|---:|---:|
| SFU 1 | 28 | 113.5 | 113.5 |
| SFU 2 | 29 | 94.6 | 100.6 |
| TURN 1 | 26 | 116.5 | 128.2 |
| TURN 2 | 29 | 99.5 | 105.9 |
| Local direct (digital QA only) | 17 | 52.4 | 52.4 |

SFU passed the <120 ms target in the final measured run; one TURN direction exceeded it at p95. Earlier short runs varied (SFU reached ~122 ms, TURN ~107 ms). Neither route is proven a stable winner across Vietnam ISPs. Keep the pilot closed and measure independent networks before selecting a production default from tail latency. No claim of physical mouth-to-ear <120 ms.

## Measured bandwidth

All PTT held, one 200 ms synthetic chirp each second. These are observed RTP bytes; header column adds RTP headers, still excludes UDP/IP/SRTP/TURN overhead. Do not equate these values with continuous speech or billed Cloudflare egress.

| Scenario | Received streams/player | Upload RTP kbps | Download RTP kbps | Download RTP + header kbps |
|---|---:|---:|---:|---:|
| SFU 1 nearby | 1 | see load rows | 8.3-11.5 | not captured |
| TURN 1:1 | 1 | see load rows | 8.2-8.4 | not captured |
| 5 nearby, 6 browsers | 5.0-5.0 | 7.2-10.5 | 46.3-49.6 | 57.9-61.4 |
| Crowd, 8 browsers | 3.0-6.0 | 7.2-10.5 | 26.5-60.1 | 33.6-74.5 |

Every load browser uploaded one publisher, not one upload per listener. Crowd subscription count was 3-6 in the observation window; this is not a claim that every browser stabilized at six. Friend calls intentionally use TURN 100% of the time, not a measured NAT failure ratio.

## Standalone six-stream resources

One fake sender publishes six independent WebRTC decoders/HRTF paths into a second Chrome process. PCM message collection is disabled during resource sampling. GPU disabled and global gpulock held; no game renderer or whole-game performance gate. CPU includes Chrome/audio-service overhead on a shared machine, not incremental game CPU. TIER/GPU apply only to separate diag (full tier 3 / lite tier 1, AMD 890M).

| Receiver scenario | Process tree CPU (% one core) | Working set MiB | JS heap MiB |
|---|---:|---:|---:|
| one | 8.13 | 550.38 | 10.49 |
| six | 18.14 | 536.74 | 1.18 |

These process totals do not prove the <5/8% incremental voice CPU or <32/48 MiB incremental game heap goals. Six paths originate from one synthetic sender, not six human speakers.

## Verification and self-review

- Voice/client/gateway/boot targeted: 16/16 pass.
- Production client/phone local browser e2e: 21 assertions, zero JS errors.
- Actual Cloudflare server/client e2e: 12 assertions, zero JS errors, decoded waveforms in both directions, relay-only call selection and block teardown.
- Load SFU: 6-browser / five-nearby and 8-browser crowd tests passed.
- Pages + wave7: 69 pass, 1 expected skip, zero failures (70 total).
- Game diag full + lite: empty diag and zero JS errors; browsers/server closed by harness.
- Official downloaded source SHA-256 manifest rechecked: all match.
- Actual credential values scanned against tracked changes: none included.

Self-review fixed empty-body SFU API semantics, forced Opus after PCMU fallback, false-positive RTP-only media tests, Chromium remote Web Audio silence, publisher teardown during calls, overlapping mic-enable capture, credential config refresh, non-voice payload regression and the existing no-deploy guard test. No owner deployment guard was bypassed.

Cloudflare browser e2e uses eligible account fixtures over local WebSocket and bypasses login. Authenticated game gateway is covered separately by server tests.

Full server npm test result: tests=584, pass=582, fail=1, skipped=1; only allowed SO-9 failure remains.

## Cost and alternative

Official SFU/TURN pricing: $0.05/GB egress with 1,000 GB/month shared free allowance; no double charge on TURN-to-SFU. [Official pricing](https://developers.cloudflare.com/realtime/sfu/platform/pricing/). Model: 720 hours/month, average CCU, two received streams x25% activity, provisional 40 kbps active wire stream. DTX/control traffic and actual billable wire bytes can raise the estimate. These are assumptions, not a quote or a measured production bill.

| Average CCU | GB/month | Estimated USD/month |
|---:|---:|---:|
| 100 | 648 | 0.00 |
| 500 | 3,240 | 112.00 |
| 1,000 | 6,480 | 274.00 |
| 5,000 | 32,400 | 1,570.00 |

At a more conservative 48 kbps active wire budget, 500/1,000 CCU become about $144/$339 per month. A continuously active 1:1 relay population of 1,000 CCU at 40 kbps costs about $598/month. See CF_NOTES.md for continuous six-stream worst case and formula.

LiveKit on Vietnam VPS is the main proposed fixed-cost path, not deployed. Planning assumption $30-80/node/month excludes excess transfer, IPv4, HA and operations, not a verified vendor quote. Typical 1,000 CCU model needs 6.48 TB/month, 5,000 needs 32.4 TB; verify included bandwidth and capacity. Domestic latency advantage is unmeasured, reliability requires own HA/monitoring/upgrades. Existing provider boundary needs a LiveKit client SDK + backend token adapter; changing URL alone is insufficient.

## Remaining scope and owner action

No new keys needed. For a closed test, configure the existing external credential path and HP_VOICE_ENABLED=1 on the game backend; leave public rollout disabled. Test independent Vietnam devices/ISPs, physical mouth-to-ear, sustained speech, credential expiry/reconnect and hostile-client revocation. Legal review of personal-data/child safety/stranger chat/cross-border voice processing is required before public launch; no legal compliance finding is made here.

Strict active-speaker-only subscription is not yet implemented: nearby subscriptions remain while silent and rely on DTX. It needs prepublished audio and hysteresis to prevent clipping first words; the cost activity assumption must not be read as proof of that optimization. Group calls 4-8, vehicle-seat adapter, ai33 quick phrases, verified parental flow and opt-in 30-second report audio buffer remain subsequent stages. Richer Phone animation also remains. Pilot is functional but these later features are not claimed complete.

## Reproduce and evidence

From worktree: node tools/qa/voice_cloudflare_e2e.mjs --live; add --nearby or --crowd for load; python tools/qa/voice_live_correlate.py ../measure. Local: node tools/qa/voice_measure.mjs then python tools/qa/voice_correlate.py ../measure; node tools/qa/voice_client_e2e.mjs. Diag: node tools/qa/voice_diag.mjs. All harnesses use ports 9872-9876, acquire gpulock and close owned Chrome/Python in finally.

Raw synthetic PCM/WAV and logs remain in ../measure outside git. Tracked evidence beside this report contains summaries and official source snapshots only. Long-lived secrets and live-player SDP/provider resource IDs are not stored. Commits: 66b3c741 recovered pilot; 5c8ef927 relay/audio fixes; subsequent evidence commit includes this report. No sub-agents, push or release used.
