/**
 * The published dataset and the checkpoint that lets it through.
 *
 * Two things are tested here. First, what the site actually publishes: the
 * approved cases, with their approved risk and verification, their real dates
 * and real public sources, and no invented figure. Second, that the loader
 * refuses a snapshot that does not line up — the build has to break rather than
 * publish a record whose risk level nobody reviewed.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { DATA_SOURCE_SHORT, INCIDENTS, REGISTER_GENERATED_AT } from '../src/data/incidents.ts';
import { formatLongDate } from '../src/lib/format.ts';
import {
  buildRegister,
  HEADLINE_MAX,
  SCHEMA_VERSION,
  type Snapshot,
} from '../src/lib/register.ts';
import {
  CONFIRMED_VERIFICATIONS,
  deriveRisk,
  VERIFICATION_LABEL,
  VERIFICATION_ORDER,
  VERIFICATION_SHORT_LABEL,
} from '../src/lib/taxonomy.ts';

const snapshot = JSON.parse(
  readFileSync('src/data/public-register.json', 'utf8'),
) as Snapshot;

/**
 * The cases the owner approved for publication, and nothing else, newest case
 * first — the order the site lists them in.
 */
const APPROVED = [
  {
    id: 'prisma-medios-de-pago-2026-12-30',
    date: '2026-12-30',
    risk: 'r4',
    organization: 'Prisma Medios de Pago',
    outlet: 'iProUP',
  },
  {
    id: 'hospital-espanol-de-mendoza-2026-12-21',
    date: '2026-12-21',
    risk: 'r4',
    organization: 'Hospital Español de Mendoza',
    outlet: '617 News',
  },
  {
    id: 'despegar-2026-12-16',
    date: '2026-12-16',
    risk: 'r2',
    organization: 'Despegar',
    outlet: 'Info Viajera',
  },
  {
    id: 'ministerio-de-defensa-y-ejercito-argentino-2026-12-16',
    date: '2026-12-16',
    risk: 'r2',
    organization: 'Ministerio de Defensa y Ejército Argentino',
    outlet: 'Clarín Tecnología',
  },
  {
    id: 'banco-san-juan-2026-12-04',
    date: '2026-12-04',
    risk: 'r3',
    organization: 'Banco San Juan',
    outlet: 'Skylance Security',
  },
  {
    id: 'telmex-argentina-2026-12-04',
    date: '2026-12-04',
    risk: 'r2',
    organization: 'Telmex Argentina',
    outlet: 'DUPIN Noticias',
  },
  {
    id: 'banco-de-la-nacion-argentina-sucursal-catamarca-2026-12-02',
    date: '2026-12-02',
    risk: 'r3',
    organization: 'Banco de la Nación Argentina – sucursal Catamarca',
    outlet: 'El Esquiú',
  },
  {
    id: 'balanz-2026-11-22',
    date: '2026-11-22',
    risk: 'r3',
    organization: 'Balanz',
    outlet: 'Impacto Castex',
  },
  {
    id: 'gobierno-del-chaco-ecom-chaco-2026-11-11',
    date: '2026-11-11',
    risk: 'r4',
    organization: 'Gobierno del Chaco / ECOM Chaco',
    outlet: 'Diario Chaco',
  },
  {
    id: 'personal-telecom-argentina-2026-10-20',
    date: '2026-10-20',
    risk: 'r3',
    organization: 'Personal (Telecom Argentina)',
    outlet: 'UNDERCODE NEWS',
  },
  {
    id: 'universidad-nacional-de-cordoba-y-universidad-tecnologica-nacional-2026-10-15',
    date: '2026-10-15',
    risk: 'r4',
    organization: 'Universidad Nacional de Córdoba y Universidad Tecnológica Nacional',
    outlet: 'Ministerio Público Fiscal de Córdoba',
  },
  {
    id: 'mi-argentina-2026-09-29',
    date: '2026-09-29',
    risk: 'r3',
    organization: 'Mi Argentina',
    outlet: 'Corta',
  },
  {
    id: 'arca-agencia-de-recaudacion-y-control-aduanero-2026-09-19',
    date: '2026-09-19',
    risk: 'r3',
    organization: 'ARCA (Agencia de Recaudación y Control Aduanero)',
    outlet: 'iProfesional',
  },
  {
    id: 'anses-2026-09-14',
    date: '2026-09-14',
    risk: 'r3',
    organization: 'ANSES',
    outlet: 'Chequeado',
  },
  {
    id: 'gobierno-de-rio-negro-2026-06-24',
    date: '2026-06-24',
    risk: 'r2',
    organization: 'Gobierno de Río Negro',
    outlet: 'Gobierno de Río Negro',
  },
  {
    id: 'bases-del-estado-nacional-renaper-sisa-pami-2026-05-27',
    date: '2026-05-27',
    risk: 'r4',
    organization: 'Bases del Estado nacional (RENAPER, SISA, PAMI)',
    outlet: 'Argentina.gob.ar',
  },
  {
    id: 'pami-inssjp-2026-05-21',
    date: '2026-05-21',
    risk: 'r4',
    organization: 'PAMI (INSSJP)',
    outlet: 'Chequeado',
  },
  {
    id: 'arca-anses-y-otros-organismos-2026-05-06',
    date: '2026-05-06',
    risk: 'r3',
    organization: 'ARCA, ANSES y otros organismos',
    outlet: 'El Estratégico',
  },
  {
    id: 'osep-mendoza-2026-04-05',
    date: '2026-04-05',
    risk: 'r3',
    organization: 'OSEP Mendoza',
    outlet: 'Diario UNO',
  },
  {
    id: 'suprema-corte-de-justicia-de-buenos-aires-2026-04-02',
    date: '2026-04-02',
    risk: 'r2',
    organization: 'Suprema Corte de Justicia de Buenos Aires',
    outlet: 'Suprema Corte de Justicia de Buenos Aires',
  },
  {
    id: 'ioma-2026-03-30',
    date: '2026-03-30',
    risk: 'r3',
    organization: 'IOMA',
    outlet: 'IOMA',
  },
  {
    id: 'fuerza-aerea-argentina-2026-02-09',
    date: '2026-02-09',
    risk: 'r2',
    organization: 'Fuerza Aérea Argentina',
    outlet: 'Zona Militar',
  },
  {
    id: 'work-management-2025-12-18',
    date: '2025-12-18',
    risk: 'r3',
    organization: 'Work Management',
    outlet: 'La Nación',
  },
  {
    id: 'ministerio-de-educacion-de-la-nacion-2025-07-21',
    date: '2025-07-21',
    risk: 'r3',
    organization: 'Ministerio de Educación de la Nación',
    outlet: 'Perfil',
  },
  {
    id: 'policia-de-cordoba-2025-07-17',
    date: '2025-07-17',
    risk: 'r2',
    organization: 'Policía de Córdoba',
    outlet: 'Infobae',
  },
  {
    id: 'colegio-de-medicos-de-santiago-del-estero-2025-07-14',
    date: '2025-07-14',
    risk: 'r3',
    organization: 'Colegio de Médicos de Santiago del Estero',
    outlet: 'Mefiltraron',
  },
  {
    id: 'mi-argentina-gobierno-nacional-2025-06-27',
    date: '2025-06-27',
    risk: 'r3',
    organization: 'Mi Argentina (Gobierno nacional)',
    outlet: 'La Voz',
  },
  {
    id: 'ejercito-argentino-2025-05-08',
    date: '2025-05-08',
    risk: 'r3',
    organization: 'Ejército Argentino',
    outlet: 'Infobae',
  },
  {
    id: 'informe-medico-2025-04-04',
    date: '2025-04-04',
    risk: 'r4',
    organization: 'Informe Médico',
    outlet: 'Clarín',
  },
  {
    id: 'hospital-el-cruce-2025-01-17',
    date: '2025-01-17',
    risk: 'r4',
    organization: 'Hospital El Cruce',
    outlet: 'Databreaches',
  },
  {
    id: 'ocasa-2024-07-26',
    date: '2024-07-26',
    risk: 'r3',
    organization: 'Ocasa',
    outlet: 'iProUP',
  },
  {
    id: 'municipalidad-de-santa-rosa-2024-06-20',
    date: '2024-06-20',
    risk: 'r3',
    organization: 'Municipalidad de Santa Rosa',
    outlet: 'La Arena',
  },
  {
    id: 'ansv-dnrpa-2024-04-16',
    date: '2024-04-16',
    risk: 'r3',
    organization: 'ANSV (DNRPA)',
    outlet: 'Ministerio Público Fiscal (UFECI)',
  },
  {
    id: 'telecentro-2024-03-06',
    date: '2024-03-06',
    risk: 'r2',
    organization: 'Telecentro',
    outlet: 'Dark News',
  },
  {
    id: 'poder-judicial-del-chubut-2024-02-04',
    date: '2024-02-04',
    risk: 'r2',
    organization: 'Poder Judicial del Chubut',
    outlet: 'El Chubut',
  },
  {
    id: 'poder-judicial-de-cordoba-2024-01-23',
    date: '2024-01-23',
    risk: 'r2',
    organization: 'Poder Judicial de Córdoba',
    outlet: 'Justicia Córdoba',
  },
  {
    id: 'ministerio-de-las-mujeres-generos-y-diversidad-2023-08-12',
    date: '2023-08-12',
    risk: 'r2',
    organization: 'Ministerio de las Mujeres, Géneros y Diversidad',
    outlet: 'La Nación',
  },
  {
    id: 'cnv-comision-nacional-de-valores-2023-06-07',
    date: '2023-06-07',
    risk: 'r3',
    organization: 'CNV (Comisión Nacional de Valores)',
    outlet: 'CNV',
  },
  {
    id: 'hospital-castro-rendon-2023-06-07',
    date: '2023-06-07',
    risk: 'r4',
    organization: 'Hospital Castro Rendón',
    outlet: 'Diario Río Negro',
  },
  {
    id: 'poder-judicial-de-san-juan-2023-01-03',
    date: '2023-01-03',
    risk: 'r2',
    organization: 'Poder Judicial de San Juan',
    outlet: 'Poder Judicial de San Juan',
  },
  {
    id: 'aerolineas-argentinas-2022-10-20',
    date: '2022-10-20',
    risk: 'r3',
    organization: 'Aerolíneas Argentinas',
    outlet: 'Clarín',
  },
  {
    id: 'poder-judicial-de-santa-cruz-2022-09-23',
    date: '2022-09-23',
    risk: 'r3',
    organization: 'Poder Judicial de Santa Cruz',
    outlet: 'El Nuevo Día',
  },
  {
    id: 'suprema-corte-de-justicia-de-buenos-aires-2022-07-21',
    date: '2022-07-21',
    risk: 'r3',
    organization: 'Suprema Corte de Justicia de Buenos Aires',
    outlet: 'Clarín',
  },
  {
    id: 'hospital-garrahan-2022-07-14',
    date: '2022-07-14',
    risk: 'r4',
    organization: 'Hospital Garrahan',
    outlet: 'iProUP',
  },
  {
    id: 'osde-2022-06-27',
    date: '2022-06-27',
    risk: 'r4',
    organization: 'OSDE',
    outlet: 'Ministerio Público Fiscal',
  },
  {
    id: 'renaper-2021-10-12',
    date: '2021-10-12',
    risk: 'r3',
    organization: 'RENAPER',
    outlet: 'RENAPER',
  },
  {
    id: 'ministerio-de-salud-de-san-juan-2020-07-28',
    date: '2020-07-28',
    risk: 'r3',
    organization: 'Ministerio de Salud de San Juan',
    outlet: 'Argentina.gob.ar (AAIP)',
  },
  {
    id: 'policia-federal-argentina-2019-08-12',
    date: '2019-08-12',
    risk: 'r2',
    organization: 'Policía Federal Argentina',
    outlet: 'Infobae',
  },
  {
    id: 'organizacion-veraz-equifax-2017-09-13',
    date: '2017-09-13',
    risk: 'r3',
    organization: 'Organización Veraz (Equifax)',
    outlet: 'La Voz',
  },
] as const;

