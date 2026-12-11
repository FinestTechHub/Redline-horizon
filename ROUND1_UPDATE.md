# Redline Horizon — Round 1 UI/UX update

## Visual direction
Premium motorsport, racing orange, charcoal and warm white. The riding camera and game-world visuals are intentionally unchanged in this round.

## Changed files
- `index.html`: Reworked menu, pause, results, loading card and HUD markup. Existing JavaScript element IDs are preserved. Added accessible labels, clearer telemetry labels, compact race metadata and stronger menu hierarchy. Vinish CC BY 4.0 credit remains visible.
- `src/style.css`: Replaced the previous visual system with a consistent motorsport design. Added phone safe-area handling, thumb-sized touch targets, compact non-wrapping race chips, focus states, reduced-motion handling and opaque overlays. No `backdrop-filter`, external font fetch, or new visual asset.
- `src/main.js`: Imported the inert ad adapter and invoked its start-of-event placement. Existing race flow and gameplay logic were otherwise left unchanged.
- `src/adAdapter.js`: Added a portal-neutral, no-op adapter with `start-of-event`, `between-events`, and `rewarded-retry` placements plus a banner-free stub. No SDK or network calls.

## Checks performed
- `node --check` passed for `src/main.js`, `src/adAdapter.js`, and `src/physics.js`.
- HTML ID audit: no duplicate IDs; all IDs referenced by `getElementById` in `src/main.js` exist in `index.html`.
- CSS brace balance: passed.
- `npm install --no-audit --no-fund` timed out.
- `npm ci --offline --ignore-scripts --no-audit --no-fund` could not complete because the npm cache lacks `wrap-ansi@7.0.0`.
- `npm run build` could not run: Vite is unavailable (`sh: vite: not found`).
- Browser/Playwright and real-phone verification remain open. Do not treat the round as build-verified until dependencies install and the build/tests pass.

## Known problems register (from CHATGPT_HANDOFF.md)
1. Riding feel / steering rate / lean lag / tyre rotation: OPEN — not changed in Round 1.
2. Vinish bike mesh handlebars integrated into body: OPEN — not changed.
3. Rider shared body / hand-posed legs / helmet line: OPEN — not changed.
4. Environment realism: OPEN — not changed.
5. UI polish: PARTLY FIXED — visual hierarchy, menu/pause/results/loading, HUD layout, touch targets and safe areas redesigned; phone screenshot verification remains open.
6. Chase camera comfort: OPEN — not changed.
7. Event length: OPEN — four laps preserved; no decision made.
8. Phone performance: OPEN — no real-device measurement; no heavy assets or blur added.
9. AI pace after physics changes: OPEN — physics/course unchanged, so no new AI pace test was required.

## Protected constraints
- Four laps retained.
- Crash rule and race flow untouched.
- Fixed-step physics implementation untouched.
- No platform SDKs or runtime network dependencies added.
- Vinish CC BY 4.0 credit retained in the menu.
- No backdrop blur or new image/font assets added.
