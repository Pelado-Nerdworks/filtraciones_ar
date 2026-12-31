/** Keep the MCP Lambda bundle identical to brechasar.com's public register. */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';

import {
  BRECHAS,
  INTERRUPCIONES,
  brechaPath,
  interrupcionPath,
} from '../src/lib/registro.ts';
import { CONFIRMED_VERIFICATIONS } from '../src/registro-ar/lib/taxonomy.ts';
import { SITE_ORIGIN } from '../src/lib/seo.ts';
import {
  buildBrechasarMcpData,
  renderBrechasarMcpData,
} from '../tools/build-mcp-data.ts';

const committed = readFileSync('../examples/brechasar/mcp/register.json', 'utf8');

describe('el paquete de datos del MCP de brechasar', () => {
  it('es exactamente lo que genera npm run mcp:data', () => {
    assert.equal(committed, renderBrechasarMcpData());
  });

  it('tiene una ficha por caso y enlaza siempre a brechasar.com', () => {
    const data = JSON.parse(committed) as ReturnType<typeof buildBrechasarMcpData>;
    assert.equal(data.siteOrigin, SITE_ORIGIN);
    assert.equal(data.stats.incidentCount, BRECHAS.length);
    assert.equal(data.incidents.length, BRECHAS.length);
    assert.equal(new Set(data.incidents.map((item) => item.id)).size, BRECHAS.length);
    for (const incident of data.incidents) {
      assert.equal(incident.url, `${SITE_ORIGIN}${brechaPath(incident)}`);
      assert.equal(incident.sourceCount, incident.sources.length);
      assert.ok(incident.sources.every((source) => source.url.startsWith('https://')));
    }
  });

  it('sirve las interrupciones aparte y fuera de toda cifra', () => {
    const data = JSON.parse(committed) as ReturnType<typeof buildBrechasarMcpData>;
    assert.equal(data.disruptions.length, INTERRUPCIONES.length);
    assert.equal(data.stats.disruptionCount, INTERRUPCIONES.length);
    // La cifra de casos sigue contando brechas, no filas del registro.
    assert.equal(data.stats.incidentCount, BRECHAS.length);
    const fichas = new Set(data.incidents.map((item) => item.id));
    for (const interrupcion of data.disruptions) {
      assert.equal(interrupcion.kind, 'disruption');
      assert.equal(
        interrupcion.url,
        `${SITE_ORIGIN}${interrupcionPath(interrupcion)}`,
      );
      assert.ok(!fichas.has(interrupcion.id), interrupcion.id);
      // Sin riesgo ni categorías: un cliente que lea esto no puede publicar un
      // nivel que nadie estimó.
      assert.ok(!('risk' in interrupcion), interrupcion.id);
      assert.ok(!('dataCategories' in interrupcion), interrupcion.id);
      assert.ok(interrupcion.kindNotice.statement.length > 0, interrupcion.id);
    }
  });

  it('conserva el aviso de todos los casos sin confirmar o desmentidos', () => {
    const data = JSON.parse(committed) as ReturnType<typeof buildBrechasarMcpData>;
    for (const incident of data.incidents) {
      const confirmed = (CONFIRMED_VERIFICATIONS as readonly string[]).includes(
        incident.verification,
      );
      if (confirmed) {
        assert.equal(incident.verificationNotice, null, incident.id);
      } else {
        assert.ok(incident.verificationNotice?.statement.length, incident.id);
      }
    }
  });
});
