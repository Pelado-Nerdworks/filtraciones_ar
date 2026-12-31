/**
 * The figures of /estadisticas/ and of the home page.
 *
 * All of them are derived by counting the register: there is no second table of
 * totals anybody could forget to update, and nothing here is an estimate. Where
 * a figure cannot be counted honestly — how many people were affected, for
 * instance — it is simply not produced.
 *
 * One caveat the page states out loud: the data-category counts add up to more
 * than the number of cases, because one case exposes several kinds of data.
 */

import {
  BRECHAS,
  CATEGORY_LABEL,
  RIESGOS,
  RISK_LABEL,
  SECTOR_LABEL,
  VERIFICATION_LABEL,
  VERIFICATION_ORDER,
  anio,
  cobertura,
} from './registro.ts';
import type { DataCategory, Incident, Sector } from './registro.ts';

export interface Conteo {
  readonly etiqueta: string;
  readonly total: number;
  /** Nivel de riesgo, cuando la fila es un riesgo: pinta la barra. */
  readonly nivel?: number;
}

/**
 * Sólo los casos que expusieron datos. Todo lo que cuenta datos expuestos pasa
 * por acá: una interrupción se publica igual, pero no es una filtración.
 */
export const soloExposiciones = (
  brechas: readonly Incident[] = BRECHAS,
): Incident[] => brechas.filter((brecha) => brecha.kind === 'exposure');

const contar = <T>(valores: readonly T[]): Map<T, number> => {
  const conteo = new Map<T, number>();
  for (const valor of valores) conteo.set(valor, (conteo.get(valor) ?? 0) + 1);
  return conteo;
};

/** Cases per year, oldest first, with the empty years in between included. */
export function porAnio(brechas: readonly Incident[] = BRECHAS): Conteo[] {
  const anios = brechas.map((brecha) => anio(brecha.date));
  if (anios.length === 0) return [];
  const conteo = contar(anios);
  const desde = Math.min(...anios);
  const hasta = Math.max(...anios);
  const filas: Conteo[] = [];
  for (let año = desde; año <= hasta; año++) {
    filas.push({ etiqueta: String(año), total: conteo.get(año) ?? 0 });
  }
  return filas;
}

/** Cases per risk level, worst first. */
export function porRiesgoConteo(brechas: readonly Incident[] = BRECHAS): Conteo[] {
  const conteo = contar(brechas.map((brecha) => brecha.risk));
  return RIESGOS.map((riesgo, nivel) => ({
    etiqueta: RISK_LABEL[riesgo],
    total: conteo.get(riesgo) ?? 0,
    nivel,
  }));
}

/** Cases per sector, most first. */
export function porSector(brechas: readonly Incident[] = BRECHAS): Conteo[] {
  const conteo = contar(brechas.map((brecha) => brecha.sector));
  return [...conteo.entries()]
    .sort((a, b) => b[1] - a[1] || SECTOR_LABEL[a[0]].localeCompare(SECTOR_LABEL[b[0]]))
    .map(([sector, total]) => ({ etiqueta: SECTOR_LABEL[sector as Sector], total }));
}

/**
 * Cases per kind of exposed data, most first. These add up to more than the
 * total: a case that exposed a DNI and a telephone is counted in both.
 */
export function porDato(brechas: readonly Incident[] = BRECHAS): Conteo[] {
  // Las interrupciones no expusieron nada, así que no aportan ninguna fila:
  // contarlas abajo haría que cada categoría pareciera más rara de lo que es
  // entre los casos que sí expusieron datos.
  const todas = soloExposiciones(brechas).flatMap((brecha) => [
    ...brecha.dataCategories,
  ]);
  const conteo = contar(todas);
  return [...conteo.entries()]
    .sort(
      (a, b) =>
        b[1] - a[1] ||
        CATEGORY_LABEL[a[0]].localeCompare(CATEGORY_LABEL[b[0]], 'es-AR'),
    )
    .map(([categoria, total]) => ({
      etiqueta: CATEGORY_LABEL[categoria as DataCategory],
      total,
    }));
}

/** Cases per verification state, from most to least confirmed. */
export function porVerificacion(brechas: readonly Incident[] = BRECHAS): Conteo[] {
  const conteo = contar(brechas.map((brecha) => brecha.verification));
  return VERIFICATION_ORDER.filter((estado) => conteo.has(estado)).map((estado) => ({
    etiqueta: VERIFICATION_LABEL[estado],
    total: conteo.get(estado) ?? 0,
  }));
}

export interface Resumen {
  readonly brechas: number;
  readonly organizaciones: number;
  readonly sectores: number;
  readonly anios: number;
  readonly primera: string;
  readonly ultima: string;
}

/** The headline figures of the register. */
export function resumen(brechas: readonly Incident[] = BRECHAS): Resumen {
  const { primera, ultima } = cobertura(brechas);
  return {
    brechas: brechas.length,
    organizaciones: new Set(brechas.map((brecha) => brecha.organization)).size,
    sectores: new Set(brechas.map((brecha) => brecha.sector)).size,
    anios: new Set(brechas.map((brecha) => anio(brecha.date))).size,
    primera,
    ultima,
  };
}
