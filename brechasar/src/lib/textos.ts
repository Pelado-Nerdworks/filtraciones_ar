/**
 * Títulos y descripciones de las páginas.
 *
 * Adaptado de brechas.es (src/data/textos.ts, MIT): la idea de elegir la primera
 * variante que entra en el límite que Google muestra es suya. Lo que cambia es
 * que acá nada se redacta: el titular y el resumen son los que aprobó la
 * revisión del registro, y la descripción se arma cortando frases enteras de ese
 * resumen, nunca inventando una.
 */

import {
  anio,
  VERIFICATION_LABEL,
  VERIFICATION_SHORT_LABEL,
} from './registro.ts';
import {
  previewPrefix,
  previewSentence,
} from '../registro-ar/lib/incident-detail.ts';
import { conMarca } from './seo.ts';
import type { Incident } from './registro.ts';

/**
 * Lo que tiene que decir el título compartido antes que nada, cuando el caso no
 * está confirmado.
 *
 * Esto arregla algo que se veía mal: la vista previa de un caso desmentido decía
 * «Brecha en Hospital Español de Mendoza (2026)» y la descripción hablaba de la
 * oferta de datos sin nombrar la negativa de la organización. Quien ve el enlace
 * en WhatsApp o en un buscador casi nunca abre la ficha, así que la compuerta
 * tiene que estar en el fragmento. Usa la etiqueta corta del registro, que es la
 * que entra en los 65 caracteres; la larga nombra a la organización y acá el
 * nombre ya está en el título.
 */
function prefijoVerificacion(brecha: Incident): string | null {
  if (previewPrefix(brecha) === null) return null;
  return (
    VERIFICATION_SHORT_LABEL[brecha.verification] ??
    VERIFICATION_LABEL[brecha.verification]
  );
}

/** Google recorta lo que pase de estos límites. */
export const LIMITES = { titulo: 65, descripcion: 165 } as const;

/** La primera opción que entra, de la más completa a la más corta. */
export function elegir(maximo: number, ...opciones: string[]): string {
  return opciones.find((texto) => texto.length <= maximo) ?? opciones.at(-1)!;
}

/**
 * El último recurso del título: lo mínimo que tiene que decir, aunque no entre
 * en el límite. Un nombre de organización largo no se recorta nunca —antes que
 * un título prolijo que nombre mal a la organización, que lo corte el buscador—
 * y el estado tampoco, porque es lo que el fragmento tiene que adelantar.
 */
export function tituloMinimo(brecha: Incident): string {
  const prefijo = prefijoVerificacion(brecha);
  return prefijo === null
    ? `${brecha.organization} (${anio(brecha.date)})`
    : `${prefijo}: ${brecha.organization}`;
}

/** Título de una ficha. La marca va solo si entra: Google ya la muestra arriba. */
export function tituloBrecha(brecha: Incident): string {
  const año = anio(brecha.date);
  const prefijo = prefijoVerificacion(brecha);
  if (prefijo !== null) {
    // El prefijo no es opcional: si no entra, se achica lo que lo acompaña,
    // nunca el estado. Primero la etiqueta larga, que dice quién desmiente, y
    // solo si no entra la corta, porque el nombre de la organización ya está en
    // la misma línea.
    const largo = previewPrefix(brecha) ?? prefijo;
    return elegir(
      LIMITES.titulo,
      `${largo}: brecha en ${brecha.organization} (${año})`,
      `${largo}: ${brecha.organization} (${año})`,
      `${prefijo}: brecha en ${brecha.organization} (${año})`,
      `${prefijo}: ${brecha.organization} (${año})`,
      tituloMinimo(brecha),
    );
  }
  return elegir(
    LIMITES.titulo,
    conMarca(`Brecha en ${brecha.organization} (${año})`),
    `Brecha en ${brecha.organization} (${año}): ${brecha.headline}`,
    `Brecha en ${brecha.organization} (${año})`,
    `${brecha.organization} (${año}): ${brecha.headline}`,
    tituloMinimo(brecha),
  );
}

/**
 * Las frases enteras del resumen que entran en el límite, o `''` cuando no
 * entra ni la primera. Nunca corta una frase al medio.
 */
function frasesEnteras(resumen: string, limite: number): string {
  if (resumen.length <= limite) return resumen;
  let texto = '';
  for (const frase of resumen.split(/(?<=\.)\s+/)) {
    const siguiente = texto ? `${texto} ${frase}` : frase;
    if (siguiente.length > limite) break;
    texto = siguiente;
  }
  return texto;
}

/**
 * Descripción de una ficha: las frases enteras del resumen aprobado que entran
 * en el límite. Si ni la primera entra, se usa el titular, que también es del
 * registro. No agrega ni una palabra de nuestra parte.
 */
export function descripcionBrecha(brecha: Incident): string {
  // El estado va adelante y tiene lugar reservado: es la frase que el registro
  // ya publica en la ficha, no una redacción nueva.
  const aviso = previewSentence(brecha);
  const limite =
    aviso === null ? LIMITES.descripcion : LIMITES.descripcion - aviso.length - 1;
  const conAviso = (texto: string): string =>
    aviso === null ? texto : `${aviso} ${texto}`;

  const texto = frasesEnteras(brecha.exposedSummary, limite);
  if (texto) return conAviso(texto);
  // Ni una frase entera entra: queda el titular, que también es del registro, y
  // si tampoco entra, el aviso solo. Nunca una frase cortada al medio.
  if (brecha.headline.length <= limite) return conAviso(brecha.headline);
  return aviso ?? brecha.headline;
}

/**
 * Lo primero que tiene que decir el fragmento de una interrupción, y por eso
 * tiene lugar reservado en el título y en la descripción: quien ve el enlace en
 * WhatsApp o en un buscador casi nunca abre la página, y la confusión que hay
 * que evitar es justo esa, que lea «brecha» donde no hubo exposición.
 */
const AVISO_INTERRUPCION =
  'Interrupción de servicio, sin exposición de datos acreditada.';

/**
 * Título de una interrupción. El tipo de caso va adelante y no se achica: antes
 * un título que el buscador corte que uno que la haga pasar por una brecha.
 */
export function tituloInterrupcion(interrupcion: Incident): string {
  const año = anio(interrupcion.date);
  return elegir(
    LIMITES.titulo,
    `Interrupción de servicio en ${interrupcion.organization} (${año})`,
    `Interrupción en ${interrupcion.organization} (${año})`,
    `Interrupción: ${interrupcion.organization}`,
  );
}

/**
 * Descripción de una interrupción: el aviso del tipo de caso y, en lo que
 * sobra, las frases enteras del resumen aprobado. Como en las fichas, nada se
 * redacta acá.
 */
export function descripcionInterrupcion(interrupcion: Incident): string {
  const limite = LIMITES.descripcion - AVISO_INTERRUPCION.length - 1;
  const resumen = frasesEnteras(interrupcion.exposedSummary, limite);
  const texto =
    resumen ||
    (interrupcion.headline.length <= limite ? interrupcion.headline : '');
  return texto ? `${AVISO_INTERRUPCION} ${texto}` : AVISO_INTERRUPCION;
}
