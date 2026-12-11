# Redline Horizon — Round 1

A browser motorcycle racing game built with Three.js and Vite.

## Run locally
```bash
npm ci
npm run dev
```

## Build
```bash
npm run build
```
The production build is written to `dist/`.

## GitHub Pages deployment
This repository includes `.github/workflows/pages.yml`. It builds the Vite app and deploys `dist/` whenever you push to `main`.

In the GitHub repository, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**. After the workflow completes, the game will be available at:

https://finesttechhub.github.io/Redline-horizon/

## Controls
- Desktop: W / Up = gas, S / Down = brake, A / Left = steer left, D / Right = steer right, P = pause.
- Phone: steer using the left buttons; Brake and Gas are on the right.
- Track assist is optional and off by default.

## Round 1 scope
- Premium motorsport UI refinement: clearer hierarchy, stronger orange accent, accessible keyboard focus, compact HUD and more consistent panels.
- Improved phone and short-landscape menu sizing, safe-area spacing and touch target sizing.
- GitHub Pages deployment configuration and repository-relative asset paths.
- No changes to physics, AI, track geometry, race rules, bike/rider models or platform SDKs.

## Credits
See `CREDITS.txt`. Keep the Vinish CC BY 4.0 attribution with the game.
