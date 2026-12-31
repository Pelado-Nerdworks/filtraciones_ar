/**
 * Una tarjeta social por ficha publicada, prerenderizada en
 * `dist/og/brecha/<id>.<digest>.png` por el build estático.
 *
 * El digest del nombre cubre lo que dice la imagen y cómo la dibuja este sitio
 * (ver `registro-ar/lib/og-card.ts` y `cardLook` en `og-draw.ts`), así que la
 * ruta solo cambia cuando cambia el dibujo. Eso es lo que permite servir estos
 * objetos como inmutables: una red que guardó la tarjeta vieja está mirando una
 * URL a la que ya no apunta nadie.
 *
 * La regla de cache no está acá ni puede estar: el sitio se sirve desde S3
 * detrás del CDN y el header se le pone a cada objeto al subirlo. Vive en
 * `infrastructure/brechasar/site.tf` del repo privado, donde `og/` es uno de
 * los prefijos inmutables.
 *
 * `sharp` se importa acá y en ningún otro lado del sitio. Rasteriza el SVG en
 * el build; lo que se publica siguen siendo archivos estáticos y nada de lo que
 * sirve el hosting necesita una librería de imágenes.
 */

import type { APIRoute, GetStaticPaths } from 'astro';
import sharp from 'sharp';

// El mismo archivo que dibuja la cabecera y que lee `tools/og-image.mjs`,
// incrustado como texto por el bundler para que la tarjeta no dependa de una
// ruta del disco en el build.
import huella from '../../../../public/huella.svg?raw';

import { OG_HEIGHT, OG_WIDTH, cardDigest, type OgCard } from '../../../registro-ar/lib/og-card.ts';
import { drawCard } from '../../../registro-ar/lib/og-draw.ts';
import { BRECHAS } from '../../../lib/registro.ts';
import { SITIO } from '../../../lib/tarjeta-sitio.ts';
import { TEMA, huellaDeTarjeta, tarjetaDeBrecha } from '../../../lib/tarjeta.ts';

export const prerender = true;

export const getStaticPaths = (() =>
  BRECHAS.map((brecha) => {
    const tarjeta = tarjetaDeBrecha(brecha);
    return {
      params: { file: `${brecha.id}.${cardDigest(tarjeta, SITIO)}` },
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
