# Round 1 — UI/UX polish and deployment foundation

## Changed
- Refined the existing orange motorsport visual system and strengthened typography and hierarchy.
- Improved the start menu, metadata chips, primary/secondary buttons, focus-visible states, results panel and loading progress styling.
- Improved mobile menu fit, safe-area spacing, landscape layout, touch control sizing and panel scrolling.
- Tightened HUD styling while keeping the central road clear.
- Added reduced-motion support.
- Made HTML, HDR, model and texture URLs work from the Vite base path.
- Added an inert `src/adAdapter.js` with named event-start, between-events and rewarded-retry placements. It does not load an SDK, show ads, pause the game or change gameplay.
- Added a GitHub Actions workflow that builds the Vite app and deploys `dist/` to GitHub Pages at `/Redline-horizon/`.

## Intentionally unchanged
- Four-lap race and 3-2-1-GO grid start.
- Four AI opponents and their existing behaviour.
- Fixed 1/60-second physics accumulator.
- Approved off-track crash rule, penalty and respawn.
- Motorcycle, rider, track, scenery, audio and effects logic.
- Track assist behaviour.
- No portal SDKs or live ad integrations.

## Validation
- Original source archive inspected: 72 ZIP entries, including all game modules, package manifests, models, textures, HDR and tools.
- All project JavaScript files pass `node --check` syntax validation. `npm ci` could not complete in this environment (dependency install timed out), so the Vite production build and browser flow were not verified here. Final real-phone testing remains outstanding.
