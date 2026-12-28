// @ts-check
import { defineConfig } from 'astro/config';

// brechasar.com is a second front end over the same register as filtraciones.ar.
// It is 100% static: no adapter, no backend, no forms, no remote fonts and no
// analytics. The data it shows is imported from `../src/data`, one directory up,
// so there is a single source of truth and nothing is typed by hand here.
export default defineConfig({
  site: 'https://brechasar.com',
  output: 'static',
  trailingSlash: 'ignore',
  build: {
    // Same as the root site: `brechas/index.html` style paths, so any static host serves it.
    format: 'directory',
  },
  devToolbar: {
    enabled: false,
  },
});
