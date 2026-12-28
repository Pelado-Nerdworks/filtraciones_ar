/**
 * Build the public MCP bundle from the same reviewed snapshot as both sites.
 *
 * The root builder owns the schema, filtering payload and statistics. This
 * wrapper changes only presentation: brechasar.com is the public origin and
 * each record links to its own `/brecha/<id>/` page.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildMcpData } from '../../tools/build-mcp-data.ts';
import {
  INCIDENTS,
  REGISTER_GENERATED_AT,
} from '../../src/data/incidents.ts';
import { brechaPath } from '../src/lib/registro.ts';
import { SITE_ORIGIN } from '../src/lib/seo.ts';

export function buildBrechasarMcpData() {
  const data = buildMcpData(INCIDENTS, REGISTER_GENERATED_AT);
  return {
    ...data,
    siteOrigin: SITE_ORIGIN,
    incidents: data.incidents.map((incident) => ({
      ...incident,
      url: `${SITE_ORIGIN}${brechaPath(incident)}`,
    })),
  };
}

export function renderBrechasarMcpData(): string {
  return `${JSON.stringify(buildBrechasarMcpData(), null, 2)}\n`;
}

const output = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../examples/brechasar/mcp/register.json',
);

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, renderBrechasarMcpData(), 'utf8');
  console.log(`Wrote ${output} (${INCIDENTS.length} cases)`);
}
