# UI3 icons ? C-ICONS

Import `icon` from `js/ui3/icon.js`. It returns an SVG DOM element with an external `<use>` referencing `assets/ui3/icons.svg#u3-<name>`. Geometry is 24?24, fill none, currentColor, 1.75px round stroke. No CSS, fonts, network calls, game state or global installation is required. Icons inherit their parent colour in both themes.

```js
import { icon, resolveIconName, ICON_NAMES, LEGACY_ICON_MAP } from './ui3/icon.js';
button.setAttribute('aria-label', 'M? b?n ??');
button.append(icon('map', {size: 24})); // decorative inside a labelled control
status.append(icon('check', {size: 18, label: '?? ??ng tem'}));
```

The default size is 24. Size must be a positive finite number. A nonblank label creates `role="img"` and `aria-label`; otherwise SVG is `aria-hidden="true"`. All SVGs are nonfocusable. Labels are attributes, never HTML or SVG text. Icon-only buttons must have their own Vietnamese aria-label and a 44px minimum touch target. Invalid or unknown names throw before DOM creation. `ICON_NAMES`, `ICON_ALIASES`, `LEGACY_ICON_MAP` are frozen exported contracts. Existing port-kit and consumers remain intact; migration is opt-in.

## Fourteen app glyphs

`map`, `flag`, `messages`, `friends`, `shop`, `stamp`, `talent`, `club`, `home`, `quan`, `activities`, `camera`, `settings`, `guide`. `shop` is the bag for V? & c?a h?ng; `wallet` is the separate wallet glyph in the bento. `guide` comes from the quests screen open book (the home reference has only the settings system icon).

## Provenance and coverage

`icons.json` records the source file, source line, child-geometry SHA256, normalization notes and complete alias table. All 177 distinct 24px SVG bodies in the 32 approved artboards are retained, including minor screen variants; crown retains its 24?20 paths centred in 24?24. Background artwork, map diagrams, portraits, decorations and charts are not icons. The 13 primary app glyphs present on Phone Home use its exact paths; the fourteenth is the open book from Phone Quests. The filled location-pin centre inherits currentColor instead of baking in a night colour.

Eleven existing controls have no glyph in those artboards: mic, bell, cloud, rain, fog, storm, minus, trophy, anchor, eye-off, fullscreen. Their original project paths are preserved, two-tone paint removed, and stroke normalized to 1.75. Connectivity alias `network` uses the existing link glyph; the home designs express connectivity as HTML text plus a dot. No new artwork or AI image is created.

## Available symbol names

`clock-brand`, `sun-brand`, `arrow-right`, `stamp-brand`, `wallet-brand`, `arrow-up-brand`, `moon-brand`, `phone`, `pin`, `flag`, `arrow-up`, `sun`, `coin`, `scooter`, `jump`, `run`, `interact`, `messages`, `smile`, `pin-night`, `moon-hud`, `coins`, `messages-rounded`, `friends-wheel`, `chat-smile`, `heart`, `wave`, `laugh`, `follow`, `hourglass`, `camera`, `logout-wheel`, `close`, `stamp`, `mic-off`, `chevron-right`, `lightbulb`, `speaker`, `turn-right`, `straight`, `moon-driving`, `helmet`, `fuel`, `repair`, `close-brand`, `check-brand`, `identity`, `check`, `error`, `warning`, `check-circle`, `info`, `play-entry`, `user-landing`, `devices`, `pin-landing`, `home`, `friends`, `clock-landing`, `opera`, `quan`, `temple`, `statue`, `waves`, `market`, `port`, `chevron-down`, `menu`, `shield`, `settings-loading`, `clock`, `chevron-queue`, `walk-queue`, `back`, `flame`, `spark-small`, `play`, `tea`, `navigate`, `token`, `kite`, `fishing`, `flash-off`, `grid`, `activities`, `pose`, `back-chat`, `call`, `more`, `pin-filled`, `send-chat`, `read-receipt`, `lifebuoy`, `send`, `user`, `bell-off`, `report`, `block`, `star`, `sailboat`, `calendar`, `chevron-club`, `chat-club`, `door`, `back-friends`, `user-add`, `bike`, `friend-add`, `briefcase`, `plus`, `eye`, `wallet`, `talent`, `map`, `shop`, `club`, `settings`, `moon`, `lock`, `friends-house`, `friend-invite`, `edit`, `box`, `search`, `museum`, `sun-rays`, `work`, `layers`, `locate`, `close-map`, `walk`, `motorcycle`, `boat`, `search-messages`, `gift`, `download-message`, `ride`, `call-missed`, `compose`, `pause`, `order`, `bowl`, `bun`, `bread`, `warning-quan`, `pot`, `history`, `flower`, `spark`, `target`, `guide`, `moon-settings`, `chevron-settings`, `theme-auto`, `sun-settings`, `info-settings`, `graphics`, `keyboard`, `switch-controls`, `link`, `logout`, `cloud-check`, `lightbulb-stamps`, `lock-stamps`, `info-talents`, `chat-pair`, `compass`, `home-talent`, `fishing-boat`, `lock-talents`, `refresh`, `receipt`, `wardrobe`, `wheel`, `sofa`, `download`, `upload`, `mic`, `bell`, `cloud`, `rain`, `fog`, `storm`, `minus`, `trophy`, `anchor`, `eye-off`, `fullscreen`, `crown`.

