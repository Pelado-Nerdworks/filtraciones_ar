/**
 * One social card per published disruption, prerendered into
 * `dist/og/interrupcion/<id>.<digest>.png` by the static build.
 *
 * Same drawing and same naming rule as the cards of the fichas — see
 * `pages/og/filtracion/[file].png.ts` for both — with two differences, and only
 * two: the records come from `DISRUPTIONS`, and the directory is the one of
 * `OG_DISRUPTION_SITE`, so no card of a service interruption is served from a
 * path that says «filtracion». The chips the card shows say what it is; that
 * part is in `chipsFor` in `lib/og-card.ts`.
 */

import type { APIRoute, GetStaticPaths } from 'astro';
import sharp from 'sharp';

import isotipo from '../../../../public/isotipo.svg?raw';

import { DISRUPTIONS } from '../../../data/incidents.ts';
import { OG_HEIGHT, OG_WIDTH, cardDigest, cardForIncident, type OgCard } from '../../../lib/og-card.ts';
import { drawCard } from '../../../lib/og-draw.ts';
import { OG_DISRUPTION_SITE } from '../../../lib/og-site.ts';
import { SITE_DOMAIN } from '../../../lib/seo.ts';

export const prerender = true;

export const getStaticPaths = (() =>
  DISRUPTIONS.map((record) => {
    const card = cardForIncident(record, SITE_DOMAIN);
    return {
      params: { file: `${record.id}.${cardDigest(card, OG_DISRUPTION_SITE)}` },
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
