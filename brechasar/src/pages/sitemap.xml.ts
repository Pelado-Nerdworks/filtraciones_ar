/**
 * The sitemap, built from the register: every page this site serves and nothing
 * else, so a crawler never finds a URL that is not there.
 */

import type { APIRoute } from 'astro';
import { renderSitemap, sitemapEntries } from '../lib/seo.ts';

export const GET: APIRoute = () =>
  new Response(renderSitemap(sitemapEntries()), {
    headers: { 'content-type': 'application/xml; charset=utf-8' },
  });
