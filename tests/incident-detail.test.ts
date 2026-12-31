/**
 * Tests for the public detail page.
 *
 * What these guard: that the page never says more than the record holds (no
 * invented figure when there is none, no claim that something was confirmed when
 * it was not), that the explanation of the risk level agrees with the rule that
 * assigns it, and that the filters travelling in the URL survive a round trip
 * without letting a hand-edited value through.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Incident } from '../src/types/incident.ts';
import { INCIDENTS } from '../src/data/incidents.ts';
import {
  adviceSteps,
  backToListingHref,
  categoryLabels,
  describeFilters,
  detailPath,
  disruptionNotice,
  DISRUPTION_LABEL,
  hasFilters,
  joinWithAnd,
  knownFacts,
  openQuestions,
  organizationLink,
  readListingFilters,
  riskTriggers,
  standfirst,
  unconfirmedNotice,
} from '../src/lib/incident-detail.ts';
import {
  CONFIRMED_VERIFICATIONS,
  deriveRisk,
  RISK_LABEL,
} from '../src/lib/taxonomy.ts';
import { onlyExposures, uniqueById } from '../src/lib/stats.ts';
import { SYNTHETIC_INCIDENTS } from './fixtures/synthetic-incidents.ts';

function make(
  partial: Partial<Incident> & Pick<Incident, 'id' | 'date'>,
): Incident {
  return {
    organization: 'Organización (ejemplo)',
    sector: 'otros',
    kind: 'exposure',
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

describe('detailPath', () => {
  it('builds one distinct path per incident', () => {
    const paths = new Set(INCIDENTS.map((incident) => detailPath(incident)));
    assert.equal(paths.size, uniqueById(INCIDENTS).length);
  });

  it('keeps the id as the last segment', () => {
    assert.equal(
      detailPath({ id: 'ej-2026-09-fintech' }),
      '/filtracion/ej-2026-09-fintech',
    );
  });
});

describe('riskTriggers', () => {
  it('names at least one category for every fixture', () => {
    // Una interrupción no expuso nada, así que no hay categoría que nombrar:
    // su texto se prueba en el bloque de interrupciones, más abajo.
    for (const incident of onlyExposures(INCIDENTS)) {
      assert.ok(
        riskTriggers(incident).length > 0,
        `${incident.id} publishes a risk level no exposed category explains`,
      );
    }
  });

  it('only names categories the incident actually exposed', () => {
    for (const incident of INCIDENTS) {
      for (const category of riskTriggers(incident)) {
        assert.ok(incident.dataCategories.includes(category));
      }
    }
  });

  it('agrees with the rule that derives the level', () => {
    for (const incident of onlyExposures(INCIDENTS)) {
      assert.equal(deriveRisk(incident.dataCategories), incident.risk);
      // The trigger must belong to the published level, not to a milder one.
      assert.equal(deriveRisk(riskTriggers(incident)), incident.risk);
    }
  });
});

describe('knownFacts', () => {
  it('explains the risk level with the categories behind it', () => {
    const incident = make({
      id: 'x',
      date: '2026-01-01',
      dataCategories: ['health', 'email'],
      risk: 'r4',
    });
    const text = knownFacts(incident).join(' ');
    assert.match(text, /Datos de salud/);
    assert.match(text, new RegExp(RISK_LABEL.r4.toLowerCase()));
  });

  it('prints the reported figure only when there is one', () => {
    const withFigure = make({ id: 'a', date: '2026-01-01', peopleAffected: 23500 });
    assert.match(knownFacts(withFigure).join(' '), /23\.500 personas/);

    const without = make({ id: 'b', date: '2026-01-01', peopleAffected: null });
    assert.doesNotMatch(knownFacts(without).join(' '), /personas alcanzadas|[0-9] personas/);
  });

  it('keeps acronyms upper case', () => {
    const incident = make({
      id: 'c',
      date: '2026-01-01',
      exposedSummary: 'Nombre, DNI y número de socio',
      dataCategories: ['national-id'],
      risk: 'r3',
    });
    const text = knownFacts(incident).join(' ');
    assert.match(text, /DNI/);
    assert.doesNotMatch(text, /\bdni\b/);
  });

  it('never leaves a fixture without facts', () => {
    for (const incident of INCIDENTS) {
      assert.ok(knownFacts(incident).length >= 4, incident.id);
    }
  });
});

describe('openQuestions', () => {
  it('says the figure is missing when no figure was reported', () => {
    const incident = make({ id: 'd', date: '2026-01-01', peopleAffected: null });
    assert.match(openQuestions(incident).join(' '), /cifra informada y no la estimamos/);
  });

  it('does not ask for a figure that the record already has', () => {
    const incident = make({ id: 'e', date: '2026-01-01', peopleAffected: 1000 });
    assert.doesNotMatch(openQuestions(incident).join(' '), /A cuánta gente alcanzó/);
  });

  it('never claims a denied incident happened', () => {
    const incident = make({ id: 'f', date: '2026-01-01', verification: 'denied' });
    const text = openQuestions(incident).join(' ');
    assert.match(text, /desmiente/);
    assert.match(text, /no afirmamos que haya ocurrido/);
  });

  it('is never empty, whatever the state', () => {
    for (const incident of INCIDENTS) {
      assert.ok(openQuestions(incident).length >= 2, incident.id);
    }
  });
});

describe('adviceSteps', () => {
  it('always opens with the right of access and closes with the complaint', () => {
    for (const incident of onlyExposures(INCIDENTS)) {
      const steps = adviceSteps(incident);
      assert.match(steps[0]?.title ?? '', /Pedí acceso/);
      assert.match(steps[steps.length - 1]?.title ?? '', /podés reclamar/);
    }
  });

  it('asks for a password change only when a password was exposed', () => {
    const withPassword = make({
      id: 'g',
      date: '2026-01-01',
      dataCategories: ['password'],
      risk: 'r3',
    });
    assert.ok(
      adviceSteps(withPassword).some((step) => /Cambiá esa contraseña/.test(step.title)),
    );

    const without = make({ id: 'h', date: '2026-01-01' });
    assert.ok(
      adviceSteps(without).some((step) => /No hace falta/.test(step.title)),
      'a record without passwords must say so instead of advising a change',
    );
  });

  it('adds the banking step for card or account data', () => {
    const incident = make({
      id: 'i',
      date: '2026-01-01',
      dataCategories: ['bank-account'],
      risk: 'r3',
    });
    assert.ok(adviceSteps(incident).some((step) => /avisá al banco/.test(step.title)));
  });

  it('never repeats a step title', () => {
    for (const incident of INCIDENTS) {
      const titles = adviceSteps(incident).map((step) => step.title);
      assert.equal(new Set(titles).size, titles.length, incident.id);
    }
  });
});

describe('an interruption, with nothing exposed', () => {
  const caida = make({
    id: 'n',
    date: '2026-12-27',
    kind: 'disruption',
    dataCategories: [],
    risk: 'r1',
    verification: 'org-confirmed',
    headline: 'La billetera suspendió el servicio tras un acceso no autorizado',
    exposedSummary: 'La empresa confirmó el acceso y dijo que no se vieron datos.',
  });

  it('carries a notice saying it is not a filtración', () => {
    const notice = disruptionNotice(caida);
    assert.ok(notice);
    assert.match(notice, /interrupción/);
    assert.match(notice, /no la contamos|No lo contamos/);
  });

  it('says nothing of the sort on an exposure', () => {
    assert.equal(disruptionNotice(make({ id: 'o', date: '2026-01-01' })), null);
  });

  it('never claims a category was exposed', () => {
    const facts = knownFacts(caida);
    assert.ok(facts.length >= 3, 'la ficha necesita hechos que mostrar');
    for (const fact of facts) {
      assert.doesNotMatch(fact, /Categorías de datos involucradas/);
    }
    assert.ok(
      facts.some((fact) => /No hay datos personales expuestos registrados/.test(fact)),
    );
  });

  it('explains that the lowest risk is not a judgement of the attack', () => {
    assert.ok(
      knownFacts(caida).some((fact) => /no es una evaluación de la gravedad/i.test(fact)),
    );
  });

  it('still has questions open and advice to give', () => {
    assert.ok(openQuestions(caida).length >= 2);
    assert.ok(adviceSteps(caida).length >= 2);
    assert.notEqual(standfirst(caida).trim(), '');
  });

  it('does not promise the reader that there is nothing to check', () => {
    // Que no haya exposición registrada no prueba que no haya pasado nada: el
    // caso de Ripio llegó con el acceso confirmado por la empresa y sin nadie
    // que verificara de forma independiente que los datos no se vieron. El
    // consejo puede decir que acá no hay pasos derivados de datos expuestos;
    // no puede decirle a nadie que no revise su cuenta.
    const advice = adviceSteps(caida)
      .map((step) => `${step.title} ${step.body}`)
      .join(' ');
    assert.doesNotMatch(advice, /no hace falta que (cambies|revises)/i);
    assert.doesNotMatch(advice, /nada que cambiar/i);
    assert.match(advice, /no es lo mismo que una investigación cerrada/i);
  });

  it('names the kind the same way everywhere', () => {
    assert.match(DISRUPTION_LABEL, /sin exposición de datos/i);
  });
});

describe('organizationLink', () => {
  it('counts the incidents of the same organization, this one included', () => {
    const incidents = [
      make({ id: 'j', date: '2026-01-01', organization: 'Repetida (ejemplo)' }),
      make({ id: 'k', date: '2025-01-01', organization: 'Repetida (ejemplo)' }),
      make({ id: 'l', date: '2024-01-01', organization: 'Otra (ejemplo)' }),
    ];
    const link = organizationLink(incidents[0]!, incidents);
    assert.equal(link.count, 2);
    assert.match(link.label, /los 2 casos/);
    assert.match(link.href, /^\/\?org=repetida\+%28ejemplo%29#listado$/);
  });

  it('switches wording for a single incident', () => {
    const incidents = [make({ id: 'm', date: '2026-01-01' })];
    assert.equal(organizationLink(incidents[0]!, incidents).count, 1);
    assert.match(organizationLink(incidents[0]!, incidents).label, /en el listado/);
  });
});

describe('standfirst', () => {
  it('states both axes without collapsing them', () => {
    const incident = make({
      id: 'n',
      date: '2026-01-01',
      sector: 'salud',
      risk: 'r4',
      verification: 'denied',
    });
    const text = standfirst(incident);
    assert.match(text, /Salud/);
    assert.match(text, /muy alto/);
    assert.match(text, /desmentido/);
  });
});

describe('readListingFilters', () => {
  it('reads the four filters the listing writes', () => {
    const filters = readListingFilters(
      '?org=banco&anio=2025&estado=confirmados&riesgo=r3',
    );
    assert.deepEqual(filters, {
      org: 'banco',
      year: '2025',
      state: 'confirmados',
      risk: 'r3',
    });
    assert.ok(hasFilters(filters));
  });

  it('drops values the listing could never produce', () => {
    const filters = readListingFilters('?anio=ayer&estado=inventado&riesgo=r9');
    assert.deepEqual(filters, { org: '', year: '', state: '', risk: '' });
    assert.equal(hasFilters(filters), false);
  });

  it('reads the verification state on its own', () => {
    const filters = readListingFilters('?estado=desmentidos');
    assert.equal(filters.state, 'desmentidos');
    assert.ok(hasFilters(filters));
  });

  it('caps a long organization query instead of carrying it on', () => {
    const filters = readListingFilters(`?org=${'a'.repeat(500)}`);
    assert.equal(filters.org.length, 80);
  });

  it('returns no filters for an empty query string', () => {
    assert.equal(hasFilters(readListingFilters('')), false);
  });
});

describe('backToListingHref', () => {
  it('drops document numbers from old detail links but keeps verification', () => {
    const filters = readListingFilters('?org=00.000.000&estado=confirmados');
    assert.equal(filters.org, '');
    assert.equal(backToListingHref(filters), '/?estado=confirmados#listado');
  });

  it('returns to the plain listing when nothing is filtered', () => {
    assert.equal(
      backToListingHref({ org: '', year: '', state: '', risk: '' }),
      '/#listado',
    );
  });

  it('reopens the filtered view', () => {
    assert.equal(
      backToListingHref({
        org: 'banco',
        year: '2025',
        state: 'sin-confirmar',
        risk: 'r3',
      }),
      '/?org=banco&anio=2025&estado=sin-confirmar&riesgo=r3#listado',
    );
  });

  it('round-trips what the listing wrote', () => {
    const original = {
      org: 'obra social',
      year: '2026',
      state: 'en-verificacion',
      risk: 'r4',
    };
    const href = backToListingHref(original);
    // The reader always gets `window.location.search`, which stops at the `#`.
    const search = href.slice(href.indexOf('?'), href.indexOf('#'));
    assert.deepEqual(readListingFilters(search), original);
  });
});

describe('describeFilters', () => {
  it('spells the filters out in words', () => {
    assert.equal(
      describeFilters({ org: 'banco', year: '2025', state: '', risk: 'r3' }),
      'organización «banco», año 2025 y riesgo alto',
    );
  });

  it('names the verification state the reader chose', () => {
    assert.equal(
      describeFilters({
        org: '',
        year: '',
        state: 'confirmados',
        risk: '',
      }),
      'estado confirmados o verificados',
    );
  });
});

describe('joinWithAnd', () => {
  it('joins none, one, two and many', () => {
    assert.equal(joinWithAnd([]), '');
    assert.equal(joinWithAnd(['DNI']), 'DNI');
    assert.equal(joinWithAnd(['DNI', 'correo']), 'DNI y correo');
    assert.equal(joinWithAnd(['DNI', 'correo', 'teléfono']), 'DNI, correo y teléfono');
  });
});

describe('categoryLabels', () => {
  it('labels every category of every fixture', () => {
    for (const incident of INCIDENTS) {
      const labels = categoryLabels(incident);
      assert.equal(labels.length, incident.dataCategories.length, incident.id);
      assert.ok(labels.every((label) => label.length > 0));
    }
  });
});

describe('unconfirmedNotice', () => {
  // Editorial rule of 2026-12-25: a case the organization did not confirm is
  // published, and the page has to say so where nobody can miss it. These tests
  // guard both halves of that: it appears when it must, and — just as
  // important — it does not appear on a confirmed case, because a notice on
  // every page would mean nothing on any of them.
  const SOURCE = {
    outlet: 'Medio (ejemplo)',
    title: 'Nota',
    url: 'https://ejemplo.ar/nota',
    publishedOn: '2026-01-02',
  };

  it('says nothing for a case somebody confirmed', () => {
    for (const verification of ['verified', 'org-confirmed'] as const) {
      assert.equal(
        unconfirmedNotice(make({ id: 'a', date: '2026-01-01', verification })),
        null,
        verification,
      );
    }
  });

  it('says the organization did not confirm it, for the three open states', () => {
    for (const verification of ['reported', 'unconfirmed'] as const) {
      const notice = unconfirmedNotice(
        make({ id: 'a', date: '2026-01-01', verification, sources: [SOURCE] }),
      );
      assert.equal(notice?.statement, 'La organización no confirmó este caso.');
    }
    const inReview = unconfirmedNotice(
      make({
        id: 'a',
        date: '2026-01-01',
        verification: 'in-review',
        sources: [SOURCE],
      }),
    );
    // While the enquiry is open the sentence carries «todavía».
    assert.equal(
      inReview?.statement,
      'La organización todavía no confirmó este caso.',
    );
  });

  it('says it was denied, and never that it happened', () => {
    const notice = unconfirmedNotice(
      make({
        id: 'a',
        date: '2026-01-01',
        verification: 'denied',
        sources: [SOURCE],
      }),
    );
    assert.equal(notice?.statement, 'La organización desmintió este caso.');
    assert.match(notice?.detail ?? '', /no afirmamos/);
  });

  it('does not claim public sources when the record carries none', () => {
    const notice = unconfirmedNotice(
      make({ id: 'a', date: '2026-01-01', verification: 'reported' }),
    );
    assert.match(notice?.detail ?? '', /todavía no tiene una fuente pública/);
  });

  it('carries the notice on the published records nobody confirmed, and on no other', () => {
    // The batches published under the rule of 2026-12-25. Listing the ids
    // instead of deriving them from the verification is the point: the notice
    // is what the reader sees, so a record joining or leaving this list has to
    // be a deliberate edit by whoever publishes it. The second value says which
    // of the two notices the page must print: `denied` is the record the
    // organization answered and denied, the rest nobody confirmed.
    const withNotice = new Map([
      ['prisma-medios-de-pago-2026-12-30', 'unconfirmed'],
      ['hospital-espanol-de-mendoza-2026-12-21', 'denied'],
      ['banco-san-juan-2026-12-04', 'unconfirmed'],
      ['telmex-argentina-2026-12-04', 'unconfirmed'],
      ['banco-de-la-nacion-argentina-sucursal-catamarca-2026-12-02', 'unconfirmed'],
      ['gobierno-del-chaco-ecom-chaco-2026-11-11', 'unconfirmed'],
      ['universidad-nacional-de-cordoba-y-universidad-tecnologica-nacional-2026-10-15', 'unconfirmed'],
      ['arca-anses-y-otros-organismos-2026-05-06', 'unconfirmed'],
      ['fuerza-aerea-argentina-2026-02-09', 'denied'],
      ['work-management-2025-12-18', 'denied'],
      ['ministerio-de-educacion-de-la-nacion-2025-07-21', 'unconfirmed'],
      ['colegio-de-medicos-de-santiago-del-estero-2025-07-14', 'unconfirmed'],
      ['ejercito-argentino-2025-05-08', 'unconfirmed'],
      ['informe-medico-2025-04-04', 'unconfirmed'],
      ['hospital-el-cruce-2025-01-17', 'unconfirmed'],
      ['ocasa-2024-07-26', 'denied'],
      ['municipalidad-de-santa-rosa-2024-06-20', 'unconfirmed'],
      ['telecentro-2024-03-06', 'unconfirmed'],
    ]);

    for (const incident of INCIDENTS) {
      const notice = unconfirmedNotice(incident);
      const kind = withNotice.get(incident.id);
      assert.equal(notice !== null, kind !== undefined, incident.id);
      if (notice === null) continue;
      if (kind === 'denied') {
        assert.equal(notice.statement, 'La organización desmintió este caso.', incident.id);
        assert.match(notice.detail, /con el desmentido a la vista/);
      } else {
        // Every one of them rests on cited notes, so none may fall back to the
        // "no public source yet" wording.
        assert.match(notice.detail, /La ficha se basa en fuentes públicas/);
        assert.match(notice.statement, /La organización (todavía )?no confirmó este caso\./);
      }
    }
  });

  it('covers every verification state the fixtures use', () => {
    for (const incident of SYNTHETIC_INCIDENTS) {
      const notice = unconfirmedNotice(incident);
      const confirmed = CONFIRMED_VERIFICATIONS.includes(incident.verification);
      assert.equal(notice === null, confirmed, incident.id);
      if (notice !== null) {
        assert.notEqual(notice.statement.trim(), '');
        assert.notEqual(notice.detail.trim(), '');
      }
    }
  });
});

describe('the whole interface, over the synthetic fixtures', () => {
  // The published register is small and covers two risk levels and one
  // verification state. The fixtures cover every level and every state, so the
  // derived copy of the detail page is exercised here and not on real cases.
  it('derives text for every risk level and verification state', () => {
    const levels = new Set(SYNTHETIC_INCIDENTS.map((incident) => incident.risk));
    const states = new Set(
      SYNTHETIC_INCIDENTS.map((incident) => incident.verification),
    );
    assert.equal(levels.size, 4);
    assert.ok(states.size >= 5);

    for (const incident of SYNTHETIC_INCIDENTS) {
      if (incident.kind === 'disruption') {
        // Nothing was exposed, so there are no categories to derive from: the
        // fixture carries the lowest level and the copy is exercised all the same.
        assert.deepEqual(incident.dataCategories, [], incident.id);
        assert.equal(incident.risk, 'r1', incident.id);
      } else {
        assert.equal(incident.risk, deriveRisk(incident.dataCategories), incident.id);
      }
      assert.ok(knownFacts(incident).length >= 3, incident.id);
      assert.ok(openQuestions(incident).length >= 2, incident.id);
      assert.ok(adviceSteps(incident).length >= 2, incident.id);
      assert.notEqual(standfirst(incident).trim(), '');
    }
  });

  it('never says a figure the fixture does not carry', () => {
    for (const incident of SYNTHETIC_INCIDENTS) {
      if (incident.peopleAffected !== null) continue;
      for (const fact of knownFacts(incident)) {
        assert.doesNotMatch(fact, /personas/);
      }
    }
  });
});
