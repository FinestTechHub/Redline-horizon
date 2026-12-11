
## 7e. Round 3 decisions (2026-12-10)
- **Working title: Redline Horizon.** Name check: an open-source browser racer prototype (koltregaskes/redline-horizon on GitHub), a YouTube channel, and an unrelated RPG use the same name. Low commercial risk, but it is a discoverability clash in the racing genre. Re-check before launch, and keep a fallback title ready.
- **Event length: 4 to 5 minutes.** Confirmed.
- **Crash respawn: about 1.5 s, 20 to 50 m back, +3 s penalty.** Confirmed.
- Phase 1C fixes (see `phase0/PHASE1C_UPDATE.md`): bike re-exported with hierarchy kept (1.1 MB), rider rebuilt without the guitar (1.67 MB), heading-based off-road physics, loading card and poster, premium HUD with Inter, debug text removed.
- Still open: phone test of the touch controls and performance, and the World 1 route section.

## 7f. Round 3 work (2026-12-10)
- Touch controls fit small phones. HUD restyled. Lean-based steering. Off-road physics kept.
- Track: gravel run-off, edge posts, distance and sponsor boards.
- AI: four rivals with livery, helmet, skill. Verified two laps headless with no off-track time.
- Shipped: 4 AI on LOD models. Player on full models. dist 7.4 MB.
- Known: one rider body, Vinish bike, ~500 draw calls untested on device. See `phase0/PHASE1D_UPDATE.md`.

## 7g. Round 4 work (2026-12-10)
- Steering: racing lean (54° to 45°), faster steer input. Corner limits use the same lean model.
- Race start: staggered grid, painted start line, 3-2-1-GO countdown, throttle locked until GO.
- Rear fragment removed. Legs pulled in. See `phase0/PHASE1E_UPDATE.md`.
- Open: thin leftover line above helmet; hand-set leg pose; one shared rider body; phone test at speed.

## 7h. Round 5 work (see phase0/PHASE1F_UPDATE.md)
- Start menu (title, start, sound, track assist, controls, credit), 4-lap race flow, pause, finish panel.
- Steering: input-to-lean curve, higher full-lock lean (57° → 49°), track-keeping assist (player only, optional).
- Bike: steering front end, rolling wheels with spokes, chassis pitch.
- Speed feel: FOV, shake, streaks, dust, synthesized engine and wind sound, gear readout.
- Scenery: noise mountains and lumpy trees. Blur and vignette removed for performance.
- Open: bike model still Vinish (bars do not turn), rider legs hand-posed, rear-view thin line, phone performance unmeasured.
