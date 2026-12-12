# About panel polish

Validated on `codex/animation-review-fixes`; the user has approved promotion to `main`.

## Design decisions

| Before                                                                          | After                                                                                                                                                          | Why                                                                         |
| ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Heading sat below the portrait's top edge; section gaps were inconsistent.      | Align the desktop heading and portrait, tighten section spacing, and add quiet dividers between later sections.                                                | Give the panel a consistent reading rhythm.                                 |
| Bio paragraphs all had the same emphasis.                                       | Give the introduction stronger contrast and keep supporting paragraphs quieter. Use a comfortable reading measure and pretty wrapping.                         | Make the opening message easier to scan.                                    |
| Mobile put a large portrait below the entire bio.                               | Place a compact portrait beside the heading on narrow panels; retain the large desktop portrait.                                                               | Introduce the person immediately and remove unnecessary scrolling.          |
| Experience roles shifted on hover; link arrows appeared only after interaction. | Reserve a column for a quiet external-link arrow. Keep company, role, and dates stationary; brighten and move only the arrow by 2 px on precise-pointer hover. | Data stays aligned and links are discoverable on touch devices.             |
| Mobile roles and dates were detached from the company name by right alignment.  | Group role and date below the company on the left, with natural wrapping.                                                                                      | Keep each experience readable as one unit on small screens.                 |
| Principle titles and descriptions ran together.                                 | Separate each title from its description, reduce description emphasis, and keep numbered columns aligned.                                                      | Improve scanning without changing the principles.                           |
| The About entrance was a CSS keyframe; closing disappeared immediately.         | Use interruptible Motion transitions with a matching backdrop: 250 ms entry, 200 ms exit, and an 8 px vertical offset.                                         | Opening and dismissal read as the same surface and respond to interruption. |
| Keyboard readers had no explicit scroll-region stop.                            | Add a named focusable reading region, PageDown support through native scrolling, and predictable Tab wrapping inside About.                                    | Let keyboard users read and navigate without losing their place.            |
| A text-selection drag could end outside the panel.                              | Require a backdrop press to start outside About before accepting backdrop dismissal.                                                                           | Selecting and copying text should not close the panel.                      |

The external close-button placement, work history, destinations, principles, and
personal photos are preserved. The bio's spelling of “collateral” is corrected.
Smaller portrait image variants support the compact header.

## Motion and accessibility

- Purpose: occasional panel transitions provide spatial continuity; link feedback
  confirms interactivity without moving readable information.
- Tool: the existing Motion library, using transform and opacity for movement.
- Curve: `cubic-bezier(0.23, 1, 0.32, 1)`.
- Link feedback: 160 ms; the arrow keeps its own reserved space.
- Keyboard activation and reduced-motion preferences skip panel movement.
- Keyboard focus feedback is immediate. Escape closes About and restores trigger focus.
- The close control remains outside the panel and advertises the Escape shortcut.
- Body copy remains selectable. No new gestures or scroll interception are introduced.

## Validation

- All 50 desktop/mobile browser checks passed (3.0 minutes), including 12 focused
  About-panel cases.
- Build passed with zero Astro errors, warnings, or hints.
- Lint, Prettier checks for changed files, and `git diff --check` passed.
- Desktop, tablet, and mobile screenshots were inspected, along with transition
  frames recorded at half speed.

`tests/about-panel.spec.ts` covers intro layout and narrow-panel overflow, stationary
experience text, interrupted transitions and cleanup, focus cycling and PageDown,
text-selection/backdrop behavior, and preference changes during entry.

```sh
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium npm run test:animations -- about-panel
```

The full interaction suite also checks the existing project drawers, image galleries,
mobile safe-area layouts, and reduced-motion behavior. These are browser checks;
physical-phone Safari behavior remains unverified in this Cloud environment.

Before/after captures for desktop, tablet, and mobile are saved in
`/tmp/portfolio-about-polish/` in this Cloud workspace.
