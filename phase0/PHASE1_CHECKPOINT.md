# Phase 1 Checkpoint: Realistic Lighting, Ground, and Road

Status: Checkpoint reached. Measurements taken. Vegetation and bike optimization are still open.

## What changed since Phase 0
- **Lighting:** CC0 HDRI from Poly Haven (kloofendal_43d_clear, 1K). Drives reflections and ambient light. Sun and sky unchanged.
- **Road:** CC0 PBR asphalt (asphalt_02, 1K): colour, normal, and AO/roughness/metal (ARM) maps. Tiled every 4 m so scale looks real.
- **Ground:** CC0 PBR grass (grass_ground, 1K), tiled every 4 m.
- **Fixes:** the grass was drawing over the road because the road sat only 1 cm above it. The road is now 3 cm up, the grass is sunk 5 cm below, and the asphalt has a depth offset.
- **Not changed yet:** trees, mountains, bike model (still procedural or original).

## Download size (the portal limit that matters most)
| Asset | Size |
|---|---|
| Bike model (GLB) | 3.5 MB |
| Asphalt textures (3 maps, WebP) | 0.96 MB |
| Grass textures (3 maps, WebP) | 0.72 MB |
| HDRI lighting (HDR) | 1.2 MB |
| Code and HTML | about 0.6 MB |
| **Total transferred on load** | **6.9 MB** |

CrazyGames initial download limit: 50 MB. We are at about 14% of that.
Playgama archive limit: 300 MB. Pass.

Phase 0 was 4.1 MB. Phase 1 adds 2.8 MB. Still comfortable.

## Runtime (headless Chromium, software rendering)
- Draw calls: 103
- Triangles per frame: about 180k
- Frame rate: about 21 fps. **Not valid for device performance.** This sandbox has no GPU.
- Console errors: none

Phone check from Phase 0 (in-app browser, about 39 fps standing still) is still the only real-device reading. Phase 1 has not been tested on a device yet.

## Visual assessment
- Road and ground now look like real materials. Asphalt shows cracks and surface grain. Grass has a natural tan dry look.
- Lighting feels more natural. Reflections on the bike work.
- **Still well below premium target:** trees are low-poly blobs, mountains are plain cones, and the scene has no real vegetation detail, rocks, or roadside objects.

## Next steps (need your go-ahead)
1. **Vegetation:** replace procedural trees with CC0 Poly Haven tree models, using 2 or 3 species, instancing, and simple LOD. Expected cost: a few MB.
2. **Bike:** compress the bike model (Draco or meshopt), from 3.5 MB to about 1 to 1.5 MB.
3. **Phone test:** re-run the phone check on this build, with the bike moving.
4. **Scale check:** decide whether World 1 needs more than one environment zone, based on the vegetation results.
