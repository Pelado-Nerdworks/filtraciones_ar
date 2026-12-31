/**
 * El sitio de tarjetas de brechasar.com, ya con su huella.
 *
 * Va en un módulo aparte porque la huella digital del dibujo necesita el SVG de
 * la marca, y ese archivo se lee con el `?raw` de Vite, que solo resuelve
 * adentro de un build. La página y el endpoint importan esto; las pruebas arman
 * su propio `CardSite` leyendo el mismo archivo del disco.
 */

import huella from '../../public/huella.svg?raw';
import {
  sitioDeInterrupciones,
  sitioDeTarjetas,
  type CardSite,
} from './tarjeta.ts';

export const SITIO: CardSite = sitioDeTarjetas(huella);

/** El mismo dibujo, para las tarjetas de las interrupciones. */
export const SITIO_INTERRUPCION: CardSite = sitioDeInterrupciones(SITIO);
