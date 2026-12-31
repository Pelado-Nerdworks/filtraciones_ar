/**
 * Builds the data bundle embedded in the public MCP Lambda.
 *
 * The MCP server must serve exactly the register the website publishes. Rather
 * than keeping a second copy by hand, this script reads the same modules the
 * site builds with — `data/incidents.ts`, the taxonomy labels, the editorial
 * notice for unconfirmed cases and the public statistics — and writes the
 * resulting JSON next to the Lambda source.
 *
 * The bundle keeps the two kinds of record apart, exactly as the site does:
 * `incidents` are the documented exposures, `disruptions` are the services that
 * fell over with no exposure established. Every figure under `stats` is about
 * the exposures, so a client that only reads `incidents` reads the census and
 * nothing else — and one that reads a disruption finds the notice saying what
 * it is in the record itself.
 *
 * Run before planning/deploying a change to the register:
 *
 *     npm run mcp:data
 *
 * `tests/mcp-data.test.ts` checks that the committed file matches a fresh run,
 * so a forgotten regeneration fails the tests instead of shipping stale data.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { DISRUPTIONS, INCIDENTS, REGISTER_GENERATED_AT } from '../src/data/incidents.ts';
import { DISRUPTION_NOTICE } from '../src/lib/disruption-detail.ts';
import { unconfirmedNotice } from '../src/lib/incident-detail.ts';
import {
  countByCategory,
  countByRisk,
  countBySector,
  countByVerification,
  peopleFigures,
  riskByYear,
} from '../src/lib/public-stats.ts';
import { fichaPath, interrupcionPath, SITE_ORIGIN } from '../src/lib/seo.ts';
import { coverageOf, homeStats } from '../src/lib/stats.ts';
import {
  CATEGORY_LABEL,
  RISK_LABEL,
  SECTOR_LABEL,
  VERIFICATION_LABEL,
} from '../src/lib/taxonomy.ts';
import type { DataCategory, Incident } from '../src/types/incident.ts';

export interface McpIncident {
  readonly id: string;
  readonly url: string;
  readonly organization: string;
  readonly date: string;
  readonly sector: string;
  readonly sectorLabel: string;
  readonly headline: string;
  readonly summary: string;
  readonly risk: string;
  readonly riskLabel: string;
  readonly verification: string;
  readonly verificationLabel: string;
  readonly verificationNotice: { readonly statement: string; readonly detail: string } | null;
  readonly dataCategories: readonly DataCategory[];
  readonly exposedData: readonly string[];
  readonly peopleAffected: number | null;
  readonly sourceCount: number;
  readonly sources: readonly {
    readonly outlet: string;
    readonly title: string;
    readonly url: string;
    readonly publishedOn: string;
  }[];
}

/**
 * A disruption, as the bundle carries it: a service that fell over with no
 * exposure of personal data established.
 *
 * It is a different shape from {@link McpIncident}, not a variant of it: there
 * is no risk, no exposed data and no people affected to report, and a client
 * that reads these as incidents would be counting as a filtración something
 * nobody says leaked. The `kind` field and the notice say what it is in every
 * record, so a single one copied out of context still carries the caveat.
 */
export interface McpDisruption {
  readonly id: string;
  readonly kind: 'disruption';
  readonly url: string;
  readonly organization: string;
  readonly date: string;
  readonly sector: string;
  readonly sectorLabel: string;
  readonly headline: string;
  readonly summary: string;
  readonly verification: string;
  readonly verificationLabel: string;
  readonly kindNotice: { readonly statement: string; readonly detail: string };
  readonly sourceCount: number;
  readonly sources: readonly {
    readonly outlet: string;
    readonly title: string;
    readonly url: string;
    readonly publishedOn: string;
  }[];
}

