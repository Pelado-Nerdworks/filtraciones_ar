/**
 * La tarjeta social de una ficha, con la marca de brechasar.com.
 *
 * Lo que la tarjeta dice y cómo se mide el texto es del registro: `og-card.ts`
 * y `og-draw.ts` vienen copiados de la app raíz por `tools/sync-data.mjs`, así
 * que las dos ediciones comparten el vocabulario, el recorte y el digest del
 * nombre del archivo. Lo que cambia acá es la pinta: los colores del sitio, su
 * huella y el directorio donde viven las imágenes.
 *
 * Código y comentarios en inglés en los módulos del registro; acá, como en el
 * resto de este sitio, en castellano.
 */

import {
  cardAlt,
  cardDigest,
  cardForIncident,
  cardPath,
  type CardSite,
  type OgCard,
} from '../registro-ar/lib/og-card.ts';
import { cardLook, type CardTheme } from '../registro-ar/lib/og-draw.ts';
import { BRAND } from './seo.ts';
import type { Incident } from './registro.ts';

export { cardAlt as textoAlternativo, cardDigest as digest };
export type { CardSite, OgCard };

/** Dónde publica este sitio sus tarjetas. */
export const OG_DIR = '/og/brecha';

/**
 * Dónde van las tarjetas de las interrupciones. Directorio aparte: la URL de la
 * imagen viaja en la etiqueta `og:image`, y la foto de una interrupción no se
 * sirve desde una ruta que dice «brecha».
 */
export const OG_DIR_INTERRUPCION = '/og/interrupcion';

/**
 * Los colores de la tarjeta, los mismos que `tools/og-image.mjs` le da a la
 * imagen de marca: la tarjeta de una ficha y la del sitio tienen que leerse
 * como del mismo lugar.
 *
 * Son valores fijos, no las variables de `global.css`: una tarjeta es una
 * imagen sola, siempre sobre papel claro, y no tiene tema del sistema que
 * seguir. La huella sí lleva los tres colores de la bandera, como en el sitio.
 */
export const TEMA: CardTheme = {
  paper: '#faf8f5',
  ink: '#161310',
  accent: '#1f6fb2',
  band: '#1f6fb2',
  line: '#e2dcd3',
  quiet: '#6b635a',
  font: "'Liberation Serif', 'Nimbus Roman', 'Times New Roman', Georgia, serif",
  // La huella mide 84 unidades de lado en su propio viewBox; a 0.7 queda en 59
  // píxeles, a la izquierda del dominio y a la altura de los chips.
  mark: {
    scale: 0.7,
    offsetX: 72,
    attrs:
      'fill="none" stroke="#74acdf" stroke-linecap="round" stroke-linejoin="round" stroke-width="3.6"',
  },
};

/**
 * La huella con los colores escritos, lista para el dibujo.
 *
 * El archivo se pinta con clases y una regla de `prefers-color-scheme`; eso
 * sirve en una página y no en una imagen suelta, donde no hay tema que
 * consultar. `isotypeStrokes` le saca el CSS, y acá cada clase recibe el color
 * que le corresponde sobre papel: la placa celeste honda, las líneas blancas
 * encima y el disco con el dorado del Sol de Mayo.
 */
export function huellaDeTarjeta(huellaSvg: string): string {
  return huellaSvg
    .replace(/class="placa"/g, 'fill="#15558b" stroke="none"')
    .replace(/class="linea"/g, 'stroke="#ffffff"')
    .replace(/class="sol"/g, 'stroke="#f6b40e"');
}

/**
 * El sitio de tarjetas de brechasar.com: el directorio y la huella digital del
 * dibujo. Recibe la huella en SVG porque el archivo se lee de maneras distintas
 * en el build y en las pruebas; `tarjeta-sitio.ts` arma el del sitio.
 */
export const sitioDeTarjetas = (huellaSvg: string): CardSite => ({
  dir: OG_DIR,
  look: cardLook(TEMA, huellaDeTarjeta(huellaSvg)),
});

/**
 * El mismo dibujo, en el directorio de las interrupciones. Recibe el sitio ya
 * armado en lugar de calcular otra huella digital: si las dos se calcularan por
 * separado podrían separarse, y entonces una tarjeta cambiaría de nombre sin
 * que haya cambiado el dibujo.
 */
export const sitioDeInterrupciones = (sitio: CardSite): CardSite => ({
  dir: OG_DIR_INTERRUPCION,
  look: sitio.look,
});

/** La tarjeta de una ficha. */
export const tarjetaDeBrecha = (brecha: Incident): OgCard =>
  cardForIncident(brecha, BRAND);

/**
 * La tarjeta de una interrupción. Es la misma función del registro: `og-card.ts`
 * mira el tipo de caso y arma los chips sin el nivel de riesgo, así que acá no
 * hay nada que decidir.
 */
export const tarjetaDeInterrupcion = tarjetaDeBrecha;

/** La ruta de la tarjeta dentro del sitio, con su digest. */
export const tarjetaPath = (id: string, tarjeta: OgCard, sitio: CardSite): string =>
  cardPath(id, tarjeta, sitio);
