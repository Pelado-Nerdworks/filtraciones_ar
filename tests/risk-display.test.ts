/**
 * Verification before risk.
 *
 * The register keeps two independent things about a case: how serious the
 * exposure would be (the risk) and how much we could check (the verification).
 * Until this PR the listings printed the risk in a solid red chip and the
 * verification in a faint grey one, so a case the organization had *denied*
 * came out of the page as the gravest thing in the register. The register never
 * decided the case was false; the layout decided it was true.
 *
 * These tests guard the gate, not the look:
 *
 *  - a confirmed case is untouched, colour included;
 *  - nothing confirmed prints the level in a neutral tone and never first;
 *  - a denial prints no level at all in a listing, a card or a shared preview,
 *    and keeps it on its own page as secondary text with the condition spelled
 *    out;
 *  - and none of this changes a stored level, a count or an order.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Incident } from '../src/types/incident.ts';
import { INCIDENTS } from '../src/data/incidents.ts';
import {
  CONFIRMED_VERIFICATIONS,
  RISK_LABEL,
  VERIFICATION_LABEL,
  VERIFICATION_ORDER,
  VERIFICATION_SHORT_LABEL,
  riskDisplay,
} from '../src/lib/taxonomy.ts';
import {
  potentialRiskNote,
  previewPrefix,
  previewSentence,
  standfirst,
  withPreviewPrefix,
} from '../src/lib/incident-detail.ts';

function make(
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

/** The case that started this: worst level, newest date, and denied. */
const desmentido = make({
  id: 'desmentido-r4',
  date: '2026-12-21',
  risk: 'r4',
  verification: 'denied',
});

describe('riskDisplay', () => {
  it('leaves a confirmed case exactly as it was', () => {
    for (const estado of CONFIRMED_VERIFICATIONS) {
      assert.equal(riskDisplay(estado, 'listado'), 'confirmado');
      assert.equal(riskDisplay(estado, 'ficha'), 'confirmado');
    }
  });

  it('hides the level of a denial in a listing and keeps it on the page', () => {
    assert.equal(riskDisplay('denied', 'listado'), 'oculto');
    assert.equal(riskDisplay('denied', 'ficha'), 'potencial');
  });

  it('shows an unconfirmed level, neutral, on every surface', () => {
    for (const estado of ['reported', 'in-review', 'unconfirmed'] as const) {
      assert.equal(riskDisplay(estado, 'listado'), 'potencial');
      assert.equal(riskDisplay(estado, 'ficha'), 'potencial');
    }
  });

  it('decides for every state the register can hold', () => {
    for (const estado of VERIFICATION_ORDER) {
      assert.ok(
        ['confirmado', 'potencial', 'oculto'].includes(
          riskDisplay(estado, 'listado'),
        ),
      );
    }
  });

  it('never hides a level the register published', () => {
    // The gate is about how a surface prints the level, not about the record.
    for (const incident of INCIDENTS) {
      assert.ok(RISK_LABEL[incident.risk]);
    }
  });
});

describe('potentialRiskNote', () => {
  it('says nothing when the case is confirmed', () => {
    for (const estado of CONFIRMED_VERIFICATIONS) {
      assert.equal(potentialRiskNote(make({ id: 'a', date: '2026-01-01', verification: estado })), null);
    }
  });

  it('keeps the level of a denial, with the condition and the denounced data', () => {
    assert.equal(
      potentialRiskNote(desmentido),
      'Riesgo potencial: muy alto, en caso de confirmarse la exposición de los datos denunciados.',
    );
  });

  it('says «reportados» when nobody denied anything', () => {
    const nota = potentialRiskNote(make({ id: 'b', date: '2026-01-01', risk: 'r3' }));
    assert.ok(nota?.includes('datos reportados'));
    assert.ok(nota?.includes('en caso de confirmarse'));
  });

  it('never states the exposure as a fact', () => {
    for (const estado of ['denied', 'reported', 'in-review', 'unconfirmed'] as const) {
      const nota = potentialRiskNote(make({ id: 'c', date: '2026-01-01', verification: estado }));
      assert.ok(nota !== null);
      assert.ok(nota.startsWith('Riesgo potencial:'));
    }
  });
});

describe('what a shared link says before anybody opens it', () => {
  it('leads with the denial', () => {
    assert.equal(previewPrefix(desmentido), 'Desmentido por la organización');
    assert.equal(previewSentence(desmentido), 'La organización desmintió este caso.');
  });

  it('leads with the lack of confirmation', () => {
    const sinConfirmar = make({ id: 'd', date: '2026-01-01', verification: 'reported' });
    assert.equal(previewPrefix(sinConfirmar), 'Sin confirmar');
    assert.equal(previewSentence(sinConfirmar), 'Nadie confirmó este caso todavía.');
  });

  it('adds nothing to a confirmed case', () => {
    const confirmado = make({ id: 'e', date: '2026-01-01', verification: 'org-confirmed' });
    assert.equal(previewPrefix(confirmado), null);
    assert.equal(previewSentence(confirmado), null);
    assert.equal(withPreviewPrefix(confirmado, 'Título'), 'Título');
  });

  it('puts the state in front of the title it is given', () => {
    assert.equal(
      withPreviewPrefix(desmentido, 'Correos — Organización (ejemplo)'),
      'Desmentido por la organización: Correos — Organización (ejemplo)',
    );
  });

  it('never prints a level in the preview of a denial', () => {
    const texto = `${previewSentence(desmentido)} ${withPreviewPrefix(desmentido, desmentido.headline)}`;
    assert.ok(!texto.toLowerCase().includes(RISK_LABEL.r4.toLowerCase()));
  });
});

describe('the standfirst of a case', () => {
  it('answers the verification first and conditions the level', () => {
    const texto = standfirst(desmentido);
    assert.ok(texto.indexOf('verificación') < texto.indexOf('riesgo'));
    assert.ok(texto.includes('si el caso se confirma'));
  });

  it('states the level plainly once somebody confirmed it', () => {
    const texto = standfirst(
      make({ id: 'f', date: '2026-01-01', risk: 'r4', verification: 'org-confirmed' }),
    );
    assert.ok(texto.includes('el riesgo es'));
    assert.ok(!texto.includes('si el caso se confirma'));
  });
});

describe('the wording of the states', () => {
  it('names who denies it, because the register never decides that', () => {
    assert.equal(VERIFICATION_LABEL.denied, 'Desmentido por la organización');
    assert.equal(VERIFICATION_SHORT_LABEL.denied, 'Desmentido');
  });

  it('keeps the order of the states untouched', () => {
    assert.deepEqual(VERIFICATION_ORDER, [
      'org-confirmed',
      'verified',
      'in-review',
      'reported',
      'unconfirmed',
      'denied',
    ]);
  });
});
