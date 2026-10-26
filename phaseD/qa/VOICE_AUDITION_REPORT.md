# VOICE AUDITION ? 27/10/2026

**K?t qu? b?n giao:** ?? chu?n b? b? nghe n?i b? 30 c?u v? trang ghi ch?; **kh?ng b?t production, kh?ng push/deploy, kh?ng t?o gi?ng m?i**.

## 1. B?ng k? to?n b? NPC voice

Ngu?n s? li?u l? [`content/audio/manifest.json`](../../content/audio/manifest.json) (150 voice, t?ng 284,271 gi?y) v? provenance t??ng ?ng. M?i d?ng d??i ??y l? m?t vai/gi?ng v? bao ph? to?n b? s? c?u c?a vai; b?ng t?ng c?u (150 d?ng) n?m ? [`VOICE_INVENTORY.csv`](voice-audition/VOICE_INVENTORY.csv).

| Vai / nh?n v?t | Tu?i / gi?i | S?c gi?ng trong catalog | S? c?u | Th?i l??ng | Ngu?n t?o | Tr?ng th?i | L? do quarantine |
|---|---|---|---:|---:|---|---|---|
| V05 / Kh?i Lotis | tr? / nam | northern | 20 | 46,901 s | ElevenLabs v3 qua ai33; `elevenlabs_9KM1cGGyC93zv9n4CkYl` | internal-pilot; human-audition-pending; quarantine; production-disabled | Ch?a nghe ch? d? ?n duy?t; STT/QA ch? kh?ng thay cho nghe |
| V06 / Yuna | tr? / n? | northern | 20 | 53,304 s | ElevenLabs v3 qua ai33; `elevenlabs_aHC3XZOMg3HZuXVYK6hy` | internal-pilot; human-audition-pending; quarantine; production-disabled | Nh? tr?n; c?n nghe tu?i/di?n xu?t/gi?ng H?i Ph?ng |
| V07 / Hi?u Tr?n | trung ni?n / nam | northern | 20 | 35,746 s | ElevenLabs v3 qua ai33; `elevenlabs_WVkYyTxxVgMOsw1IIVL0` | internal-pilot; human-audition-pending; quarantine; production-disabled | Nh? tr?n |
| V08 / Mai Ho?ng | trung ni?n / n? | standard; northern unverified | 20 | 40,250 s | ElevenLabs v3 qua ai33; `elevenlabs_szlbmCOTZzG1seZ82nZs` | internal-pilot; human-audition-pending; quarantine; production-disabled | Catalog ch?a x?c nh?n B?c/HP; c?n nghe ng??i |
| V13 / Eldrin | gi? / nam | multilingual character; northern unverified | 30 | 50,070 s | ElevenLabs v3 qua ai33; `elevenlabs_LvmvHEBEmMJBJw9UuhwO` | internal-pilot; human-audition-pending; quarantine; production-disabled | Tu?i/HP l? m? t? catalog, ch?a ???c owner nghe duy?t |
| V14 / Chieko | gi? / n? | multilingual character; northern unverified | 40 | 58,000 s | ElevenLabs v3 qua ai33; `elevenlabs_xE6NbKmUvY3BhBzNAYsV` | internal-pilot; human-audition-pending; quarantine; production-disabled | Nh? tr?n |
| **T?ng** | 6 vai |  | **150** | **284,271 s** |  | **production:false** | **OV6 NO-GO** |

Ph?n b? nh?m: traffic 32, greeting 30, tutorial 28, hawker 20, weather 20, task 16, story 4. `content/npc4/voice_manifest.json` (N4) hi?n ch? l? text/clip-name hooks v? t? ghi **no recorded audio yet**; kh?ng c? clip N4 ?? ch?p ho?c audition. OV6 ghi ch?nh x?c: `manifest production:false; audio pilot/internal-pilot, human-audition-pending, quarantine; quy?n ph?t h?nh ch?a duy?t`.

## 2. B? nghe 10 ph?t

