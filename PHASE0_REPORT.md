# Phase 0 Report: Bike and Track Prototype

Status: Complete (technical tests). Visual realism is NOT yet at target. See section 4.

## 1. What was built
- Vite + Three.js browser prototype in `phase0/`
- Bike: **Sport Motorcycle** by vinish.dev, CC BY 4.0 (credit required in game credits). Original design, no real makes or logos. 6 separate parts (body, fork, both wheels, swingarm, side stand), so wheels spin and the bike leans.
- Track: 14-point closed loop, ~1.7 km, 12 m road width, kerbs, painted edges, dashed centre line, sun + sky + fog, shadows.
- Physics: arcade model. Throttle, brake, steer, lean into corners, corner-speed limit from track curvature, top speed ~280 km/h.
- Controls use physical key codes (KeyW/KeyA/KeyS/KeyD), so they follow the key position on AZERTY too.
- Test mode: `?auto` drives the bike automatically (used for measurements).

## 2. Measured results (headless Chromium, software rendering)
| Metric | Result | Target | Status |
|---|---|---|---|
| Initial transfer (HTML, JS, CSS, bike GLB) | 4.1 MB | 50 MB or less | Pass |
| JS bundle | 574 KB raw, ~150 KB gzip | n/a | Good |
| Bike GLB | 3.5 MB | n/a | Can shrink with Draco or meshopt |
| Build output total (`dist/`) | 4.1 MB | 250 MB total | Pass |
| Draw calls | ~103 | Low | Good |
| Triangles per frame | ~180k | Under 300k for mid laptops | Acceptable |
| Console errors | 0 | 0 | Pass |
| Frame rate | 20 fps | 60 fps on laptops | **NOT VALID** |

**Frame rate caveat:** this sandbox has 2 CPU cores and no GPU. Chromium renders with SwiftShader (CPU). The 20 fps number reflects this machine, not a real device. A real measurement needs a laptop with a GPU and a mid-range phone. Those tests are still open.

## 3. Bugs found and fixed
- Road and kerbs were invisible because triangle winding was reversed (back-face culled). Fixed; road now renders.
- Preview host was blocked by Vite's host check. Fixed with `allowedHosts` in `vite.config.js`.

## 4. Visual realism gap (honest assessment)
The screenshot shows the bike and track work, but the environment is far from "very realistic premium":
- Trees are low-poly blobs.
- Ground is a tiled procedural grass texture.
- Mountains are plain cones.
- Lighting is a basic sky and sun, with no HDRI or post-processing.
- Asphalt is a procedural noise texture.

Procedural shapes cannot reach the premium realism you asked for. Realistic environments need one of:
1. Licensed realistic environment packs (check license for web redistribution)
2. Photogrammetry scans from CC0 sources
3. A reduced number of hand-authored realistic tracks, reused across events

This is the largest open risk for the project.

## 5. Open items
- [ ] Real GPU frame-rate test on a laptop (target 60 fps)
- [x] Real phone check (partial): the prototype ran in an Android in-app browser at about 39 fps, with 100 draw calls and about 180k triangles, standing still with the bike at 0 km/h. Device model and riding load not yet recorded. Touch controls are not built yet.
- [ ] Real laptop GPU test at speed (target 60 fps)
- [ ] Choose environment asset strategy (section 4)
- [ ] Compress bike GLB (Draco or meshopt) to reduce size
- [ ] Add credit line for the bike model in game credits

## 6. Recommendation
Go to Phase 1 only after deciding the environment asset strategy. The bike and physics foundation is sound. The environment decision decides whether the premium target is achievable in 3 months.