## Old port-kit ? UI3

| Old name | UI3 symbol |
|---|---|
| `settings` | `settings` |
| `close` | `close` |
| `back` | `back` |
| `map` | `map` |
| `chat` | `messages` |
| `mic` | `mic` |
| `mic-off` | `mic-off` |
| `speaker` | `speaker` |
| `bag` | `shop` |
| `wardrobe` | `wardrobe` |
| `shop` | `shop` |
| `quest` | `flag` |
| `passport` | `stamp` |
| `club` | `club` |
| `friends` | `friends` |
| `group` | `friends` |
| `mail` | `messages` |
| `gift` | `gift` |
| `bell` | `bell` |
| `feedback` | `messages` |
| `camera` | `camera` |
| `phone` | `phone` |
| `coin` | `coin` |
| `car` | `scooter` |
| `location` | `pin` |
| `compass` | `compass` |
| `sun` | `sun` |
| `cloud` | `cloud` |
| `rain` | `rain` |
| `fog` | `fog` |
| `storm` | `storm` |
| `clock` | `clock` |
| `lock` | `lock` |
| `save` | `download` |
| `share` | `upload` |
| `plus` | `plus` |
| `minus` | `minus` |
| `star` | `star` |
| `trophy` | `trophy` |
| `check` | `check` |
| `info` | `info` |
| `warning` | `warning` |
| `search` | `search` |
| `menu` | `menu` |
| `more` | `more` |
| `chevron` | `chevron-right` |
| `jump` | `jump` |
| `interact` | `interact` |
| `vehicle-enter` | `scooter` |
| `vehicle-exit` | `logout` |
| `emote` | `smile` |
| `wave` | `wave` |
| `seat` | `sofa` |
| `tea` | `tea` |
| `applause` | `wave` |
| `merit` | `star` |
| `ticket` | `receipt` |
| `flag` | `flag` |
| `anchor` | `anchor` |
| `eye-off` | `eye-off` |
| `fullscreen` | `fullscreen` |
| `heart` | `heart` |
| `edit` | `edit` |
| `logout` | `logout` |
| `shield` | `shield` |

`ICON_ALIASES` also includes semantic app names (quests/stamps/talents/house/book), navigation and people aliases. `chat` resolves to `messages`; the club screen variant is `chat-club`.

## Validation

Run `node --test tests/ui3_icons.test.mjs tests/uikit.test.mjs tests/hud.test.mjs`. UI3 tests verify manifest/sprite/API agreement, source geometry, every legacy mapping, accessibility, safe attribute handling and the Pages allowlist. When the external design checkout exists, every 24px SVG occurrence in all 32 artboards is verified against the sprite. Set UI3_DESIGN_DIR to override its location. QA galleries and evidence stay outside the release.
