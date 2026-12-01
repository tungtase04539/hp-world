# Cloudflare Realtime - verified 24 October 2026

Official snapshots in docs/manifest.json retain URLs, UTC retrieval, bytes and SHA-256. Pricing source: https://developers.cloudflare.com/realtime/sfu/platform/pricing/ . SFU + TURN egress $0.05/GB, 1,000 GB/month shared free tier, free ingress, no double charge for TURN-to-SFU path. Excludes taxes and game backend.

## Revised relay-only cost model
Opus mono 16-24 kbps, 20 ms frames, DTX/FEC. Provisional 40 kbps wire per active stream = 0.018 decimal GB/hour. ALL production voice is relay; direct calls are not a cost-saving option. CCU means average concurrency throughout 720 hours/month, not peak.

GB = CCU * 720 * mean received streams * activity * 0.018.
USD = max(0, GB - 1000) * 0.05.

DTX still sends bytes during silence; speaking duty cycle is an assumption, not guaranteed byte reduction. Current implementation keeps nearby subscriptions while silent. Actual scenario budgets require measured wire bytes including overhead, not just RTP payload.

| Average CCU | 2 streams x25%: GB | USD/month | 6 continuous streams: GB | USD/month |
|---:|---:|---:|---:|---:|
| 100 | 648 | 0.00 | 7,776 | 338.80 |
| 500 | 3,240 | 112.00 | 38,880 | 1,894.00 |
| 1,000 | 6,480 | 274.00 | 77,760 | 3,838.00 |
| 5,000 | 32,400 | 1,570.00 | 388,800 | 19,390.00 |

1,000 average CCU in continuous 1:1 relay calls: 12,960 GB -> $598/month. Do not double-count directions when CCU already counts both players. All 1:1 connections intentionally use TURN (100% policy relay); natural NAT relay frequency is not being estimated from this forced test.

## Alternative: self-hosted LiveKit on Vietnam VPS
No VPS deployed and no provider quote selected. Planning assumption $30-80/node/month before egress, IPv4, operations and HA; NOT a verified vendor offer. Typical 1,000 CCU assumption above requires 6.48 TB/month and ~20 Mbps average egress; 5,000 requires 32.4 TB and ~100 Mbps. Check included transfer, peak throughput and redundancy. CPU capacity cannot be inferred from vCPU count alone.

| Dimension | Cloudflare | Vietnam VPS + LiveKit |
|---|---|---|
| Cost | Metered egress above | Fixed nodes + excess transfer + operations |
| Latency | Anycast; measure actual ISP routes | Potential domestic path benefit, unmeasured |
| Reliability | Managed global network | Own HA, upgrades, monitoring, DDoS defense |
| IP privacy | SFU / mandatory TURN | SFU / mandatory TURN |
| Integration | Current provider | Planned client SDK and server token adapter |

## API, limits and regions
Backend uses rtc.live.cloudflare.com/v1 with Bearer App Secret. sessions/new without SDP must omit body; {} returns HTTP 400. Renegotiate and tracks/close use PUT. Validate per-track errors, not only HTTP status. Resource ownership remains on game server.

Official API: https://developers.cloudflare.com/realtime/sfu/api/ . Limits: 50 requests/second/session, 64 tracks/request; game caps listeners at six and serializes mutations. Inactive cleanup windows around 30 seconds. Sources: https://developers.cloudflare.com/realtime/sfu/platform/limits/ and https://developers.cloudflare.com/realtime/sfu/concepts/negotiation/ .

TURN backend generates short-lived credentials with ttl=300 seconds. Use returned iceServers and refresh before expiry, no hardcoded credentials. Documented maximum TTL 48 hours. Sources: https://developers.cloudflare.com/realtime/turn/generate-credentials/ and https://developers.cloudflare.com/realtime/turn/faq/ .

Official status lists Hanoi HAN, Ho Chi Minh City SGN and Da Nang DAD. TURN global anycast excludes China Network. Listed PoPs do not guarantee ISP routing or 60-100 ms voice. Sources: https://www.cloudflarestatus.com/locations and https://developers.cloudflare.com/realtime/turn/ . Snapshots retained in docs/.

## Keys and operation
Keys ALREADY EXIST and are verified; no new account/key/login required. Keep the provided external credential JSON outside repo and HTTP root, restrict ACLs. Backend accepts HP_VOICE_CREDENTIALS path; mount read-only on replacement server, never bake into image. Enable closed pilot with HP_VOICE_ENABLED=1; default false. For a new host only, owner creates dedicated Realtime SFU app and TURN key in their own Cloudflare account and saves appId, appSecret, turnKeyId, turnKeyToken in an external file. Do not use global account key.

No dashboard login or key creation was performed. Real media tests: node tools/qa/voice_cloudflare_e2e.mjs --live, then python tools/qa/voice_live_correlate.py. See REPORT.md for measured results and limitations.
