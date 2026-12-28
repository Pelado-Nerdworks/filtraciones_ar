/**
 * Tests of the guides as this site serves them.
 *
 * Two things are guarded here. One: every kind of data the register can expose
 * has somewhere to send a reader, so a chip on a case page never points at a
 * guide that does not exist. Two: the guardrails of the text hold — the guides
 * say in so many words that this site cannot look up a person's number, they
 * name no law beyond the one the register already cites, and they link nothing
 * external except the authority's own page.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { BRECHAS, CATEGORY_LABEL } from '../src/lib/registro.ts';
import {
  AAIP_URL,
  AVISO_SIN_CONSULTA,
  GUIAS,
  casosDeGuia,
  guiaDeCategoria,
  guiaPath,
  guiaPorSlug,
} from '../src/lib/guias.ts';
import type { DataCategory } from '../src/lib/registro.ts';

/** Every category that appears in a published case. */
const categoriasUsadas = new Set<DataCategory>(
  BRECHAS.flatMap((brecha) => [...brecha.dataCategories]),
);

describe('el índice de guías', () => {
  it('tiene las ocho guías, con slugs únicos', () => {
    assert.equal(GUIAS.length, 8);
    assert.equal(new Set(GUIAS.map((guia) => guia.slug)).size, 8);
  });

  it('sirve cada una bajo /guias/', () => {
    for (const guia of GUIAS) {
      assert.equal(guiaPath(guia.slug), `/guias/${guia.slug}/`);
      assert.equal(guiaPorSlug(guia.slug)?.slug, guia.slug);
    }
  });

  it('no deja ninguna guía sin título ni sin pasos', () => {
    for (const guia of GUIAS) {
      assert.ok(guia.heading.length > 0, guia.slug);
      assert.ok(guia.description.length > 0, guia.slug);
      assert.ok(guia.steps.length > 0, guia.slug);
      assert.ok(guia.risks.length > 0, guia.slug);
    }
  });
});

describe('guías y categorías de dato', () => {
  it('cubre todos los datos que expuso algún caso, salvo el perfil de usuario', () => {
    const sinGuia = [...categoriasUsadas].filter(
      (categoria) => guiaDeCategoria(categoria) === undefined,
    );
    assert.deepEqual(sinGuia, ['profile'], `sin guía: ${sinGuia.map((c) => CATEGORY_LABEL[c]).join(', ')}`);
  });

  it('no declara una categoría que el registro no conoce', () => {
    for (const guia of GUIAS) {
      for (const categoria of guia.categories) {
        assert.ok(CATEGORY_LABEL[categoria], `${guia.slug}: ${categoria}`);
      }
    }
  });

  it('lista solo casos que expusieron ese dato, de nuevo a viejo', () => {
    for (const guia of GUIAS) {
      const casos = casosDeGuia(guia, BRECHAS);
      for (const caso of casos) {
        assert.ok(
          caso.dataCategories.some((categoria) => guia.categories.includes(categoria)),
          `${guia.slug}: ${caso.id}`,
        );
      }
      const fechas = casos.map((caso) => caso.date);
      assert.deepEqual(fechas, [...fechas].sort().reverse(), guia.slug);
    }
  });
});

describe('los guardarraíles del texto', () => {
  const textos = GUIAS.flatMap((guia) => [
    guia.what,
    ...guia.risks,
    ...guia.steps.flatMap((paso) => [paso.title, paso.body]),
  ]);

  it('avisa que el sitio no consulta datos de personas', () => {
    assert.match(AVISO_SIN_CONSULTA, /no guarda datos filtrados ni identificadores de personas/);
  });

  it('no nombra otra ley ni otro plazo que los del registro', () => {
    for (const texto of textos) {
      for (const ley of texto.match(/Ley\s\d+\.\d+/g) ?? []) {
        assert.equal(ley, 'Ley 25.326', texto);
      }
      for (const plazo of texto.match(/\d+\s+días[^.,]*/g) ?? []) {
        assert.match(plazo, /^10 días corridos/, texto);
      }
    }
  });

  it('no trae teléfonos ni enlaces fuera de la autoridad de aplicación', () => {
    for (const texto of textos) {
      assert.equal(texto.match(/\bhttps?:\/\/\S+/g), null, texto);
      assert.equal(texto.match(/\b\d{4}-\d{4}\b|\b0800[\s-]?\d+/g), null, texto);
    }
    assert.equal(AAIP_URL, 'https://www.argentina.gob.ar/aaip/datospersonales');
  });

  it('no promete que el problema se resuelve', () => {
    for (const texto of textos) {
      assert.doesNotMatch(texto, /garantiz|te aseguramos|se resuelve/i, texto);
    }
  });
});
