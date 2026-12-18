# Jose Basanta — Portfolio

Personal UI/UX & product design portfolio. Astro + Tailwind CSS v4 + Motion, statically
generated.

The homepage draft uses a dark, responsive gallery with project previews, a manually
controlled featured carousel, and a playground filter. Projects are sample concepts;
the biography and contact information can be personalized later. See
[the desktop preview](docs/previews/dark-desktop.webp) and
[the mobile preview](docs/previews/dark-mobile.webp).

Vercel's GitHub integration uses `vercel.json` to install from the npm lockfile,
run the production build (including Astro checks), and publish `dist/`.

## Stack

- **[Astro](https://docs.astro.build)** — static-first framework, TypeScript strict mode.
- **[Tailwind CSS v4](https://tailwindcss.com)** — via `@tailwindcss/vite`, CSS-first config
  (`@theme` in `src/styles/tokens.css`). No `tailwind.config.js`.
- **[Motion](https://motion.dev)** (`motion`, formerly Framer Motion) — used two ways:
  - **Vanilla**, inside `<script>` tags in `.astro` components (`animate`, `inView`, `scroll`)
    for lightweight, JS-framework-free animation.
  - **React**, via `@astrojs/react` + `motion/react`, for interactive islands that need
    local state (e.g. mouse tracking).
- **npm** as the package manager. (pnpm would save disk/install time via its shared store,
  but isn't worth the extra tool for a single-maintainer portfolio repo — every static host
  auto-detects npm with zero config.)

All animated components check `prefers-reduced-motion` and render fully visible/static when
it's set — nothing depends on JS running to become visible.

## Structure

```text
src/
├── components/
│   ├── portfolio/   # Project gallery for the home page
│   └── ui/          # Card deck carousel (React island)
├── layouts/
│   └── BaseLayout.astro  # <head>, meta tags, SEO, Open Graph/Twitter cards
├── pages/
│   ├── index.astro       # Profile, project gallery and project dialogs
│   └── about.astro       # About page: bio, experience, principles, gallery
└── styles/
    ├── tokens.css   # Design tokens as CSS variables, wired into Tailwind via @theme
    └── global.css   # @import "tailwindcss", base layer, reduced-motion safety net
public/
├── fonts/           # Drop font files here, @font-face them in global.css
└── og-default.png   # Placeholder Open Graph image — replace with a real one
```

Import alias: `@/*` resolves to `src/*` (see `tsconfig.json`).

## Commands

| Command                | Action                                             |
| :--------------------- | :------------------------------------------------- |
| `npm run dev`          | Start the dev server at `localhost:4321`           |
| `npm run build`        | Type-check (`astro check`) then build to `./dist/` |
| `npm run preview`      | Preview the production build locally               |
| `npm run lint`         | Lint with ESLint                                   |
| `npm run lint:fix`     | Lint and auto-fix                                  |
| `npm run format`       | Format with Prettier                               |
| `npm run format:check` | Check formatting without writing                   |

## Mixpanel

Set `PUBLIC_MIXPANEL_TOKEN` to the **Project Token** under Mixpanel's **Project Settings**.
Add it to the **Production** environment in Vercel and rebuild the site. Set
`PUBLIC_MIXPANEL_REGION` to `EU` or `IN` if the Mixpanel project uses that data region.
The default region is `US`. These are build-time settings for the static site.

In Mixpanel Insights, use **Page Viewed** with a breakdown by `page_path` for visits,
and **Project Opened** with a breakdown by `project_id` for project interest.
Analytics stays inactive in the dev server and in builds without a project token.

## Before deploying

- [ ] Confirm the public `site` URL in `astro.config.mjs` if you add a custom domain.
- [ ] Replace `public/og-default.png` with a real Open Graph image (1200×630).
- [ ] Add real fonts to `public/fonts/` and wire them into `src/styles/global.css` (currently
      `--font-sans` falls back to the system font stack).
