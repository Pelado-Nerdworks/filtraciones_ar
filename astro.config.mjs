// @ts-check
import { defineConfig } from 'astro/config';

// Static output: the home page is prerendered at build time and needs no server.
// No integrations, no remote fonts and no analytics on purpose.
export default defineConfig({
  site: 'https://filtraciones.ar',
  output: 'static',
  trailingSlash: 'ignore',
  build: {
    // Emit `about/index.html` style paths so the site works behind any static host.
    format: 'directory',
  },
  devToolbar: {
    enabled: false,
  },
});
