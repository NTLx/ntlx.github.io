# NTLx Blog 2.0 — Editorial

The design direction is a unified independent technology journal: warm paper / charcoal ink / restrained vermilion in light mode; warm near-black / ivory / copper-red in dark mode. A serif Latin masthead and Chinese WenKai reading face coexist with system sans UI and Fira Code. No new external fonts. No new runtime framework.

## Invariants
- Keep existing Markdown/MDX locations, exact published bodies, slugs, RSS, canonical URLs, images, heading IDs, and publishing harness.
- Keep Astro static output, Starlight rendering/search/technical document navigation, GitHub Pages.
- The editorial presentation is separated into components and tokens, not a second content pipeline. Avoid competing generated routes.
- All controls should work with keyboard and touch; reduced motion honored. Core content works without JS.
- English typography is supported; full English translation or a second locale is not implied.

## Acceptance
- Existing verification chain plus built URL/canonical assertions.
- Visual review in light/dark on phone, tablet, desktop; inspect mixed CJK/Latin titles, long code, tables, images, search and keyboard focus.
- No production deployment before review. Baseline performance measurements and real browser checks must not be inferred from build success.

## Browser QA
PR CI installs a pinned Playwright version only in the runner, exercises Chromium in six light/dark viewport combinations, and uploads screenshots. Third-party resources are blocked for deterministic smoke tests; the screenshots are not production CDN or real-user performance measurements.

The QA runner is pinned to Ubuntu 24.04 for compatibility with the browser version. Browser tooling lives in RUNNER_TEMP, outside the site's installed dependencies.
