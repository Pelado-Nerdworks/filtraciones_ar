/**
 * Builds the data bundle embedded in the public MCP Lambda.
 *
 * The MCP server must serve exactly the register the website publishes. Rather
 * than keeping a second copy by hand, this script reads the same modules the
 * site builds with — `data/incidents.ts`, the taxonomy labels, the editorial
 * notice for unconfirmed cases and the public statistics — and writes the
 * resulting JSON next to the Lambda source.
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

import { INCIDENTS, REGISTER_GENERATED_AT } from '../src/data/incidents.ts';
import {
  DISRUPTION_LABEL,
  disruptionNotice,
  unconfirmedNotice,
} from '../src/lib/incident-detail.ts';
import {
  countByCategory,
  countByRisk,
  countBySector,
  countByVerification,
  peopleFigures,
  riskByYear,
} from '../src/lib/public-stats.ts';
import { fichaPath, SITE_ORIGIN } from '../src/lib/seo.ts';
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
  /** `exposure` or `disruption`, as the panel decided it. */
  readonly kind: string;
  readonly kindLabel: string;
  /**
   * The one line that says an interruption exposed nothing, so a client that
   * only reads this record cannot present it as a leak. `null` on an exposure.
   */
  readonly disruptionNotice: string | null;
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

/** The shape written to `examples/prod/mcp/register.json`. */
export function buildMcpData(incidents: readonly Incident[], generatedAt: string) {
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
      kind: incident.kind,
      kindLabel:
        incident.kind === 'disruption' ? DISRUPTION_LABEL : 'Filtración de datos',
      disruptionNotice: disruptionNotice(incident),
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
    /** 2 — every record carries `kind`, and the stats count exposures apart. */
    schemaVersion: 2,
    generatedAt,
    siteOrigin: SITE_ORIGIN,
    incidents: records,
    stats: {
      generatedAt,
      incidentCount: home.incidentCount,
      exposureCount: home.exposureCount,
      disruptionCount: home.disruptionCount,
      organizationCount: home.organizationCount,
      sourceCount,
      period: { from: coverage.firstDate, to: coverage.lastDate },
      byRisk,
      byVerification,
      bySector,
      byCategory,
      byCategoryNote:
        'Counts overlap: one incident can expose several categories, so they do not add up to the total. They are counted over the exposures only: a disruption exposed no data.',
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
  return `${JSON.stringify(buildMcpData(INCIDENTS, REGISTER_GENERATED_AT), null, 2)}\n`;
}

const output = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../examples/prod/mcp/register.json',
);

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, renderMcpData(), 'utf8');
  console.log(`Wrote ${output} (${INCIDENTS.length} cases)`);
}
