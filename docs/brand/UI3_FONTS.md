UI3 fonts are self-hosted under `assets/fonts/`; `css/ui3/fonts.css` is the only owner of `@font-face`. Font families and type scales are owned by the UI3-CORE token generator. This package does not change screen layouts.

- Baloo 2: 600, 700, 800, from `@fontsource/baloo-2@5.3.0`.
- Be Vietnam Pro: 400, 500, 600, 700, from `@fontsource/be-vietnam-pro@5.2.8`. Existing font files are preserved byte for byte; 500 supplies the design's micro text.
- Saira Condensed: 600, 700, from `@fontsource/saira-condensed@5.3.0`.

Every weight includes Vietnamese, Latin Extended and Latin WOFF2 with upstream unicode ranges, normal style and `font-display: swap`. No font CDN, JavaScript font loader or player data transfer is needed. Two preloads on the game entry cover only the initially visible UI regular Vietnamese and Latin subsets; display/data faces and other weights load when used. The old `css/brand_fonts.css` remains a compatibility import. Public pages and standalone QA pages link the shared stylesheet directly.

SIL OFL 1.1 and copyright notices are included per family under `assets/fonts/LICENSES/`, also included in the Pages allowlist. Exact package URLs, versions, file sizes and SHA-256 hashes are recorded in `ui3-fonts.json`. Fonts are licensed upstream assets, not generated artwork.

To reproduce: download the three pinned npm tarballs identified in `ui3-fonts.json`, extract each into `<source>/<package-id>/package/`, then run `node tools/vendor_ui3_fonts.mjs <source>`. The importer refuses to overwrite existing immutable font URLs with different bytes. Preserve `?v=2` on Be Vietnam Pro: historical v1 font URLs were served with corrupt bytes and cached for one year. Future changed bytes require a new filename or cache revision.

Validation: `node --test tests/ui3_fonts.test.mjs tests/uikit.test.mjs tests/pages/build_pages.test.mjs tests/pages/release_asset_refs.test.mjs tests/pages/site_network.test.mjs`. The existing Pages cache regression follows the shared stylesheet and retains its `v >= 2` and real-file checks. Browser evidence uses `tools/qa/ui3_fonts.mjs <built-pages-directory> <evidence-directory>` on ports 15040–15041 with gpulock. It captures the real game plus a labelled type specimen, checks actual custom font glyph use through Chrome DevTools, and compares with the supplied day/night phone samples. The specimen is a QA-only overlay and never ships.

Unicode: all precomposed Vietnamese (NFC) glyphs are included. An additional raw NFD probe exposes a pre-existing upstream subset limitation: standalone U+0302/U+0306/U+031B are absent, so some decomposed accent clusters use the system fallback. The game's textfilter/quickchat normalize player input to NFC. Do not silently edit upstream binaries at existing immutable URLs to address this; any future broader Unicode subset needs new filenames and provenance. The QA report records this advisory separately from the required NFC assertions.
