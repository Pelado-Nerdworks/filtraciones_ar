/**
 * The report form has no backend, so the only thing to get right is the draft
 * it builds. These tests pin the two properties that matter: what the reader
 * typed survives intact, and it cannot escape the query string of the URL.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildReportMailto,
  REPORT_ADDRESS,
  reportBody,
  reportSubject,
} from '../src/lib/report-mailto.ts';

const full = {
  organization: 'Una organización',
  what: 'Publicaron un archivo con datos de afiliados.',
  where: 'https://ejemplo.test/nota',
  source: 'https://ejemplo.test/comunicado',
};

describe('reportSubject', () => {
  it('names the organization', () => {
    assert.equal(reportSubject(full), 'Reporte de un caso: Una organización');
  });

  it('falls back to a plain subject with no organization', () => {
    assert.equal(
      reportSubject({ ...full, organization: '   ' }),
      'Reporte de un caso',
    );
  });
});

describe('reportBody', () => {
  it('labels the fields in the order of the form', () => {
    assert.equal(
      reportBody(full),
      [
        'Organización:\nUna organización',
        'Qué pasó:\nPublicaron un archivo con datos de afiliados.',
        'Dónde está publicado:\nhttps://ejemplo.test/nota',
        'Fuente:\nhttps://ejemplo.test/comunicado',
      ].join('\n\n'),
    );
  });

  it('leaves out the fields nobody filled', () => {
    const body = reportBody({ organization: 'IOMA', what: '', where: '' });
    assert.equal(body, 'Organización:\nIOMA');
  });

  it('is empty when the form is empty', () => {
    assert.equal(reportBody({ organization: '', what: '', where: '' }), '');
  });
});

describe('buildReportMailto', () => {
  it('addresses the published mailbox', () => {
    const url = new URL(buildReportMailto(full));
    assert.equal(url.protocol, 'mailto:');
    assert.equal(url.pathname, REPORT_ADDRESS);
  });

  it('round-trips the subject and the body', () => {
    const url = new URL(buildReportMailto(full));
    const params = new URLSearchParams(url.search);
    assert.equal(params.get('subject'), reportSubject(full));
    assert.equal(params.get('body'), reportBody(full));
  });

  it('encodes a space as %20, not as a plus sign', () => {
    const url = buildReportMailto(full);
    assert.ok(url.includes('Reporte%20de%20un%20caso'));
    assert.ok(!url.includes('+'));
  });

  it('keeps a literal plus sign in what was typed', () => {
    const url = buildReportMailto({ ...full, organization: 'A + B' });
    const params = new URLSearchParams(new URL(url).search);
    assert.equal(params.get('subject'), 'Reporte de un caso: A + B');
  });

  it('cannot smuggle a second header out of the body', () => {
    const url = buildReportMailto({
      ...full,
      what: 'x&cc=otro@ejemplo.test&bcc=otro@ejemplo.test',
    });
    const params = new URLSearchParams(new URL(url).search);
    assert.equal(params.get('cc'), null);
    assert.equal(params.get('bcc'), null);
    assert.ok(params.get('body')?.includes('x&cc=otro@ejemplo.test'));
  });

  it('keeps the line breaks of a textarea', () => {
    const url = buildReportMailto({ ...full, what: 'Primera\r\nSegunda' });
    const params = new URLSearchParams(new URL(url).search);
    assert.ok(params.get('body')?.includes('Primera\nSegunda'));
  });
});