/** The shape written to `examples/prod/mcp/register.json`. */
export function buildMcpData(
  incidents: readonly Incident[],
  generatedAt: string,
  disruptions: readonly Incident[] = [],
) {
  const sorted = [...incidents].sort((a, b) =>
    a.date === b.date ? a.id.localeCompare(b.id) : b.date.localeCompare(a.date),
  );
  const coverage = coverageOf(incidents);
  const home = homeStats(incidents);
  const people = peopleFigures(incidents);
  const sourceCount = incidents.reduce((total, incident) => total + incident.sources.length, 0);

  const records: McpIncident[] = sorted.map((incident) => {
    const notice = unconfirmedNotice(incident);
    return {
      id: incident.id,
      url: `${SITE_ORIGIN}${fichaPath(incident.id)}`,
      organization: incident.organization,
      date: incident.date,
      sector: incident.sector,
      sectorLabel: SECTOR_LABEL[incident.sector],
      headline: incident.headline,
      summary: incident.exposedSummary,
      risk: incident.risk,
      riskLabel: RISK_LABEL[incident.risk],
      verification: incident.verification,
      verificationLabel: VERIFICATION_LABEL[incident.verification],
      verificationNotice: notice === null ? null : { ...notice },
      dataCategories: [...incident.dataCategories],
      exposedData: incident.dataCategories.map((category) => CATEGORY_LABEL[category]),
      peopleAffected: incident.peopleAffected,
      sourceCount: incident.sources.length,
      sources: incident.sources.map((source) => ({ ...source })),
    };
  });

  const interruptions: McpDisruption[] = [...disruptions]
    .sort((a, b) => (a.date === b.date ? a.id.localeCompare(b.id) : b.date.localeCompare(a.date)))
    .map((record) => ({
      id: record.id,
      kind: 'disruption' as const,
      url: `${SITE_ORIGIN}${interrupcionPath(record.id)}`,
      organization: record.organization,
      date: record.date,
      sector: record.sector,
      sectorLabel: SECTOR_LABEL[record.sector],
      headline: record.headline,
      summary: record.exposedSummary,
      verification: record.verification,
      verificationLabel: VERIFICATION_LABEL[record.verification],
      kindNotice: { ...DISRUPTION_NOTICE },
      sourceCount: record.sources.length,
      sources: record.sources.map((source) => ({ ...source })),
    }));

  const byRisk = countByRisk(incidents).map((slice) => ({
    key: slice.key,
    label: RISK_LABEL[slice.key],
    count: slice.count,
    share: slice.share,
  }));
  const byVerification = countByVerification(incidents).map((slice) => ({
    key: slice.key,
    label: VERIFICATION_LABEL[slice.key],
    count: slice.count,
    share: slice.share,
  }));
  const bySector = countBySector(incidents).map((slice) => ({
    key: slice.key,
    label: slice.label,
    count: slice.count,
    share: slice.share,
  }));
  const byCategory = countByCategory(incidents).map((slice) => ({
    key: slice.key,
    label: slice.label,
    count: slice.count,
    share: slice.share,
  }));

  return {
    schemaVersion: 2,
    generatedAt,
    siteOrigin: SITE_ORIGIN,
    incidents: records,
    disruptions: interruptions,
    stats: {
      generatedAt,
      incidentCount: home.incidentCount,
      disruptionCount: interruptions.length,
      disruptionNote:
        'Disruptions are not in any other figure here: incidentCount and every breakdown count documented exposures of personal data, and a disruption is a case where none was established.',
      organizationCount: home.organizationCount,
      sourceCount,
      period: { from: coverage.firstDate, to: coverage.lastDate },
      byRisk,
      byVerification,
      bySector,
      byCategory,
      byCategoryNote:
        'Counts overlap: one incident can expose several categories, so they do not add up to the total.',
      byYear: riskByYear(incidents, coverage.lastYear),
      peopleAffected: {
        lowerBound: people.withFigure > 0 ? people.lowerBound : null,
        withFigure: people.withFigure,
        withoutFigure: people.withoutFigure,
        largest: people.largest,
      },
    },
  };
}

export function renderMcpData(): string {
  return `${JSON.stringify(buildMcpData(INCIDENTS, REGISTER_GENERATED_AT, DISRUPTIONS), null, 2)}\n`;
}

const output = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../examples/prod/mcp/register.json',
);

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, renderMcpData(), 'utf8');
  console.log(
    `Wrote ${output} (${INCIDENTS.length} cases, ${DISRUPTIONS.length} disruptions)`,
  );
}