function record(id: string) {
  const found = INCIDENTS.find((incident) => incident.id === id);
  assert.ok(found, `falta la ficha ${id}`);
  return found;
}

function minimal(overrides: Partial<Snapshot['incidents'][number]> = {}) {
  return {
    schemaVersion: SCHEMA_VERSION,
    generatedAt: '2026-12-23T00:00:00+00:00',
    incidents: [
      {
        id: 'caso-2026-01-01',
        kind: 'exposure',
        date: '2026-01-01',
        organization: 'Caso',
        sector: 'salud',
        headline: 'Un titular breve',
        exposedSummary: 'Algo quedó expuesto',
        dataCategories: ['national-id'],
        risk: 'r3',
        verification: 'org-confirmed',
        peopleAffected: null,
        sources: [
          {
            outlet: 'Medio',
            title: 'Nota',
            url: 'https://medio.example/nota',
            publishedOn: '2026-01-02',
          },
        ],
        ...overrides,
      },
    ],
  } satisfies Snapshot;
}

describe('the published dataset', () => {
  it('holds exactly the approved cases, newest first', () => {
    assert.deepEqual(
      INCIDENTS.map((incident) => incident.id),
      APPROVED.map((approved) => approved.id),
    );
  });

  it('keeps the date, the organization and the risk level the review approved', () => {
    for (const approved of APPROVED) {
      const incident = record(approved.id);
      assert.equal(incident.date, approved.date);
      assert.equal(incident.organization, approved.organization);
      assert.equal(incident.risk, approved.risk);
    }
  });

  it('publishes only cases the panel may publish, and names the ones no organization confirmed', () => {
    // Since the editorial change of 2026-12-25 a case the organization never
    // confirmed is publishable, so the verification state is no longer the same
    // on every record. Each exception is listed here on purpose: publishing a
    // case nobody confirmed has to be a deliberate edit, never a silent one,
    // and whoever adds a record has to say in this list which kind it is.
    //
    // `verified` means we established the facts without the organization —
    // both entries are AAIP resolutions, where the regulator sanctioned the
    // organization instead of the organization admitting anything. `reported`
    // `reported`, `in-review` and `denied` are the cases of the new rule, and
    // each one of them carries the prominent notice on its page (see
    // `unconfirmedNotice`). `denied` is the strongest of the three: the
    // organization answered and said the case did not happen, and the record
    // stays published with that denial in sight.
    const exceptions: Record<string, string> = {
      'ministerio-de-salud-de-san-juan-2020-07-28': 'verified',
      'policia-federal-argentina-2019-08-12': 'verified',
      'prisma-medios-de-pago-2026-12-30': 'reported',
      'hospital-espanol-de-mendoza-2026-12-21': 'denied',
      'ministerio-de-defensa-y-ejercito-argentino-2026-12-16': 'reported',
      'balanz-2026-11-22': 'unconfirmed',
      'mi-argentina-2026-09-29': 'denied',
      'arca-agencia-de-recaudacion-y-control-aduanero-2026-09-19': 'reported',
      'anses-2026-09-14': 'denied',
      'banco-san-juan-2026-12-04': 'reported',
      'telmex-argentina-2026-12-04': 'reported',
      'universidad-nacional-de-cordoba-y-universidad-tecnologica-nacional-2026-10-15': 'reported',
      'gobierno-del-chaco-ecom-chaco-2026-11-11': 'in-review',
      'personal-telecom-argentina-2026-10-20': 'unconfirmed',
      'banco-de-la-nacion-argentina-sucursal-catamarca-2026-12-02': 'in-review',
      'arca-anses-y-otros-organismos-2026-05-06': 'reported',
      'fuerza-aerea-argentina-2026-02-09': 'denied',
      'work-management-2025-12-18': 'denied',
      'ministerio-de-educacion-de-la-nacion-2025-07-21': 'reported',
      'colegio-de-medicos-de-santiago-del-estero-2025-07-14': 'reported',
      'ejercito-argentino-2025-05-08': 'unconfirmed',
      'informe-medico-2025-04-04': 'reported',
      'hospital-el-cruce-2025-01-17': 'reported',
      'ocasa-2024-07-26': 'denied',
      'municipalidad-de-santa-rosa-2024-06-20': 'in-review',
      'telecentro-2024-03-06': 'unconfirmed',
    };

    for (const incident of INCIDENTS) {
      assert.equal(incident.verification, exceptions[incident.id] ?? 'org-confirmed', incident.id);
    }
  });

  it('never states a number of people affected', () => {
    // The panel has no column for it and no figure was confirmed, so the site
    // says "sin dato" instead of a plausible number.
    for (const incident of INCIDENTS) {
      assert.equal(incident.peopleAffected, null, incident.id);
    }
  });

  it('links a real public source, with outlet and date, for every case', () => {
    for (const approved of APPROVED) {
      const incident = record(approved.id);
      assert.ok(incident.sources.length >= 1, `sin fuentes: ${incident.id}`);
      assert.equal(incident.sources[0]?.outlet, approved.outlet);
      for (const source of incident.sources) {
        assert.match(source.url, /^https:\/\//);
        assert.match(source.publishedOn, /^\d{4}-\d{2}-\d{2}$/);
        assert.notEqual(source.title.trim(), '');
      }
    }
  });

  it('does not date a source before the case it covers', () => {
    // The collector files the date it could read, and when the page does not
    // state one in a form it understands it falls back to the date of the case.
    // That wrong date is printed beside the source link and, because the
    // register lists a case's sources oldest first, it silently promotes a late
    // follow-up to the primary source — the very `outlet` this file checks
    // above. A note published before the case happened is the shape that
    // mistake takes, so it has to be declared here, case by case, or fail.
    const beforeTheCase = new Map([
      // The claim circulated a month before the date the case records: the
      // actor announced the batch in September and published it in October.
      ['personal-telecom-argentina-2026-10-20', 1],
      // A note asking whether there had been a leak at all, published the day
      // before the sellers went public.
      ['hospital-garrahan-2022-07-14', 1],
    ]);
    for (const incident of INCIDENTS) {
      const earlier = incident.sources.filter((source) => source.publishedOn < incident.date);
      assert.equal(earlier.length, beforeTheCase.get(incident.id) ?? 0, incident.id);
    }
    // And no stale exemption: every id listed above still needs one.
    for (const id of beforeTheCase.keys()) {
      assert.ok(
        record(id).sources.some((source) => source.publishedOn < record(id).date),
        `sobra la excepción: ${id}`,
      );
    }
  });

  it('agrees with the date the outlet put in its own URL', () => {
    // Most Argentine outlets date the piece in the path. When that date and
    // `publishedOn` disagree by more than a day, the date on the record was not
    // read from the page. A day of slack is for the time zone: Infobae stamps
    // its paths in UTC, so a note filed here at nine at night lands in the next
    // day's folder.
    const inThePath = /\/(20\d\d)[/-](\d\d)[/-](\d\d)(?:[/-]|$)/;
    const dayOf = (value: string) => Date.parse(`${value}T00:00:00Z`) / 86_400_000;
    for (const incident of INCIDENTS) {
      for (const source of incident.sources) {
        const match = inThePath.exec(source.url);
        if (!match) continue;
        const fromUrl = `${match[1]}-${match[2]}-${match[3]}`;
        assert.ok(
          Math.abs(dayOf(fromUrl) - dayOf(source.publishedOn)) <= 1,
          `${incident.id}: ${source.outlet} dice ${fromUrl} y el registro ${source.publishedOn}`,
        );
      }
    }
  });

  it('keeps the case date apart from the date of the note', () => {
    // OSDE acknowledged the case in June 2022; the UFECI filing we cite is from
    // August. Both dates are published, and neither overwrites the other.
    const osde = record('osde-2022-06-27');
    assert.equal(osde.date, '2022-06-27');
    assert.equal(osde.sources[0]?.publishedOn, '2022-08-12');
  });

  it('does not attribute health data to IOMA', () => {
    // The obra social stated that sensitive personal data was not breached, so
    // the affiliation rolls are recorded without a health category.
    const ioma = record('ioma-2026-03-30');
    assert.ok(!ioma.dataCategories.includes('health'));
    assert.equal(ioma.risk, 'r3');
  });

  it('derives every risk level from the categories on the record', () => {
    for (const incident of INCIDENTS) {
      assert.equal(incident.risk, deriveRisk(incident.dataCategories), incident.id);
    }
  });

  it('carries no synthetic record and no example wording', () => {
    for (const incident of INCIDENTS) {
      assert.notEqual(incident.synthetic, true, incident.id);
      const text = `${incident.organization} ${incident.exposedSummary}`;
      assert.doesNotMatch(text, /ejemplo|sintétic/i, incident.id);
    }
    assert.doesNotMatch(DATA_SOURCE_SHORT, /ejemplo/i);
  });

  it('gives every published record at least one data category', () => {
    // There is nothing to compare against any more: the categories come with
    // the record, and the panel refuses an approval without them. What is
    // worth checking here is that none arrived empty.
    for (const incident of INCIDENTS) {
      assert.ok(incident.dataCategories.length > 0, incident.id);
    }
  });

  it('publishes the sources exactly as the panel linked them', () => {
    // These are the notes the review verified, by URL. A different link is a
    // different source and has to go through the panel, not through this repo.
    const mi = record('mi-argentina-gobierno-nacional-2025-06-27');
    assert.equal(
      mi.sources[0]?.url,
      'https://www.lavoz.com.ar/sucesos/hackearon-las-cuentas-de-casi-13000-usuarios-de-la-plataforma-mi-argentina_0_iN4KpRDvpJ.html',
    );
    assert.equal(
      record('osep-mendoza-2026-04-05').sources[0]?.title,
      'Un ciberataque masivo permitió el robo de 56 millones de datos y perjudicó a la DGE y a OSEP',
    );
    assert.equal(
      record('pami-inssjp-2026-05-21').sources[0]?.url,
      'https://chequeado.com/investigaciones/pami-expone-datos-medicos-y-documentos-sensibles-de-sus-afiliados-en-su-sitio-web',
    );
  });

  it('carries the full approved summary of every case', () => {
    // The panel exports a paragraph, and the site keeps it whole: the detail
    // page prints it, and nothing truncates it to fit a heading.
    for (const incident of INCIDENTS) {
      assert.ok(
        incident.exposedSummary.length > 150,
        `el resumen de ${incident.id} quedó corto: ${incident.exposedSummary.length}`,
      );
      assert.match(incident.exposedSummary, /\.$/, incident.id);
    }
  });

  it('never names the editor who approved a case', () => {
    const text = JSON.stringify(INCIDENTS);
    assert.ok(!text.includes('reviewedBy'));
    assert.ok(!text.includes('pablo'));
  });

  it('exposes when the snapshot was exported', () => {
    assert.match(REGISTER_GENERATED_AT, /^\d{4}-\d{2}-\d{2}T/);
    assert.equal(snapshot.schemaVersion, SCHEMA_VERSION);
  });

  it('can print the export stamp as the review date of the header', () => {
    // The header shows this instant, not the date of the newest case, so the
    // date helpers have to swallow a full ISO stamp and keep its UTC day.
    assert.equal(
      formatLongDate(REGISTER_GENERATED_AT),
      formatLongDate(REGISTER_GENERATED_AT.slice(0, 10)),
    );
    assert.doesNotMatch(formatLongDate(REGISTER_GENERATED_AT), /Invalid/);
  });

  it('was reviewed no earlier than the newest case it publishes', () => {
    const newest = INCIDENTS.map((incident) => incident.date).sort().at(-1)!;
    assert.ok(
      REGISTER_GENERATED_AT.slice(0, 10) >= newest,
      `el registro dice que se revisó el ${REGISTER_GENERATED_AT} pero publica un caso del ${newest}`,
    );
  });
});

describe('the editorial headlines', () => {
  it('gives every published record a short headline', () => {
    for (const incident of INCIDENTS) {
      assert.notEqual(incident.headline.trim(), '', incident.id);
      assert.ok(
        incident.headline.length <= HEADLINE_MAX,
        `titular largo en ${incident.id}: ${incident.headline.length}`,
      );
    }
  });

  it('keeps the headline apart from the exported summary', () => {
    // If a headline were ever just the paragraph, the heading would be a
    // paragraph again, which is the thing this layer exists to avoid.
    for (const incident of INCIDENTS) {
      assert.notEqual(incident.headline, incident.exposedSummary, incident.id);
      assert.ok(incident.exposedSummary.length > incident.headline.length, incident.id);
    }
  });

  it('states no figure in a headline', () => {
    // `peopleAffected` is null for every record; a count in the heading would
    // be the only number on the page with nothing behind it.
    for (const incident of INCIDENTS) {
      assert.doesNotMatch(incident.headline, /\d/, incident.id);
    }
  });

  it('reads the headline off the record, not out of this repo', () => {
    // The headline is part of the approved assessment since schema 2. Nothing
    // in this repository may supply, complete or correct one: every published
    // headline has to be, character for character, the one the panel exported
    // (trimmed, which is the only liberty the loader takes).
    const exported = new Map(
      (snapshot as Snapshot).incidents.map((record) => [record.id, record.headline]),
    );
    for (const incident of INCIDENTS) {
      const fromPanel = exported.get(incident.id);
      assert.equal(typeof fromPanel, 'string', `${incident.id} no está en el snapshot`);
      assert.equal(incident.headline, (fromPanel as string).trim(), incident.id);
    }
  });
});

describe('the snapshot file', () => {
  it('counts what it carries', () => {
    assert.equal(
      (snapshot as Snapshot & { incidentCount: number }).incidentCount,
      snapshot.incidents.length,
    );
  });

  it('carries no internal field of the panel', () => {
    const text = readFileSync('src/data/public-register.json', 'utf8');
    // `in-review` is deliberately not on this list any more: since 2026-12-25
    // it is also a published verification state, so finding it in the file
    // proves nothing. The internal *incident* state is what may not travel, and
    // `"state"` and `"draft"` are what would give it away. `password` left the
    // list for the same reason on 2026-12-31: since schema 2 it is one of the
    // data categories, the *name* of a kind of data that was exposed. A stored
    // password would be a value, and the panel has no column that could hold
    // one — the marker below is what a field would look like.
    for (const marker of [
      '"password":',
      'passwordHash',
      'created_by',
      '"state"',
      '"draft"',
      'reviewedBy',
      'reviewedAt',
    ]) {
      assert.ok(!text.includes(marker), `el snapshot menciona ${marker}`);
    }
  });
});

describe('the loader', () => {
  it('accepts a snapshot whose risk matches its categories', () => {
    const built = buildRegister(minimal());
    assert.equal(built.length, 1);
    assert.deepEqual(built[0]?.dataCategories, ['national-id']);
  });

  it('refuses a schema version it does not know', () => {
    const future = { ...minimal(), schemaVersion: SCHEMA_VERSION + 1 };
    assert.throws(() => buildRegister(future), /esquema/);
  });

  it('refuses a record with no categories assessed', () => {
    assert.throws(
      () => buildRegister(minimal({ dataCategories: [] })),
      /lista de categorías vacía/,
    );
  });

  it('refuses a record with the categories field missing', () => {
    const snapshotWithout = minimal();
    delete (snapshotWithout.incidents[0] as { dataCategories?: unknown }).dataCategories;
    assert.throws(() => buildRegister(snapshotWithout), /sin categorías de datos/);
  });

  it('refuses categories that are not a list', () => {
    // A malformed export could carry null, a number or an object here. Without
    // a shape check the loader throws a bare TypeError on `.length` and the
    // build says nothing about which record broke it.
    for (const broken of [null, 7, 'national-id', {}]) {
      assert.throws(
        () => buildRegister(minimal({ dataCategories: broken as never })),
        /sin categorías de datos|no es una lista/,
        JSON.stringify(broken),
      );
    }
  });

  it('refuses a category nobody defined', () => {
    // An unknown category derives no level at all, so it would silently take
    // the record past the risk check.
    assert.throws(
      () => buildRegister(minimal({ dataCategories: ['biometria'] })),
      /categoría desconocida/,
    );
  });

  it('refuses a repeated category', () => {
    // The panel's table cannot refuse duplicates, so this is where they stop:
    // every aggregate on the site would otherwise count one twice.
    assert.throws(
      () => buildRegister(minimal({ dataCategories: ['national-id', 'national-id'] })),
      /repite la categoría/,
    );
  });

  it('refuses categories that disagree with the approved risk', () => {
    // 'health' would make it r4; the review said r3.
    assert.throws(
      () => buildRegister(minimal({ dataCategories: ['health'] })),
      /revisado como r3/,
    );
  });

  it('refuses a duplicated id', () => {
    const twice = minimal();
    const doubled: Snapshot = {
      ...twice,
      incidents: [...twice.incidents, ...twice.incidents],
    };
    assert.throws(() => buildRegister(doubled), /repetido/);
  });

  it('refuses a record the panel left without a headline', () => {
    assert.throws(() => buildRegister(minimal({ headline: null })), /sin titular/);
  });

  it('refuses an empty headline', () => {
    assert.throws(() => buildRegister(minimal({ headline: '   ' })), /titular vacío/);
  });

  it('refuses a headline that would not fit a heading', () => {
    const long = 'a'.repeat(HEADLINE_MAX + 1);
    assert.throws(() => buildRegister(minimal({ headline: long })), /máximo es 90/);
  });

  it('refuses a malformed date', () => {
    assert.throws(
      () => buildRegister(minimal({ date: '21/05/2026' })),
      /fecha inválida/,
    );
  });

  it('refuses a source that is not a public link', () => {
    const insecure = minimal({
      sources: [
        {
          outlet: 'Medio',
          title: 'Nota',
          url: 'http://medio.example/nota',
          publishedOn: '2026-01-02',
        },
      ],
    });
    assert.throws(() => buildRegister(insecure), /enlace público/);
  });

  it('accepts an interruption with nothing exposed', () => {
    const built = buildRegister(
      minimal({ kind: 'disruption', dataCategories: [], risk: 'r1' }),
    );
    assert.equal(built.length, 1);
    assert.equal(built[0]?.kind, 'disruption');
    assert.deepEqual(built[0]?.dataCategories, []);
  });

  it('refuses a record that does not say which kind of case it is', () => {
    const without = minimal();
    delete (without.incidents[0] as { kind?: unknown }).kind;
    assert.throws(() => buildRegister(without), /sin decir si es exposición o interrupción/);
  });

  it('refuses a kind nobody defined', () => {
    assert.throws(
      () => buildRegister(minimal({ kind: 'incidente' as never })),
      /tipo de caso desconocido/,
    );
  });

  it('refuses a sector this site cannot name', () => {
    // The panel's form takes the sector as free text, so a case can be reviewed
    // as «telecomunicaciones» — which happened — and nothing here has a label
    // for it. Published, the record would show an empty sector while every
    // other one reads right, and the public MCP package would carry a record
    // with no `sectorLabel` at all.
    assert.throws(
      () => buildRegister(minimal({ sector: 'telecomunicaciones' })),
      /sector que este sitio no sabe nombrar/,
    );
  });

  it('refuses a verification state this site cannot name', () => {
    assert.throws(
      () => buildRegister(minimal({ verification: 'desmentido' as never })),
      /estado de verificación que este sitio no sabe nombrar/,
    );
  });

  it('refuses an interruption that carries exposed data', () => {
    // This is the contradiction that matters: the panel would be saying both
    // that nothing was exposed and which categories were. The build stops
    // instead of publishing a page that drops the categories silently.
    assert.throws(
      () =>
        buildRegister(
          minimal({ kind: 'disruption', dataCategories: ['national-id'], risk: 'r1' }),
        ),
      /trae categorías de datos expuestos/,
    );
  });

  it('refuses an interruption whose categories are not a list', () => {
    // The empty list is the one thing an interruption may carry, so the shape
    // has to be checked on this branch too: read as «no categories», a string
    // or an object there would reach the site as a record whose type the rest
    // of the code trusts.
    for (const broken of [null, 7, 'national-id', {}]) {
      assert.throws(
        () =>
          buildRegister(
            minimal({ kind: 'disruption', dataCategories: broken as never, risk: 'r1' }),
          ),
        /no trae una lista de categorías de datos/,
        JSON.stringify(broken),
      );
    }
  });

  it('refuses an interruption with a risk level above the floor', () => {
    // With no categories there is nothing to derive a level from, so a level
    // over the floor could only come from somebody typing it.
    assert.throws(
      () => buildRegister(minimal({ kind: 'disruption', dataCategories: [], risk: 'r3' })),
      /Sin datos expuestos el nivel no se puede derivar/,
    );
  });

  it('refuses an interruption that carries a figure of people', () => {
    // The figure is the reach of an exposure: no page of an interruption and
    // no record of the MCP bundle prints it, so one loaded here would be
    // dropped without a word. The build stops instead, to send the decision
    // back to the panel rather than keep a reviewed figure the site discards.
    assert.throws(
      () =>
        buildRegister(
          minimal({
            kind: 'disruption',
            dataCategories: [],
            risk: 'r1',
            peopleAffected: 40_000,
          }),
        ),
      /interrupción y trae una cifra de 40000 personas/,
    );
  });

  it('refuses a snapshot whose exposure count disagrees with its rows', () => {
    const lying = { ...minimal(), exposureCount: 7 };
    assert.throws(() => buildRegister(lying), /dice 7 exposiciones y trae 1/);
  });

  it('refuses a source with no outlet', () => {
    const anonymous = minimal({
      sources: [
        {
          outlet: '  ',
          title: 'Nota',
          url: 'https://medio.example/nota',
          publishedOn: '2026-01-02',
        },
      ],
    });
    assert.throws(() => buildRegister(anonymous), /medio o título/);
  });
});

describe('the verification vocabulary the chips print', () => {
  // The chip is the only thing the listing says about verification, so its
  // wording is part of the editorial rule, not decoration. Since 2026-12-25 the
  // register publishes unconfirmed cases, and a reader scanning the cards has
  // to be able to tell one apart without opening it.
  it('never says only «Reportado» on a card', () => {
    assert.equal(VERIFICATION_SHORT_LABEL.reported, 'Sin confirmar');
    assert.equal(VERIFICATION_SHORT_LABEL.unconfirmed, 'Sin confirmar');
  });

  it('keeps a confirmed case reading as confirmed', () => {
    assert.equal(VERIFICATION_SHORT_LABEL['org-confirmed'], 'Confirmado');
    // `verified` has no short form: the full label is already short and it is
    // the one state the site must not blur into the others.
    assert.equal(VERIFICATION_SHORT_LABEL.verified, undefined);
    assert.equal(VERIFICATION_LABEL.verified, 'Verificado');
  });

  it('lists exactly the two states that count as confirmed', () => {
    assert.deepEqual([...CONFIRMED_VERIFICATIONS], ['verified', 'org-confirmed']);
  });

  it('gives a full, unambiguous label to every state', () => {
    for (const state of VERIFICATION_ORDER) {
      assert.notEqual(VERIFICATION_LABEL[state].trim(), '');
      const short = VERIFICATION_SHORT_LABEL[state];
      // A short form may be shorter, never a different claim.
      if (short !== undefined) assert.notEqual(short.trim(), '');
    }
  });
});

describe('the synthetic fixtures', () => {
  it('are imported by tests only', () => {
    const offenders: string[] = [];
    const walk = (dir: string): void => {
      for (const entry of readdirSync(dir)) {
        const path = join(dir, entry);
        if (statSync(path).isDirectory()) {
          walk(path);
          continue;
        }
        if (!/\.(ts|astro|mjs)$/.test(entry)) continue;
        const text = readFileSync(path, 'utf8');
        // Naming the file in a comment is fine; importing it is not.
        if (/^\s*import[^\n]*synthetic-incidents/m.test(text)) offenders.push(path);
      }
    };
    walk('src');
    assert.deepEqual(offenders, []);
  });
});
