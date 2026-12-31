/**
 * One social card per published ficha, prerendered into
 * `dist/og/filtracion/<id>.<digest>.png` by the static build.
 *
 * The digest in the name is of exactly what the picture says (see
 * `lib/og-card.ts`), so the path only changes when the picture does. That is
 * what lets these objects be served immutable and cached for a year: a network
 * that cached the old card is looking at a URL nothing points at any more.
 *
 * `sharp` is imported here and nowhere else in the site. It rasterises the SVG
 * at build time; the published bundle is still plain static files, and nothing
 * the host serves needs a raster library.
 */

import type { APIRoute, GetStaticPaths } from 'astro';
import sharp from 'sharp';

// The same file the header draws and `tools/og-image.mjs` reads, inlined by the
// bundler as text so the card does not depend on a path at build time.
import isotipo from '../../../../public/isotipo.svg?raw';

import { INCIDENTS } from '../../../data/incidents.ts';
import { OG_HEIGHT, OG_WIDTH, cardDigest, cardForIncident, type OgCard } from '../../../lib/og-card.ts';
import { drawCard } from '../../../lib/og-draw.ts';
import { OG_SITE } from '../../../lib/og-site.ts';
import { SITE_DOMAIN } from '../../../lib/seo.ts';

export const prerender = true;

export const getStaticPaths = (() =>
  INCIDENTS.map((incident) => {
    const card = cardForIncident(incident, SITE_DOMAIN);
    return {
      params: { file: `${incident.id}.${cardDigest(card, OG_SITE)}` },
      props: { card },
    };
  })) satisfies GetStaticPaths;

export const GET: APIRoute<{ card: OgCard }> = async ({ props }) => {
  const { card } = props;
  const png = await sharp(Buffer.from(drawCard(card, isotipo)), {
    density: 96,
  })
    .resize(OG_WIDTH, OG_HEIGHT)
    .png({ compressionLevel: 9 })
    .toBuffer();
  return new Response(new Uint8Array(png), {
    headers: { 'content-type': 'image/png' },
  });
};