- M? [`NGHE_THU.html`](voice-audition/NGHE_THU.html). C? l?c vai/nh?m, 30 player, c?u VI/EN, v? textarea **L?u ghi ch?** (localStorage c?a m?y nghe).
- T?m t?t/metadata: [`NGHE_THU.md`](voice-audition/NGHE_THU.md); b?ng ?? 150 entry: [`VOICE_INVENTORY.csv`](voice-audition/VOICE_INVENTORY.csv).
- M?u g?m 5 c?u/vai (30 OGG), ph? tr?/trung ni?n/gi?, nam/n?, giao th?ng/ch?o/rao/th?i ti?t/nhi?m v?/tutorial/story. M?t s? c?u c? N/L ho?c kh?u ng? ?? nghe ch?t v?ng; ??y l? m?u audition, kh?ng ph?i ch?ng nh?n.
- File m?u ???c ch?p t? `C:/Users/Admin/hp-world-work/ai33/pilot/voice_v2/voice/*.ogg`; SHA256 t?ng file kh?p manifest. Kh?ng d?ng reel thay cho t?ng clip.

## 3. Ngu?n, quy?n v? gi?i h?n

- ai33 pilot ???c ch? d? ?n cho ph?p t?o; h? s? repo ghi `owner-authorized-ai33-pilot-2026-10-24`, pipeline ElevenLabs `eleven_v3`, v? 6 voice ID ? `ai33/pilot/selected-voices.json` / `docs/ai/ENV5_VOICE_V2.md`.
- Ph?m vi trong h? s? l? pilot n?i b?; repo kh?ng c? x?c nh?n quy?n ph?t h?nh th??ng m?i/upstream cho t?ng voice. V? v?y kh?ng suy di?n quy?n t? vi?c audio t?o th?nh c?ng.
- `docs/ai/ENV5_VOICE_V2.md`/summary ghi r? ch?a x?c nh?n ng? ?i?u H?i Ph?ng, tu?i b?ng nghe th?c t?; STT ch? l? QA v?n b?n. C?c c? ph?t ?m/retake v?n c?n ng??i nghe.

## 4. C?ng t?c production ?? chu?n b? (?ang t?t)

?? commit chu?n b?:

- [`content/audio/production_approval.json`](../../content/audio/production_approval.json): `enabled:false`, scope `roles`, danh s?ch r?ng.
- [`tools/audio_production_gate.mjs`](../../tools/audio_production_gate.mjs): production ch? h?p l? khi c? approver, ng?y duy?t v? t?t c? 6 vai ???c duy?t.
- [`tools/voice_production_toggle.mjs`](../../tools/voice_production_toggle.mjs): l?nh b?t/t?t nguy?n t? cho manifest + danh s?ch duy?t, ??ng b? `js/audio_catalog.js`.
- [`tests/voice_production_gate.test.mjs`](../../tests/voice_production_gate.test.mjs): kh?a m?c ??nh t?t, t? ch?i duy?t thi?u vai, ch?p nh?n ?? vai c? ng??i/ng?y.

**L?nh/b??c b?t ch?nh x?c sau khi ch? d? ?n duy?t ?? c? 6 vai:**

```powershell
node tools/voice_production_toggle.mjs --enable --roles=V05,V06,V07,V08,V13,V14 --approver="TEN_CHU_DU_AN" --date=YYYY-MM-DD
node --test tests/voice_production_gate.test.mjs tests/audio.test.mjs
node tools/check_assets.mjs
```

L?nh tr?n m?i ??t `content/audio/manifest.json.production=true`; hi?n t?i ch?a ch?y. N?u c?n t?t l?i:

```powershell
node tools/voice_production_toggle.mjs --disable
```

## 5. Ki?m tra ?? ch?y

- `node --test tests/voice_production_gate.test.mjs tests/audio.test.mjs`: **13/13 pass**.
- `node tools/check_assets.mjs`: **Audio 422 file-pair/hash checks pass**, Horizon 1684 pass.

**Tr?ng th?i cu?i:** s?n s?ng cho ch? d? ?n nghe duy?t; NPC voice v?n quarantine v? ch?a c? quy?n ph?t h?nh.
