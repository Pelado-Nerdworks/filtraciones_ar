/**
 * Tests of the figures. They all have to be countable from the register: the
 * point of these is that no number on /estadisticas/ can drift away from the
 * cases, and that the one count which does not add up to the total — the kinds
 * of data — is the only one allowed to.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { BRECHAS, anio } from '../src/lib/registro.ts';
import {
  porAnio,
  porDato,
  porRiesgoConteo,
  porSector,
  porVerificacion,
  resumen,
} from '../src/lib/estadisticas.ts';
import {
  descripcionBrecha,
  LIMITES,
  tituloBrecha,
  tituloMinimo,
} from '../src/lib/textos.ts';
import { previewSentence } from '../src/registro-ar/lib/incident-detail.ts';

describe('los conteos', () => {
  it('por año suma el total y no se saltea años del medio', () => {
    const filas = porAnio();
    assert.equal(
      filas.reduce((suma, fila) => suma + fila.total, 0),
      BRECHAS.length,
    );
    const años = filas.map((fila) => Number(fila.etiqueta));
    for (let i = 1; i < años.length; i++) {
      assert.equal(años[i], años[i - 1]! + 1);
    }
  });

  it('por riesgo suma el total y trae los cuatro niveles pintados', () => {
    const filas = porRiesgoConteo();
    assert.equal(filas.length, 4);
    assert.deepEqual(
      filas.map((fila) => fila.nivel),
      [0, 1, 2, 3],
    );
    assert.equal(
      filas.reduce((suma, fila) => suma + fila.total, 0),
      BRECHAS.length,
    );
  });

  it('por sector y por verificación suman el total, de mayor a menor', () => {
    for (const filas of [porSector(), porVerificacion()]) {
      assert.equal(
        filas.reduce((suma, fila) => suma + fila.total, 0),
        BRECHAS.length,
      );
    }
    const sectores = porSector().map((fila) => fila.total);
    assert.deepEqual(sectores, [...sectores].sort((a, b) => b - a));
  });

  it('por tipo de dato suma más que el total, porque un caso expone varios', () => {
    const total = porDato().reduce((suma, fila) => suma + fila.total, 0);
    assert.equal(
      total,
      BRECHAS.reduce((suma, brecha) => suma + brecha.dataCategories.length, 0),
    );
    assert.ok(total > BRECHAS.length);
  });
});

describe('el resumen', () => {
  it('cuenta organizaciones, sectores y años sin repetir', () => {
    const { brechas, organizaciones, sectores, anios, primera, ultima } = resumen();
    assert.equal(brechas, BRECHAS.length);
    assert.equal(organizaciones, new Set(BRECHAS.map((b) => b.organization)).size);
    assert.equal(sectores, new Set(BRECHAS.map((b) => b.sector)).size);
    assert.equal(anios, new Set(BRECHAS.map((b) => anio(b.date))).size);
    assert.ok(primera <= ultima);
  });
});

describe('títulos y descripciones', () => {
  it('no se pasan de lo que muestra un buscador', () => {
    for (const brecha of BRECHAS) {
      const titulo = tituloBrecha(brecha);
      // Un nombre de organización largo no entra en el límite ni solo, y el
      // nombre no se recorta: antes que un título prolijo que nombre mal a la
      // organización, preferimos que el buscador lo corte. Eso sí, en ese caso
      // el título no puede traer nada más que lo mínimo: el nombre con el año,
      // o el estado con el nombre si el caso no está confirmado.
      assert.ok(
        titulo.length <= LIMITES.titulo || titulo === tituloMinimo(brecha),
        brecha.id,
      );
      assert.ok(descripcionBrecha(brecha).length <= LIMITES.descripcion, brecha.id);
    }
  });

  it('salen del registro: la descripción es texto del resumen o del titular', () => {
    for (const brecha of BRECHAS) {
      // Cuando el caso no está confirmado, la descripción abre con el aviso de
      // estado que el registro ya publica en la ficha; lo que sigue es, como
      // siempre, texto del resumen o el titular, nunca una frase nueva.
      const aviso = previewSentence(brecha);
      const completa = descripcionBrecha(brecha);
      const descripcion =
        aviso !== null && completa.startsWith(`${aviso} `)
          ? completa.slice(aviso.length + 1)
          : completa;
      assert.ok(completa.length > 0, brecha.id);
      assert.ok(
        brecha.exposedSummary.startsWith(descripcion) ||
          descripcion === brecha.headline ||
          completa === aviso,
        brecha.id,
      );
      assert.ok(tituloBrecha(brecha).includes(brecha.organization), brecha.id);
    }
  });
});
