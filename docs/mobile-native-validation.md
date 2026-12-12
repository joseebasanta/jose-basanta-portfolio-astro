# Mobile-native improvements

Validated on `codex/animation-review-fixes`; the user has approved promotion to `main`.

## Results

Validated on December 11, 2026:

- All 38 browser checks passed (2.5 minutes): the existing animation/focus suite
  plus six mobile-native checks.
- Build passed with zero Astro errors, warnings, or hints.
- Lint, Prettier checks for changed files, and `git diff --check` passed.
- Physical-phone verification is pending; the checks below identify its scope.

## Changes and reasons

| Area                    | Change                                                                                                                                      | Reason                                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Viewport                | Add `viewport-fit=cover` and `interactive-widget=resizes-content`. Keep pinch zoom available.                                               | Allow safe-area-aware content and keyboard resizing without restricting magnification.                     |
| Browser chrome          | Provide theme-color metadata for both system preferences, matching the portfolio's dark background.                                         | Avoid a mismatched browser/status-bar color. The site itself stays dark in both preferences.               |
| Safe areas              | Centralize `env(safe-area-inset-*)` values and pad page content, modal headers, close buttons, and the carousel.                            | Keep content and controls clear of notches and the home indicator in both orientations.                    |
| Short landscape screens | Budget carousel height for navigation, close controls, and safe areas.                                                                      | Prevent controls from being clipped when viewport height is limited. Desktop carousel sizing stays intact. |
| Tap targets             | Use at least 44 px targets for buttons, navigation, and profile links on coarse pointers. Allow the shared header to wrap.                  | Make controls easier to reach without squeezing or overlapping labels on small screens.                    |
| Touch feedback          | Suppress native tap flashes and give controls immediate press feedback. Keep button labels unselectable.                                    | Avoid competing browser flashes and accidental label selection; body text remains selectable.              |
| Hover                   | Gate custom hover rules and thumbnail hover selection behind `(hover: hover) and (pointer: fine)`. Ignore touch input in the magnetic demo. | Prevent sticky hover styles, phantom thumbnail selections, and displaced controls after a tap.             |
| Scrolling and zoom      | Keep native thumbnail scrolling, contain horizontal overscroll, and allow `pan-y pinch-zoom` on the custom card stack.                      | Preserve native scrolling and magnification while custom horizontal card swipes still work.                |
| Modal overscroll        | Suppress root overscroll only while a modal is open.                                                                                        | Keep the background still behind a modal while retaining normal document overscroll outside it.            |

## Automated checks

`tests/mobile-native.spec.ts` adds mobile coverage for:

- Viewport metadata, zoom availability, theme colors, control selection, and selectable body text.
- Target dimensions, press feedback, hover capability gating, and modal overscroll cleanup.
- Portrait 390 × 844, landscape 844 × 390, and short landscape 568 × 320 layouts
  with representative safe-area values.
- Native horizontal thumbnail scrolling, emulated touch card swipes, and background scroll stability.
- Small 320 px layouts and landscape rendering across all four portfolio routes.
- Touch input on the magnetic-button demo.

Run all interaction tests against the existing development server:

```sh
ASTRO_TELEMETRY_DISABLED=1 npm run dev -- --background --port 4321
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium npm run test:animations
```

Omit the executable-path override when using Playwright's installed Chromium.
The suite blocks external analytics and live-preview requests to keep checks deterministic.

## Physical-phone verification remains

The mobile-native skill requires: “Test on hardware before calling it done.”
This Cloud environment provides browser automation, not a connected physical phone.
Safe-area tests override the env-backed CSS tokens to check layout geometry; they
do not reproduce Safari's real notch values or browser chrome.

Confirm these on iOS Safari and Android Chrome:

1. Check portrait and landscape with the address bar visible and collapsed. Close
   buttons, carousel navigation, and final paragraphs must stay above the home indicator.
2. Tap and long-press controls. Check for sticky hover, native tap flashes, accidental
   label selection, and perceptible tap delay. Body text should remain copyable.
3. Swipe thumbnails, drag cards, and pinch zoom. Verify touch feel, scroll physics,
   and zoom on an actual phone, including an older device.
4. Scroll to the edges of an open modal and dismiss it. The background should stay
   still, and ordinary page scrolling should resume after closing.

Browser screenshots are saved under `/tmp/portfolio-mobile-native/` in this Cloud workspace.
