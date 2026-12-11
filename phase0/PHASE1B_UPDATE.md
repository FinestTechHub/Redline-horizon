# Phase 1 Update: Controls, Physics Timing, and Rider

## 1. Bike not moving on the preview: fixed
- **Cause:** the game had no touch controls. On a phone there was no way to throttle or steer. On desktop it needed the W/A/S/D keys, and the preview often lacked keyboard focus.
- **Fix:** on-screen controls for phones: steer left/right on the bottom-left, BRAKE and GAS on the bottom-right. They feed the same input as the keyboard, so both behave the same.
- **Also:** clicking the game gives it keyboard focus inside the preview. Keyboard controls are hidden on phones to keep the screen clean.
- **Tested:** keyboard input (W) accelerates the bike. Holding GAS on an emulated phone also accelerates it. No console errors.

## 2. Physics timing: fixed
- Physics now runs in fixed 1/60 s steps, so the game runs at real-time speed even when the frame rate drops. Before, a slow device would have made the game feel sluggish.
- Verified in isolation: from a standing start, the bike reaches about 12 m/s after 1 s and about 33 m/s after 5 s, with no errors.

## 3. Realistic rider: added (first pass)
- **Model:** "Guitarist" by Grab3D, CC0 (no credit required). Realistic human, rigged, with a leather biker jacket and jeans. Originally 14 MB at 580k triangles.
- **Optimized:** reduced to about 30k triangles, 1K textures, meshopt-compressed. Now **730 KB**.
- **Placement:** hips on the seat, hands reach the handlebars, feet rest on the pegs, torso leans forward. Solved with two-bone IK (arms and legs) and an automatic spine tilt.
- **Scale:** rider is 1.80 m tall, matched to the bike.
- **Verified:** side and chase views show the rider seated on the bike, with his arms on the bars and his boots on the pegs.

## Known issues
- **Guitar on his back is still visible.** It's merged into his body mesh, so it can't be removed without a model edit. Option: a rider model without a guitar, or a model editing pass.
- **Static pose.** The rider doesn't animate yet, no leaning counter-movement, no head movement. The rig includes walk and run clips, but they aren't used.
- **Seat, grip, and peg positions are estimated** from the wheel positions, then tuned by eye. They should be checked against the bike's real dimensions.
- **Trees and mountains are still low-poly.** Environment work continues in the next phase.
- **Phone frame rate needs re-testing** with the rider and controls in place. The earlier 39 fps reading predates the rider.

## 4. Correction to earlier reports
- The track length is **about 2.6 km**, not the 1.7 km stated in the Phase 0 report.

## Licensing (for credits)
- Sport motorcycle: **CC BY 4.0**, credit required in game credits (vinish.dev).
- Rider (Guitarist): **CC0**, no credit required (Grab3D).
- Road and ground textures, HDRI: **CC0** (Poly Haven).
