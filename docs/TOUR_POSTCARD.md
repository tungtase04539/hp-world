# TOUR-POSTCARD

`installPhoneApps()` installs the `window` listener for `hp3d:postcard-open`.
Open the camera through `openPhone('photo', {tags:['tour'], landmarkId:'…'})`.
The camera also offers an explicit Tour photo checkbox for manual captures.
After a successful nonempty PNG blob, `hp3d:photo-taken` carries only
`{photoId, tags, landmarkId?}`. Existing `photo:saved` practice signals remain.

`js/ui/tour-photos.js` retains at most eight images in RAM for this page session;
reloading clears them. Ordinary untagged photos are excluded from the composer.
No image is uploaded or written to browser storage. Save downloads a PNG; Share
passes a PNG File to Web Share only after the user presses Share. Unsupported
file sharing leaves Save available. Closing cancels asynchronous drawing and
returns focus. The border and stamp decoration are original canvas geometry.

The editable name starts with `net.status().account` after opening the camera.
Stamp totals follow `hp3d:stamp-added`; on opening, the composer also reads
TOUR-STAMPS' `net.tourStamps(undefined, playerId)` or solo key
`hp3d.tour.stamps.solo.v1` when that package is installed. These counts decorate
the postcard only and grant no rewards. CONTENT owns the final bilingual copy
in `content/tour/postcard.json` (`title`, `caption`, placeholders `{name}`, `{n}`).

QA: `node --test tests/tour_postcard.test.mjs`; browser and diag:
`node tools/qa/gpulock.mjs run --gpu igpu -- C:/PROGRA~1/Git/bin/bash.exe tools/qa/tour_postcard.sh`.
Ports 11060–11062. `browser` skips previously completed diag checks. The solo
browser fixture sets the public solo site flag through a source-module response;
it is a runtime check, not certification of a built release artifact.
