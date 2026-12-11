# Redline Horizon: handoff for polish (Round 5 build)

## What this is
A browser motorcycle racing game (Three.js + Vite, plain JavaScript modules). Target: web portals, CrazyGames first, then Playgama and GameMonetize. Desktop and phone. First release is World 1 only: 5 events (circuit, point-to-point sprint, elimination, time trial). This round's build covers the first event: a circuit, 4 laps, 4 AI riders plus the player. Event length target: 4 to 5 minutes. Solo developer, about 3 months to first release. Working title "Redline Horizon", not confirmed; a fallback name is needed.

Fictional manufacturers and bike names only. Riders, teams and tracks are original. Real-world-inspired tracks and environments. Full realism is the art direction.

## Run it
```
cd phase0
npm install
npm run dev        # http://localhost:5173
npm run build      # outputs dist/
```
Query flags: `?play` skips the menu and starts the race straight away (for testing). Headless verification scripts are in `phase0/tools/` (Playwright). Do not ship them.

## Project layout
- `index.html`: HUD, touch pads, start menu, pause, results, loading card. Element IDs must match `src/main.js`.
- `src/style.css`: all UI styling. Round 5 rewrite. Still needs a visual polish pass.
- `src/main.js`: game loop, menu/pause/results wiring, race state, crash rule, chase camera, HUD updates, audio and FX hookup.
- `src/physics.js`: bike model. Steering rates, lean, yaw, wheel spin, surface drag, optional Easy track assist (`assistSteer`).
- `src/course.js`: track curve, lean limit (`maxLean`), steer-to-lean curve, speed profile for AI.
- `src/track.js`: road, kerbs, gravel, grass, grid, markings, trees, posts, boards.
- `src/bike.js`: bike rig. Front fork and wheels steer and roll; rim spokes; chassis pitch.
- `src/rider.js`: rider model loading and pose (hand-posed legs; one shared rider body).
- `src/ai.js`: rival AI, four riders with skill 0.80 to 0.97.
- `src/audio.js`: synthesised engine (six gears), wind, gravel crunch, panned rival engines. No audio files.
- `src/fx.js`: speed streaks and gravel/grass dust sprites.
- `src/scenery.js`: noise-shaped mountains with height colouring.
- `public/models/`: `sport-motorcycle-lod.glb` (AI bike), `sport-motorcycle.glb` (player bike), `rider.glb` (player rider), `rider-ai.glb` (AI rider LOD).
- `public/env/kloofendal_43d_clear_1k.hdr`: environment map for reflections.
- `public/poster.jpg`: loading card art. Needs a visual review.
- `assets_src/`: source GLB files used to cut the LODs.
- `CREDITS.txt`: attribution. The bike model is Vinish, CC BY 4.0. Keep this credit in the build.
- `PHASE1F_UPDATE.md`: the Round 5 change log and known limits.

## Controls
- Desktop: W gas, S brake, A/D steer, arrow keys also work, P pause. Pause also triggers when the tab loses focus.
- Phone: left pad steers (two round buttons), right side has BRAKE and a large GAS button. Touch pads are hidden on hover-capable desktops.
- Track assist: menu toggle, off by default. "Easy" is a gentle helper that only corrects when the player is not steering. It must never fight deliberate steering.

## Race rules (current, approved)
- Grid start: 4 AI and the player on a painted grid, 3-2-1-GO countdown, throttle locked until GO.
- Off-track consequences: grass and gravel slow the bike by drag. Grass and gravel alone do NOT crash the rider. A crash happens only when the rider is more than 20 m from the centreline, above 8 m/s, for more than 1.0 s (`CRASH_OFFTRACK`, `CRASH_HOLD` in `main.js`).
- Crash: the bike goes down (about 0.35 s), +3 s penalty added to the race time (`CRASH_PENALTY`), 1.5 s on the ground (`CRASH_RESPAWN`), then the rider respawns 20 to 50 m back on the road, upright and stopped.
- Finish: results panel with position, time (including penalties) and standings.

