# Phase 1F update (round 5 feedback)

## Done
- **Start menu**: title screen "Redline Horizon" over a slow orbit of the grid. Start race, Sound toggle, Track assist toggle, Controls panel, and the Vinish CC BY credit. Enter starts the race.
- **Race flow**: menu → grid countdown (3-2-1-GO) → race → finish panel (position, time, standings at the flag) with Race again / Main menu. Race length is now **4 laps** (about 5 minutes at AI pace).
- **Pause**: P key, or the Pause button. Pauses automatically when the tab is hidden or the window loses focus.
- **Steering**: input-to-lean curve (`steerToLean`, exponent 0.5). Small inputs lean the bike harder, and full lock is unchanged. Full-lock lean limit raised to about 57° at walking pace, easing to 49° at 140 km/h (was 54° to 45°).
- **Track assist** (player only, can be turned off in the menu): starts helping once the bike is more than 3 m from the centre line and takes full control at the road edge. It holds the bike on the road in normal corners.
- **Bike**: front fork and front wheel steer from the real steering angle (`atan(wheelbase·yawRate/speed)`). Wheels roll at the true tyre radius, with five-spoke rims so the roll is visible. Chassis pitches under braking and acceleration.
- **Speed feel**: field of view widens with speed, the camera pulls back and drifts outward under lean, shakes on gravel and grass, speed streaks in the air, dust on gravel and grass.
- **Sound**: synthesized engine (six gears, rev drop on shift), wind, gravel crunch. Rival engines are panned and fade with distance. No audio files are shipped.
- **Scenery**: mountains are noise-shaped ridges with height-based colour. Tree canopies are lumpy with colour variation.
- **HUD**: gear indicator, lap x/4.
- **Performance**: backdrop blur removed from the HUD and menu, and the speed vignette removed (both were expensive when composited over the WebGL canvas).

## Checks
- `tools/manual.mjs` (gas and steer inputs, assist off and on): inputs with no steering still leave the road. Expected: this is a fixed input with no braking.
- `tools/human.mjs` (driver with corner-speed braking, steering capped): steer cap 1.0 → 100% on road, lap 71.6 s, assist on or off. Cap 0.6 → 100%. Cap 0.4 → 80% with assist off, 92% with assist on, no grass with assist on.
- `tools/lapsim.mjs 2` (AI, 5 riders from the grid): zero time on grass, gravel or kerb, max offset 2.5 to 3.2 m, lap about 74 s. AI lap changed when the lean limit changed (77.6 s old → 74 s new), so the check responds to the change.
- Browser flow (`tools/flow.mjs`): menu, Start, countdown, GO, pause and resume, no errors.
- Browser race (`tools/race_run.mjs`): holds gas to 22 m/s, steers left, lean −0.57 with yaw +0.27 rad/s, on road, no errors. Wheel sign checked: both wheels rotate forward.
- Phone menu (393×851): layout fits, no errors.

## Known limits
- The headless browser in this session ran at about 1 fps for both the previous build and this one. Frame rate on a real phone is not measured.
- The bike model is still the Vinish model. The handlebars are part of the body mesh, so they do not turn with the front wheel. A proper bike model with separate bars is still needed for realism.
- The rider body is one shared model. Legs are still hand-posed.
- The thin line above the helmet in the rear view is still there.
- Track realism is improved but not tuned. There is no real-world survey data behind it.
- Race finish, results and menu flow are implemented but not yet tested on a phone.
- Mobile touch uses digital steering only, so the steer curve matters only for keyboard and future analogue input.
- Ad placements and any platform SDK remain unintegrated, as planned.
