# Phase 1C update (round 2 feedback)

## Changed
- **Bike model**: `public/models/sport-motorcycle.glb` re-exported from `assets_src/sport-motorcycle.src.glb`
  with `--flatten false --join false`. Default optimisation merged the parts and removed the rear wheel node.
  Size 1.1 MB (was 3.6 MB). Node names `Wheel_Front` and `Wheel_Rear` now survive.
- **Rider**: `public/models/rider.glb` (1.67 MB) rebuilt from the CC0 Guitarist source.
  The guitar was cut from the mesh with `tools/cut_guitar.py` (vertex mask, then removal of triangles
  whose three vertices all fall in it), then optimised with meshopt and WebP 1K.
  Seat, grip and peg offsets are measured along the bike's real forward axis, and the rider's facing is matched to the bike.
- **Physics**: heading-based model. The bike keeps its own heading and position. Surface is found from the
  nearest centreline sample: road (≤6 m), kerb (≤6.6 m), grass beyond. Grass caps speed at 24 m/s and adds drag.
  Verified: holding W with no steering leaves the road at about 50 m and reaches the grass.
- **Loading**: loading card with progress bar, poster image (`public/poster.jpg`, bike in the chase view, no HUD).
  Bike, track and rider load in parallel; the overlay hides once all are ready (about 2.5 s in the test environment).
- **UI**: removed the FPS and draw-call line and the help overlay. Inter font (latin 400, 600, 700).
  Premium HUD: event tag, large speed readout, surface pill (On track, Kerb, Off track), thin lap progress bar.
  Glass-style touch buttons with icons.
- **Debug**: `window.__phase0` keeps only load and status fields. `riderDebug`, `frontDir`, `rigForward` and `modelRootRotY` removed.

## Known
- Rider close-up looks good; the guitar cut leaves a small red fragment at the top of the back (checked in `?side=close`).
- Fixed-step physics is tuned by feel and not yet tested on a phone.
- Real on-device FPS is unknown. Headless SwiftShader numbers are not representative.
