# Voice pilot specification - 24 October 2026

Status: closed pilot; not published. Worktree voice, based on dot3. Credentials already exist outside repository; no new keys/account/login needed.

## Architecture and privacy
Authenticated game WebSocket carries bounded voice JSON beside the unchanged binary game protocol. Server owns age/trust/friends/block checks, calls, proximity roster, SFU sessions and track IDs. Client cannot request arbitrary provider URLs, sessions or other tracks. App Secret and TURN Key Token stay in Node backend; browsers receive authorized SDP operations and short-lived TURN credentials only.

Production paths ALWAYS hide player IP: proximity through Cloudflare SFU, friend calls through Cloudflare TURN with iceTransportPolicy=relay. No privacy toggle. Server drops host/srflx ICE, strips related address/port on relay candidates, and sanitizes SDP connection/origin/RTCP addresses before forwarding to another player. Local-direct with no TURN is retained exclusively for private localhost QA, never a public fallback after provider failure. HP_VOICE_ENABLED defaults false.

SFU operations are serialized per player; check HTTP and per-track errors, close tracks after revocation including in-flight mutation races. Realtime sessions/new without SDP must omit body (empty object returns HTTP 400). Prefer Opus explicitly for publish and subscribe: successful RTP alone is insufficient evidence of decoded audio.

## Pilot behavior and safety
Mic permission follows a user action; PTT default (V or touch button), optional VAD, noise/echo suppression, mono audio. PTT gain gate, loss of focus and disconnect silence outgoing audio. Nearby roster: max six mutual nearest players, same channel, within 25 m; HRTF and linear fade from 15 to 25 m; low TIER max three. Phone: friends only, ringing, accept/reject, busy, missed timeout, DND, hangup. Calls isolate proximity. Speaking indicator, per-peer mute/volume/block/report; simple Phone arm pose. No continuous recording, no report audio buffer in this pilot.

Guests, unknown age, under-16 and sanctioned players have no mic. 16-17 and adults require trust >=1 for friend calls and >=2 for proximity; adult/minor routing follows existing canFreeDm policy. Under-16 remains disabled until verified parental consent exists; no client self-declared consent accepted. Invitation budget three/minute, ring timeout 30 seconds, signaling/SDP bounded. Block/revocation ends roster and closes authorized tracks.

## Codec, cost and adapter
Opus mono 20 ms frames, DTX, FEC; 16 kbps low tier / 24 kbps others. Browser codec hints must be confirmed by observed codec and byte statistics. Provisional wire budget 40 kbps per active stream: low tier 120 down /40 up, high tier 240 down /40 up. Targets: incremental audio heap <32/48 MiB, audio CPU <5/8% of one core; standalone six-stream browser overhead is measured separately and does not prove these incremental game targets.

Current roster authorizes nearby peers even while silent; DTX reduces bytes. Strict server active-speaker-only subscription is a remaining cost optimization, requiring prepublished audio plus hysteresis to avoid setup clipping. Do not claim the active-speaker cost table is achieved merely because PTT works.

Provider exposes mode, ice(), sfu(session,operation,body). Current implementations: Cloudflare and closed local-direct QA. LiveKit self-hosted is a planned adapter: server-signed scoped room/track token plus a client SDK adapter, same safety and relay policy. It cannot be enabled by replacing Cloudflare API URL alone. No VPS provisioned.

## Measurement and acceptance
Independent Chrome processes use generated PCM chirp WAV as fake microphone; AudioWorklet captures actual input and decoded/HRTF output with shared OS clock calibration. Cross-correlate waveform windows, report p50/p95 and correlations. Never use RTT/2 as mouth-to-ear. Real Cloudflare WAN on one machine excludes ADC/DAC, two ISP/device clock differences and physical mouth-to-ear. Target <120 ms remains subject to those tests. Six-stream CPU/RSS measured on standalone audio page with capture messaging disabled; no whole-game performance gate.

Given eligible friends, invite/accept transmits real decoded audio and hangup releases call. Given denied policy or block, capture and routing fail closed. Given Cloudflare call, both selected candidates are relay and forwarded SDP/ICE carries no real player address. Given eligible nearby PTT users, actual SFU output matches sender waveform. Given tests pass, commit with KNOWLEDGE section 10; no push/deploy.

## Next stages and public gate
Group calls 4-8, vehicle seat adapter, ai33 quick phrases, richer Phone animation, active-speaker-only subscriptions, verified parental service and opt-in 30-second report buffer remain subsequent stages. Legal expert must verify current Vietnam personal-data, child safety, stranger-chat and cross-border processing requirements before public launch (including requested Decree 13/2023 and laws effective in 2026); this document is not a legal compliance finding. Test independent Vietnam ISPs, mobility, long calls/credential rotation, SFU block revocation under hostile clients, overload and privacy before launch.
