/**
 * Searching the register by organization and by kind of exposed data.
 *
 * What these tests guard is the promise the home page makes: typing "DNI" or
 * "contraseña" has to narrow the listing to the published cases that exposed
 * that kind of data, and must never match a record that did not expose it. They
 * also guard the thing a careless synonym list would break — a term naming a
 * category the record does not have.
 *
 * Nothing here looks up a person: the register holds no leaked record and no
 * identifier of anybody affected, so a query is only ever matched against an
 * organization name and the names of the data categories.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';

import type { DataCategory, Incident } from '../src/types/incident.ts';
import { CATEGORY_LABEL } from '../src/lib/taxonomy.ts';
import { foldForSearch } from '../src/lib/stats.ts';
import {
  CATEGORY_TERMS,
  categorySearchText,
  categoryTerms,
  filterIncidents,
  incidentSearchText,
  looksLikeIdNumber,
  matchesSearch,
} from '../src/lib/data-search.ts';

function make(partial: Partial<Incident> & Pick<Incident, 'id' | 'date'>): Incident {
  return {
    kind: 'exposure',
    organization: 'Organización (ejemplo)',
    sector: 'otros',
    headline: 'Correos',
    exposedSummary: 'Correos',
    dataCategories: ['email'],
    risk: 'r1',
    verification: 'reported',
    sources: [],
    peopleAffected: null,
    synthetic: true,
    ...partial,
  };
}

const withDni = make({ id: 'dni', date: '2024-01-01', dataCategories: ['national-id'], risk: 'r3' });
const withCuil = make({ id: 'cuil', date: '2024-01-02', dataCategories: ['tax-id'], risk: 'r3' });
const withPassword = make({ id: 'pass', date: '2024-01-03', dataCategories: ['password'], risk: 'r3' });
const withHealth = make({ id: 'salud', date: '2024-01-04', dataCategories: ['health'], risk: 'r4' });
const withEmail = make({ id: 'mail', date: '2024-01-05', dataCategories: ['email'], risk: 'r1' });

describe('foldForSearch, as the search uses it', () => {
  it('ignores case and accents', () => {
    assert.equal(foldForSearch('  Educación  '), 'educacion');
    assert.equal(foldForSearch('Contraseña'), 'contrasena');
    assert.ok(foldForSearch('Universidad Nacional').includes('nacional'));
  });
});

describe('the synonyms of each category', () => {
  it('names a category and never invents one', () => {
    const categories = Object.keys(CATEGORY_TERMS) as DataCategory[];
    assert.deepEqual([...categories].sort(), [...(Object.keys(CATEGORY_LABEL) as DataCategory[])].sort());
  });

  it('always includes the public label of the category', () => {
    for (const category of Object.keys(CATEGORY_TERMS) as DataCategory[]) {
      assert.ok(categoryTerms(category).includes(CATEGORY_LABEL[category]), category);
      assert.ok(
        categorySearchText([category]).includes(foldForSearch(CATEGORY_LABEL[category])),
        category,
      );
    }
  });

  it('offers a folded haystack, and a repeated category adds nothing', () => {
    const text = categorySearchText(['national-id', 'tax-id', 'national-id']);
    assert.equal(text, text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase());
    assert.equal(text, categorySearchText(['national-id', 'tax-id']));
  });

  it('puts the organization and the data in the same haystack', () => {
    const text = incidentSearchText(
      make({ id: 'x', date: '2024-01-01', organization: 'Obra Social (ejemplo)', dataCategories: ['health'] }),
    );
    assert.ok(text.includes('obra social'));
    assert.ok(text.includes('historia clinica'));
  });
});

describe('matchesSearch', () => {
  it('finds a national id by "dni", "documento" and "identidad"', () => {
    for (const query of ['dni', 'DNI', 'documento', 'identidad']) {
      assert.ok(matchesSearch(withDni, query), query);
    }
  });

  it('finds a tax id by "cuit" and by "cuil"', () => {
    for (const query of ['cuit', 'cuil', 'CUIT']) {
      assert.ok(matchesSearch(withCuil, query), query);
    }
  });

  it('finds a password without the ñ, and by "clave"', () => {
    for (const query of ['contrasena', 'contraseña', 'clave', 'claves']) {
      assert.ok(matchesSearch(withPassword, query), query);
    }
  });

  it('finds health data by "historia clinica" and by "salud"', () => {
    for (const query of ['historia clinica', 'historia clínica', 'salud', 'datos medicos']) {
      assert.ok(matchesSearch(withHealth, query), query);
    }
  });

  it('never matches data the record did not expose', () => {
    assert.ok(!matchesSearch(withEmail, 'dni'));
    assert.ok(!matchesSearch(withEmail, 'contrasena'));
    assert.ok(!matchesSearch(withEmail, 'historia clinica'));
    assert.ok(!matchesSearch(withDni, 'tarjeta'));
    assert.ok(!matchesSearch(withHealth, 'cbu'));
  });

  it('still matches part of the organization name', () => {
    const bank = make({ id: 'b', date: '2024-01-01', organization: 'Banco regional (ejemplo)' });
    assert.ok(matchesSearch(bank, 'BANCO'));
    assert.ok(!matchesSearch(bank, 'municipio'));
  });

  it('treats an empty query as no query', () => {
    assert.ok(matchesSearch(withEmail, ''));
    assert.ok(matchesSearch(withEmail, '   '));
  });
});

describe('filterIncidents', () => {
  const rows = [
    make({ id: 'a', date: '2023-04-01', organization: 'Obra social (ejemplo)', risk: 'r4', dataCategories: ['health'] }),
    make({ id: 'b', date: '2024-04-01', organization: 'Banco regional (ejemplo)', risk: 'r3', dataCategories: ['bank-account'] }),
    make({ id: 'c', date: '2024-08-01', organization: 'Club (ejemplo)', risk: 'r1' }),
  ];

  it('returns everything with no filters', () => {
    assert.equal(filterIncidents(rows, {}).length, 3);
  });

  it('matches part of the organization name, accent-insensitively', () => {
    assert.deepEqual(
      filterIncidents(rows, { search: 'BANCO' }).map((r) => r.id),
      ['b'],
    );
  });

  it('matches the kind of exposed data too', () => {
    assert.deepEqual(
      filterIncidents(rows, { search: 'historia clinica' }).map((r) => r.id),
      ['a'],
    );
    assert.deepEqual(
      filterIncidents(rows, { search: 'CBU' }).map((r) => r.id),
      ['b'],
    );
    assert.deepEqual(filterIncidents(rows, { search: 'dni' }), []);
  });

  it('filters by year', () => {
    assert.deepEqual(
      filterIncidents(rows, { year: 2024 }).map((r) => r.id),
      ['b', 'c'],
    );
  });

  it('filters by risk', () => {
    assert.deepEqual(
      filterIncidents(rows, { risk: 'r4' }).map((r) => r.id),
      ['a'],
    );
  });

  it('combines filters', () => {
    assert.deepEqual(filterIncidents(rows, { year: 2024, risk: 'r4' }), []);
    assert.deepEqual(
      filterIncidents(rows, { search: 'cuenta bancaria', year: 2024 }).map((r) => r.id),
      ['b'],
    );
  });

  it('treats an empty query and null filters as no filter', () => {
    assert.equal(
      filterIncidents(rows, { search: '   ', year: null, risk: null }).length,
      3,
    );
  });
});

describe('looksLikeIdNumber', () => {
  // Every number below is invented. No real document number belongs in this
  // repository, and none of these is anybody's.
  it('recognises a bare DNI of seven or eight digits', () => {
    for (const query of ['1234567', '30123456', '45678901']) {
      assert.ok(looksLikeIdNumber(query), query);
    }
  });

  it('recognises the separators people actually type', () => {
    for (const query of [
      '30.123.456',
      '30 123 456',
      '30-123-456',
      ' 30.123.456 ',
      '20-12345678-9',
      '20123456789',
      '27/12345678/4',
    ]) {
      assert.ok(looksLikeIdNumber(query), query);
    }
  });

  it('is not fooled by the words the search box suggests', () => {
    for (const query of [
      'DNI',
      'dni',
      'CUIT',
      'CUIL o CUIT',
      'tarjeta',
      'RENAPER',
      'contraseña',
      'historia clinica',
      '',
      '   ',
    ]) {
      assert.ok(!looksLikeIdNumber(query), query);
    }
  });

  it('leaves short numbers, years and mixed text alone', () => {
    for (const query of ['2022', '12345', 'PAMI 2026', 'ruta 9', 'caso 2021-10']) {
      assert.ok(!looksLikeIdNumber(query), query);
    }
  });

  it('changes no result, only the message', () => {
    const rows = [
      make({ id: 'a', date: '2024-01-01', organization: 'Banco regional (ejemplo)' }),
    ];
    assert.deepEqual(filterIncidents(rows, { search: '30123456' }), []);
    assert.equal(filterIncidents(rows, { search: 'banco' }).length, 1);
  });
});

describe('what the search box and the empty state say', () => {
  const searchBox = readFileSync('src/components/SearchBox.astro', 'utf8');
  const table = readFileSync('src/components/IncidentTable.astro', 'utf8');
  const script = readFileSync('src/scripts/home-filters.ts', 'utf8');

  it('never invites anybody to type a document number', () => {
    const placeholder = /placeholder="([^"]+)"/.exec(searchBox)?.[1];
    assert.equal(placeholder, 'Buscá una organización o un tipo de dato');
    assert.ok(searchBox.includes('No consultamos números de DNI ni CUIT.'));
  });

  it('answers a document number with its own message, not the generic one', () => {
    assert.ok(table.includes('data-empty-id'));
    assert.ok(table.includes('No buscamos por número de DNI, CUIL o CUIT.'));
    assert.ok(
      table.includes('no guarda datos filtrados ni identificadores de personas'),
    );
    assert.ok(table.includes('href="/guia/dni/"'));
    assert.ok(table.includes('href="/guia/cuil-o-cuit/"'));
    // The generic message stays, and stops suggesting a number.
    assert.ok(table.includes('No encontramos filtraciones con esos filtros.'));
    assert.ok(table.includes('o un tipo de dato (DNI, CUIT, contraseña…)'));
  });

  it('shows exactly one of the two messages at a time', () => {
    assert.ok(script.includes('emptyMessage.hidden = visible > 0 || askedForANumber'));
    assert.ok(script.includes('emptyIdMessage.hidden = visible > 0 || !askedForANumber'));
  });

  it('keeps the client copy of looksLikeIdNumber identical to the module', () => {
    const body = (source: string): string => {
      const match = /function looksLikeIdNumber\(value: string\): boolean \{([\s\S]*?)\n\}/.exec(
        source,
      );
      assert.ok(match, 'looksLikeIdNumber not found');
      return match[1]!.trim();
    };
    const module = readFileSync('src/lib/data-search.ts', 'utf8');
    assert.equal(body(script), body(module));
  });
});
