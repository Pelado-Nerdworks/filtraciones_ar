/**
 * `/sitemap.xml`, prerendered into `dist/sitemap.xml` by the static build.
 *
 * It is an endpoint rather than a file in `public/` because its content follows
 * the register: the URLs come from the published snapshot, so a new reviewed
 * case appears here without anybody editing a list. See `lib/seo.ts`.
 */

import type { APIRoute } from 'astro';

import { DISRUPTIONS, INCIDENTS } from '../data/incidents.ts';
import { renderSitemap, sitemapEntries } from '../lib/seo.ts';

export const prerender = true;

export const GET: APIRoute = () =>
  new Response(renderSitemap(sitemapEntries(INCIDENTS, DISRUPTIONS)), {
    headers: { 'content-type': 'application/xml; charset=utf-8' },
  });
