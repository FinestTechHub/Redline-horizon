import { defineConfig } from 'vite';

// GitHub Pages serves project sites from /<repository>/.
// Local development keeps the normal root path.
export default defineConfig({
  base: process.env.GITHUB_PAGES === 'true' ? '/Redline-horizon/' : '/',
  server: { host: '0.0.0.0', allowedHosts: true },
  preview: { host: '0.0.0.0', allowedHosts: true },
});
