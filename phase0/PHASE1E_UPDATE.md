# Phase 1E update (round 4 feedback)

## Done
- **Steering**: faster and more authoritative. Steering input reaches full lock in about 0.17 s. Lean reaches its target in about 0.10 s. Maximum lean is about 54° at walking pace, easing to 45° at 140 km/h (racing lean). Yaw still comes from lean (ω = g·tan(lean)/v). The AI and corner speed limits use the same lean model, so AI corners are consistent with the player's bike.
- **Race start**: staggered two-wide grid behind a painted start line. Player on pole (P1). Grid boxes painted. 3-2-1-GO countdown; throttle is locked until GO for every rider.
- **Rear fragment**: the floating guitar tip above the rider's shoulder is removed (cut mask extended in `tools/cut_guitar.py`, rider files rebuilt from source).
- **Legs**: pegs moved in to ±0.14 m and knee targets pulled inward, so the legs no longer splay out as far.
- **Rider files**: `public/models/rider.glb` (player, 0.4 of the cut source) and `public/models/rider-ai.glb` (AI, 0.2). Full cut source is `assets_src/rider-hi.glb`.

## Checks
- Headless two-lap runs from the grid start (`tools/lapsim.mjs`): all five riders stay on the road. Zero time on grass or gravel, max offset 3.5 m, lap time 77 to 78 s.
- Player inputs (`tools/manual.mjs`): gas with no steering still leaves the road within a few seconds.

## Known limits
- A thin line above the helmet is still visible in the rear view. It is leftover guitar geometry, and I have not removed it.
- Legs are better but not perfect. The leg and foot pose is still set by hand, not by a riding animation.
- The rider body is shared across all five riders (one CC0 model). Differences come from helmet and bike livery.
- Not yet tested on a phone at speed. Draw calls and triangles are unchanged from the last report.
