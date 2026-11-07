# QAF2 service frame and fishing header

Candidate: working tree at dispatch base `3f2675115755d99b8e5184cdd49b073d73e3b64d`.
Scope is limited to `js/jobs4/service/frame.js`, `css/v2/service.css`,
`css/v2/service_fishing.css`, this report, the focused test, and the browser
probe. The shared kit implementation and generic kit stylesheet remain
unchanged.

The defect reproduced before the repair with the real `createV2Kit`, the
`ngu_dan_song` task at rank `tho`, seed `313`, injected game hour `6.5`, and a
manual task clock. At 1280×720 the frame was 358×720 and water was 0×382 at
(181,127). At 390×844 the frame was 358×844, water was 332×396 at (13,133),
and the quality card was 356×130 at (-11,67), intersecting the water. The
published slot names were also being ignored, so the kit supplied a fallback
title/timer/quality/leave set; the caller's set remained alongside it.
The initial portrait overlap was 332×64px. Baseline raw rects and images are
in `/work/evidence/qaf2/baseline/`; the original selected tests passed 130/130.
The four new real-kit layout cases, using Git source overrides of only the
three production files, all failed against the dispatch base on frame width
(`baseline-real-kit-tests.log`, five failures including their parent test).

The frame now passes `headerElement`, `bodyElement`, and `footerElement` to
`MiniGameFrame`, matching the published G14 contract. Host-owned timer and
quality wrappers carry the `g6-*` layout identity while the kit paints their
inner elements. Timer and quality updates therefore replace only kit content;
the wrappers, slots, and all layout classes survive score and clock updates.
The fallback aliases are retained only for the structural G6 harness.

The service root explicitly removes the generic 358px cap and card chrome,
with selectors that win whether service CSS arrives before or after kit CSS.
Header space is reserved for the timer's normal and urgent states. Fishing
portrait space starts below that header; its water, hint, gauges, and controls
use the existing frame and footer anchors. Controls remain at least 44px and
the camera, scene, input, bow-eye, and cleanup ports are unchanged.
Minimum quality-wrapper heights also preserve the anchor when a provisional
estimate has no grade word; no scoring or grade-boundary rule is changed.

Final real-kit geometry from `/work/evidence/qaf2/browser/`:

| viewport | frame | water | quality | timer |
| --- | --- | --- | --- | --- |
| 1280×720 | 1280×720 | 868×384 at (180,126) | 144×68 at (1112,90) | 168×58 at (1088,24) |
| 390×844 | 390×844 | 366×300 at (12,184) | 112×60 at (266,72) | 128×52 at (250,12) |

The quality card has zero intersection with water in both layouts. Initial,
250ms, 500ms, and trusted-input snapshots keep the same frame, timer, quality,
and slot rectangles. Each layout also has exactly one header/body/footer,
timer, quality, and leave slot, with zero fallback title/timer/quality/leave
duplicates. Evidence includes PNGs, rect JSON, trusted keyboard/touch input
traces, cleanup results, and zero page, console, or request errors. The probe
ran 24 real-kit mounts: six service jobs × two viewports × two stylesheet
orders. It used Chromium 156 with ANGLE SwiftShader for functional evidence;
it makes no GPU or performance claim and does not claim production wiring or
payout.

The focused real-kit test separately advances to five seconds remaining,
checks the urgent timer line, keeps the complete timer/quality rects stable,
verifies delegated hold input and camera/scene updates, and cancels via the
real leave button. The full-stage fishing probe uses four trusted scheduled
actions through the first retrieval, including a scored hook: quality changes
from 0.8 to approximately 0.875 through the unchanged task reducer. Its
display-only 1.0/1.25 kit repaints are recorded separately from those inputs.

Intermediate QA failures remain labelled in evidence. The first new browser
driver passed an object to the stage's string-valued `plan` argument and
requested touch input in the desktop context; this was corrected in the
driver. Stronger geometry checks then caught the timer's urgent line growing
into quality, which the reserved timer height fixes. The currently selected
130 tests retain all passing names; the new parent and four real-browser
cases bring the final total to 135. Logs are `final-tests-2.log` and
`browser.log`; `browser/summary.json` includes source hashes.

Commands and results:

```text
timeout 240 node --import ./tests/net/register.mjs --test --test-concurrency=1 \
  tests/v2/g6a_client.test.mjs tests/v2/g6c_client.test.mjs \
  tests/v2/g6e_mount.test.mjs tests/v2/g14_models.test.mjs \
  tests/v2/qaf2_service_frame.test.mjs
135 passed, 0 failed, 0 skipped

timeout 900 node tools/qa/qaf2_service_frame.mjs --root . \
  --out /work/evidence/qaf2/browser
24/24 real-kit mounts passed; 0 page/console/request errors
```

Cleanup was checked twice for every mount and after a post-disposal keyboard
input. DOM children and live scene, camera, asset, and input counts returned
to zero; camera/scene/SFX cleanup ran once. Existing G6 host checks for real
production Jobs4 wiring, settlement, authority, and GPU review remain outside
this scoped UI composition task.

STATUS: GO