## Verified in this round (headless Chromium, SwiftShader)
- Build passes (`npm run build`).
- Menu, Start, grid, GO, pause and resume: no page errors.
- Crash rule: crash at about 27 m off-line after sustained off-track driving, penalty recorded, respawn 23 m back on road. No page errors.
- Phone menu and race layout checked at 390×844. Race-screen hint was moved to the top on narrow screens after the last capture. Not yet re-captured.
- Desktop menu and race HUD at 1280×760: clean, position and lap chips on one line, speed and gear compact bottom left.

## Known problems and what to fix
1. **Feel and realism of the riding is not finished.** Steering rate and lean feel need tuning. Real-bike turning needs roll-rate lag, so lean builds and releases like a motorcycle. Tyres must visibly roll, with the rotation sign and pivot axis checked.
2. **Bike model.** Still the Vinish mesh. Handlebars are part of the body mesh and do not turn with the front wheel. A proper model with separate bars would help realism.
3. **Rider.** One shared body. Legs are hand-posed. A thin line above the helmet is visible in the rear view.
4. **Environment.** Trees are lumpy low-poly icosahedrons. Mountains are noise shapes. Needs a visual pass to read as premium: lighting, atmosphere, road materials, kerb detail, roadside dressing, grandstands or landmarks, sky.
5. **UI polish.** The menu, pause, results and loading screens need the same level of finish as the HUD. Check hierarchy, spacing, type scale, focus states, button sizes on phones, and safe areas. No blurred overlays (they were removed for performance; the WebGL canvas composites badly with blur). No UI that blocks the centre of the road.
6. **Camera.** Chase camera with speed-based FOV, shake and lag. Needs a feel check so it doesn't feel nauseating on phones.
7. **Event length.** Four laps is about 5.2 minutes at AI pace. The target is 4 to 5 minutes. This is still an open decision for the user (options: 3 laps, or shorter circuit). Do not change lap count without asking.
8. **Performance on phones.** Unmeasured. Headless frame rate here is not representative (about 1 fps for both old and new builds). Watch triangle count (about 350k) and draw calls (about 500). Tree canopy uses icosahedron detail 1 on purpose; detail 3 was too heavy for phones.
9. **AI pace.** Lean limit changes in `course.js` may not reach the AI path yet. Verify AI lap times after any lean change.

## Constraints (do not break)
- **No platform SDK yet.** Do not add CrazyGames, Playgama or GameMonetize SDK code or script tags. They are added one at a time, later, after the game is finished.
- **Ad placements:** design and wire a stub adapter only (named placement points such as start-of-event interstitial, between-event, rewarded retry, and a banner-free HUD). Stub must do nothing and must not break gameplay. Not implemented yet.
- **Portal quality:** follow CrazyGames quality guidelines and Playgama technical requirements: fast load, no blocking errors, pausing on hidden tab, mute/sound toggle, clear controls, working on desktop and mobile, no external network dependencies at runtime.
- **Physics loop:** the fixed-step accumulator (1/60 s) must stay. Do not reintroduce a dt-capped loop.
- **Track assist:** must not fight deliberate steering.
- **Attribution:** keep the Vinish CC BY 4.0 credit visible in the menu.
- **Scope:** World 1 only, 5 events, pure racing. Points and unlockable bikes up to flagship models are part of the progression plan; not built yet.
- **Brands:** fictional manufacturers and bike names only.

## What the user wants next
Make the game look flagship and premium, with polished UI, a finished environment, and real motorcycle feel, while keeping the approved crash rule and race flow. The user will test on a phone after each round. Suggested order: (1) UI and menu polish, (2) environment and lighting, (3) riding feel (steer rate, lean lag, tyres), (4) camera feel, (5) performance check on phone-sized viewports.
