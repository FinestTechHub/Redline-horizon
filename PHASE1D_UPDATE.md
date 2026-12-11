# Phase 1D update (round 3 feedback)

## Done
- **Touch layout**: buttons sized in viewport units. On a 393 px phone, steering, Brake and Gas all fit (the Gas button had been cut off).
- **HUD**: top bar with event tag, race position (P n / 5) and lap, both in glass pills. Speed and surface status bottom left. Thin lap bar along the top.
- **Steering and physics**: lean-based model. Steering leans the bike to a speed-dependent limit (about 41° at low speed, 29° at speed). Yaw comes from the lean (ω = g·tan(lean)/v), so the bike can only turn as fast as its speed and lean allow. Steering eases in and out.
  - Gas with no steering still leaves the road within a few seconds.
  - Tapping steer leaves a heading change that persists, as on a real bike.
- **Track**: gravel run-off (6 m) outside the kerbs, white edge posts every 25 m, distance boards every 250 m, sponsor boards every 150 m (fictional brands). Surface speed caps: kerb 40 m/s, gravel 30 m/s, grass 24 m/s.
- **AI riders**: four rivals with their own livery (bike paint), helmet colour and skill (0.80 to 0.97). They follow an offset line and take corners at a grip limit that matches the physics, with look-ahead braking.
  - Headless lap test (`tools/lapsim.mjs`): two laps each, zero time on grass or gravel, max offset 3.3 m, lap time about 88 s.
- **Bike paint**: clear coat on the paint parts.
- **Rider**: racing helmet with visor, placed on the head. Player helmet red; rivals yellow, black, green and orange.
- **Performance**: AI bikes and riders use simplified models (`sport-motorcycle-lod.glb`, `rider-ai.glb`). Full-detail rider kept as `assets_src/rider-hi.glb`.

## Known limits
- All riders share one rider body (Guitarist, CC0). Differences come from helmet and bike livery. More rider bodies need new CC0 assets.
- The bike is still the Vinish model (CC BY 4.0). It is the best free candidate found so far; a higher-detail bike would need a new source.
- Draw calls are about 500 and total triangles about 565k per frame, counting shadow passes. Not yet tested on a phone.
- Race is practice only: no lap counting or finish yet. Position is by distance from the start line.
- Riders do not collide; bikes only separate softly.

## Build
- dist total 7.4 MB (CrazyGames initial limit 50 MB).
- Test tools: `tools/lapsim.mjs` (headless laps), `tools/manual.mjs` (player inputs), `tools/diag.mjs` (corner diagnostics), `tools/cut_guitar.py`.
