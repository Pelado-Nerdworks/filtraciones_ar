/**
 * Verificación antes que gravedad, en brechasar.com.
 *
 * El defecto que arregla este archivo se veía en la portada: «Hospital Español
 * de Mendoza» es el caso más nuevo del registro y el de nivel más alto, pero la
 * organización lo desmintió. La tira «Las más graves del registro» lo ponía
 * primero, con la barra roja de «Muy alto» arriba de un desmentido en gris
 * chiquito, y la vista previa del enlace decía «Brecha en Hospital Español de
 * Mendoza (2026)» sin nombrar la negativa. El registro nunca dijo que el caso
 * fuera cierto; la portada sí.
 *
 * Lo que se vigila acá:
 *
 *  - la tira de destacados no muestra un caso desmentido;
 *  - el orden por riesgo del listado no pierde ni mueve a nadie, porque es el
 *    que reemplaza al escaneo visual;
 *  - el título y la descripción que se comparten adelantan el estado;
 *  - y un caso confirmado sigue saliendo exactamente igual que antes.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Incident } from '../src/lib/registro.ts';
import {
  BRECHAS,
  RISK_ORDER,
  masGraves,
  porRiesgo,
  riskDisplay,
} from '../src/lib/registro.ts';
import { LIMITES, descripcionBrecha, tituloBrecha } from '../src/lib/textos.ts';
import { filtrar } from '../src/lib/filtros.ts';

function caso(
  partial: Partial<Incident> & Pick<Incident, 'id' | 'date'>,
): Incident {
  return {
    organization: 'Organización (ejemplo)',
    sector: 'otros',
    kind: 'exposure',
    headline: 'Correos',
    exposedSummary: 'Correos.',
    dataCategories: ['email'],
    risk: 'r1',
    verification: 'reported',
    sources: [],
    peopleAffected: null,
    synthetic: true,
    ...partial,
  };
}

/** El caso que motivó todo: lo peor del registro, y desmentido. */
const desmentido = caso({
  id: 'desmentido-r4',
  date: '2026-12-21',
  risk: 'r4',
  verification: 'denied',
});
const confirmado = caso({
  id: 'confirmado-r2',
  date: '2020-01-01',
  risk: 'r2',
  verification: 'org-confirmed',
});

describe('las más graves', () => {
  it('no destaca un caso que la organización desmintió, ni siendo el peor', () => {
    const graves = masGraves([desmentido, confirmado], 4);
    assert.deepEqual(
      graves.map((brecha) => brecha.id),
      ['confirmado-r2'],
    );
  });

  it('deja la tira vacía antes que destacar un desmentido', () => {
    assert.deepEqual(masGraves([desmentido], 4), []);
  });

  it('ninguno de los desmentidos del registro aparece en la portada', () => {
    for (const brecha of masGraves(BRECHAS, 4)) {
      assert.notEqual(brecha.verification, 'denied');
    }
  });

  it('sigue devolviendo la cantidad pedida y ordenada por riesgo', () => {
    const graves = masGraves(BRECHAS, 4);
    assert.equal(graves.length, 4);
    const pesos = graves.map((brecha) => RISK_ORDER[brecha.risk]);
    assert.deepEqual(pesos, [...pesos].sort((a, b) => b - a));
  });
});

describe('el listado no pierde a nadie', () => {
  it('ordena por riesgo con todos los casos, desmentidos incluidos', () => {
    const ordenadas = porRiesgo(BRECHAS);
    assert.equal(ordenadas.length, BRECHAS.length);
    assert.deepEqual(
      new Set(ordenadas.map((brecha) => brecha.id)),
      new Set(BRECHAS.map((brecha) => brecha.id)),
    );
  });

  it('el filtro de riesgo sigue encontrando un caso desmentido', () => {
    const desmentidos = BRECHAS.filter((brecha) => brecha.verification === 'denied');
    assert.ok(desmentidos.length > 0);
    for (const brecha of desmentidos) {
      const encontradas = filtrar(BRECHAS, { riesgo: brecha.risk });
      assert.ok(encontradas.some((otra) => otra.id === brecha.id));
    }
  });
});

describe('lo que dice el enlace compartido', () => {
  it('pone el desmentido adelante del título', () => {
    const titulo = tituloBrecha(desmentido);
    assert.ok(titulo.startsWith('Desmentido'));
    assert.ok(titulo.length <= LIMITES.titulo);
  });

  it('pone la falta de confirmación adelante del título', () => {
    const titulo = tituloBrecha(caso({ id: 'sc', date: '2026-01-01' }));
    assert.ok(titulo.startsWith('Sin confirmar'));
    assert.ok(titulo.length <= LIMITES.titulo);
  });

  it('abre la descripción con el estado y no pasa del límite', () => {
    const texto = descripcionBrecha(desmentido);
    assert.ok(texto.startsWith('La organización desmintió este caso.'));
    assert.ok(texto.length <= LIMITES.descripcion);
  });

  it('nunca anuncia el nivel de riesgo de un caso desmentido', () => {
    for (const brecha of BRECHAS.filter((otra) => otra.verification === 'denied')) {
      const texto = `${tituloBrecha(brecha)} ${descripcionBrecha(brecha)}`.toLowerCase();
      for (const nivel of ['muy alto', 'riesgo alto', 'riesgo medio', 'riesgo bajo']) {
        assert.ok(!texto.includes(nivel), `${brecha.id}: «${nivel}» en la vista previa`);
      }
    }
  });

  it('los cuatro desmentidos del registro adelantan la negativa', () => {
    const desmentidos = BRECHAS.filter((brecha) => brecha.verification === 'denied');
    assert.ok(desmentidos.length > 0);
    for (const brecha of desmentidos) {
      assert.ok(
        tituloBrecha(brecha).startsWith('Desmentido'),
        `${brecha.id}: el título no dice que está desmentido`,
      );
      assert.ok(
        descripcionBrecha(brecha).startsWith('La organización desmintió este caso.'),
        `${brecha.id}: la descripción no dice que está desmentido`,
      );
    }
  });

  it('no le agrega nada al título ni a la descripción de un caso confirmado', () => {
    assert.ok(tituloBrecha(confirmado).startsWith('Brecha en '));
    assert.equal(descripcionBrecha(confirmado), confirmado.exposedSummary);
  });
});

describe('el tono del riesgo', () => {
  it('no cambia para un caso confirmado', () => {
    assert.equal(riskDisplay(confirmado.verification, 'listado'), 'confirmado');
  });

  it('esconde el nivel del desmentido en el listado y lo conserva en la ficha', () => {
    assert.equal(riskDisplay('denied', 'listado'), 'oculto');
    assert.equal(riskDisplay('denied', 'ficha'), 'potencial');
  });
});
