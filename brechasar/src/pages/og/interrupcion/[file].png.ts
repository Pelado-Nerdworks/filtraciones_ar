/**
 * Una tarjeta social por interrupción publicada, prerenderizada en
 * `dist/og/interrupcion/<id>.<digest>.png` por el build estático.
 *
 * Es la ruta de `og/brecha/` con otra lista y otro directorio: el dibujo, el
 * digest del nombre y la regla de cache son los mismos (ver el comentario de
 * esa ruta). Lo único que cambia es qué dice la tarjeta, y eso lo decide
 * `og-card.ts` del registro mirando el tipo de caso: en una interrupción el
 * chip del nivel no se imprime.
 */

import type { APIRoute, GetStaticPaths } from 'astro';
import sharp from 'sharp';

import huella from '../../../../public/huella.svg?raw';

import { OG_HEIGHT, OG_WIDTH, cardDigest, type OgCard } from '../../../registro-ar/lib/og-card.ts';
import { drawCard } from '../../../registro-ar/lib/og-draw.ts';
import { INTERRUPCIONES } from '../../../lib/registro.ts';
import { SITIO_INTERRUPCION } from '../../../lib/tarjeta-sitio.ts';
import { TEMA, huellaDeTarjeta, tarjetaDeInterrupcion } from '../../../lib/tarjeta.ts';

export const prerender = true;

export const getStaticPaths = (() =>
  INTERRUPCIONES.map((interrupcion) => {
    const tarjeta = tarjetaDeInterrupcion(interrupcion);
    return {
      params: { file: `${interrupcion.id}.${cardDigest(tarjeta, SITIO_INTERRUPCION)}` },
      props: { tarjeta },
    };
  })) satisfies GetStaticPaths;

export const GET: APIRoute<{ tarjeta: OgCard }> = async ({ props }) => {
  const { tarjeta } = props;
  const svg = drawCard(tarjeta, huellaDeTarjeta(huella), TEMA);
  const png = await sharp(Buffer.from(svg), { density: 96 })
    .resize(OG_WIDTH, OG_HEIGHT)
    .png({ compressionLevel: 9 })
    .toBuffer();
  return new Response(new Uint8Array(png), {
    headers: { 'content-type': 'image/png' },
  });
};
