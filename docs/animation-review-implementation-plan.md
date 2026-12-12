# Animation review implementation plan

Status: implemented and validated; the user has approved promotion to `main`.

Branch: `codex/animation-review-fixes`

Base: `origin/main` at `7cdfed9`.

## Goal

Address the seven animation review findings on this branch, validate the result,
and let the user review it before merging into `main`. The implementation changes
interaction behavior and keeps the portfolio content and layout intact.

Use the installed Motion library for new or updated interaction animations, as
required by `AGENTS.md`. Follow the timing, easing, keyboard, and reduced-motion
guidance in `/workspace/.agents/skills/review-animations/STANDARDS.md`.

## 1. Make carousel navigation responsive

Findings: ignored rapid inputs and animated keyboard navigation.

Files: `src/components/ui/card-deck-carousel.tsx` and
`src/components/ui/card-deck-carousel.css`.

- Replace the timer-based busy lock with navigation state that records every
  requested step, including reversals and wrapping from the last image to the first.
- Update the requested selection immediately. Retarget interrupted motion from
  its current visual state toward the latest requested selection, rather than
  blocking inputs or replaying a long queue of animations.
- Use Motion to manage the pointer transition and its completion. Start with a
  200 ms transition using `cubic-bezier(0.23, 1, 0.32, 1)`, then inspect the result.
  Remove conflicting CSS transitions on properties managed by Motion.
- Arrow keys and keyboard activation of the previous/next buttons must change
  the image immediately. Cancel obsolete motion and completion callbacks so they
  cannot override a newer keyboard selection.
- Preserve direct dragging, pointer capture, image order, accessible announcements,
  and autoplay's existing pause conditions. Reset pending animation state on unmount.

Acceptance: three Next inputs approximately 60 ms apart advance three images;
Next followed quickly by Previous returns to the original image; keyboard
navigation has no flying transform or animation delay; interrupted dragging and
repeated opening/closing leave no stale state.

## 2. Make project drawers open and close promptly

Findings: overlong entrance with deferred preview loading and slow-starting exit.

Files: `src/pages/index.astro` and `src/styles/portfolio.css`.

- Use a 400 ms pointer entrance and a 200 ms exit, with the standards' drawer
  curve `cubic-bezier(0.32, 0.72, 0, 1)`.
- Coordinate the backdrop with these phases so the panel and overlay finish together.
- Start loading a project's live preview when the dialog opens, independently
  of animation completion. Preserve close-time iframe cleanup and open-state guards.
- Cancel or retarget the active entrance when dismissal happens before it ends.
- Thread the activation method into opening and closing: keyboard actions should
  skip spatial movement. Reduced motion should also avoid spatial movement.
- Preserve Escape, backdrop dismissal, focus restoration, scroll reset, and the
  external close-button positions, including the About panel.

Acceptance: entry stays within the 500 ms drawer limit; closing responds immediately;
preview loading begins before entrance completion; closing during entry and
reopening never leaves a stuck backdrop, locked scroll, or a late iframe load.

## 3. Simplify filter navigation feedback

Finding: a 700 ms decorative shimmer runs on navigation, including keyboard activation.

Files: `src/styles/portfolio.css` and `src/pages/index.astro`.

- Remove the shimmer keyframes, `data-highlight` state, and animation lifecycle code.
- Retain the immediate selected text color, `aria-current`, focus indication,
  filtering, hash navigation, and existing click sound.

Acceptance: pointer clicks, Enter, repeated activation, and browser Back/Forward
select the correct view immediately without shimmer or stale highlight attributes.

## 4. Correct reduced-motion behavior

Findings: thumbnail magnification and experience text displacement remain active.

Files: `src/components/portfolio/ProjectGallery.astro` and
`src/components/portfolio/AboutDialog.astro`.

- Keep thumbnail growth at zero under reduced motion, giving every thumbnail a
  scale of 1 and no proximity-driven translation. Keep selection and focus visible.
- Keep experience role text stationary under reduced motion. Convey the active
  state with color and icon opacity; reserve icon space if needed to avoid shifting text.
- Keep useful non-spatial feedback, with a 200 ms fade where appropriate, while
  respecting keyboard navigation and the project's global reduced-motion styles.
- Recheck keyboard focus in galleries and experience rows so it does not start
  decorative movement. Pointer hover can retain its existing motion when allowed.
- Apply preference changes while the page is open, resetting any active transform.

Acceptance: reduced-motion thumbnails stay the same size and position during hover
and focus; experience text does not move; toggling the preference mid-interaction
removes movement without losing selection, focus, or link usability.

## 5. Validate and prepare for user review

- Run the project's build, lint, formatting checks for changed files, and `git diff --check`.
  Separate pre-existing failures from failures introduced by this work.
- Add focused browser regression checks for rapid input, direction reversals,
  keyboard selection, reduced-motion transforms, and interruption during drawer entry.
  Check outcomes and final state rather than copying implementation details into tests.
- Check desktop and mobile viewport sizes, fine and coarse pointers, and both
  reduced-motion preferences. Exercise the shared galleries in Banesco and Wallet
  and the Visual Craft carousel.
- Verify Escape, backdrop dismissal, focus restoration, autoplay pause behavior,
  thumbnail scrolling, and the About close button remain functional.
- Smoke-check `/about`, `/playground`, and `/work/nimbus-expense-tracker` for shared
  motion regressions. Save short before/after captures of the affected interactions.
- Report the completed changes, checks, and any limits of emulation. Offer a branch
  preview for the user to open on request; do not merge or push changes to `main`
  until the user has reviewed the result and explicitly asks to proceed.

## Suggested implementation commits

1. Fix carousel interruption and keyboard navigation.
2. Adjust drawer timing, cancellation, and preview loading.
3. Remove filter shimmer and fix reduced-motion transforms.
4. Add focused regression checks and record validation results.

Implementation and reproduction details are recorded in
[animation-review-validation.md](animation-review-validation.md).
