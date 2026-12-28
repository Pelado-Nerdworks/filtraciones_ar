/**
 * The "report a case" form, which is an e-mail and nothing else.
 *
 * There is no backend and no endpoint: the form collects four fields and builds
 * a `mailto:` link with them, so what leaves the browser is a draft in the
 * reader's own mail client, which they send — or do not send — themselves.
 * Nothing is posted anywhere, nothing is stored, and the site never sees what
 * was typed.
 *
 * The address is also printed next to the form, so somebody without a
 * configured mail client can write by hand and lose nothing.
 */

/** Where reports are read. Printed on the page as well as used here. */
export const REPORT_ADDRESS = 'contacto@filtraciones.ar';

export interface ReportDraft {
  /** Organization the case is about. */
  readonly organization: string;
  /** What happened, in the reader's words. */
  readonly what: string;
  /** Where it was published: a note, a statement, a post. */
  readonly where: string;
  /** Optional extra link or reference. */
  readonly source?: string;
}

/** Collapse the blanks a textarea leaves and trim the ends. */
function clean(value: string | undefined): string {
  return (value ?? '').replace(/\r\n/g, '\n').trim();
}

/**
 * Subject line: the organization when there is one, so the mailbox can be
 * sorted at a glance, and a plain subject when the field is empty.
 */
export function reportSubject(draft: ReportDraft): string {
  const organization = clean(draft.organization);
  return organization
    ? `Reporte de un caso: ${organization}`
    : 'Reporte de un caso';
}

/**
 * Body of the draft: the labelled fields, in the order of the form, and only
 * the ones that were filled. No signature and no boilerplate — whoever writes
 * is the one who decides what the message says.
 */
export function reportBody(draft: ReportDraft): string {
  const blocks: string[] = [];
  const add = (label: string, value: string): void => {
    const text = clean(value);
    if (text) {
      blocks.push(`${label}:\n${text}`);
    }
  };
  add('Organización', draft.organization);
  add('Qué pasó', draft.what);
  add('Dónde está publicado', draft.where);
  add('Fuente', draft.source ?? '');
  return blocks.join('\n\n');
}

/**
 * The whole `mailto:` URL. Every part is percent-encoded, so a line break, an
 * ampersand or an accent in what the reader typed cannot break out of the query
 * string or smuggle a second header into the draft.
 */
export function buildReportMailto(draft: ReportDraft): string {
  const query = new URLSearchParams({
    subject: reportSubject(draft),
    body: reportBody(draft),
  });
  // `URLSearchParams` encodes a space as `+`, which a mail client shows
  // literally in the subject line; `%20` is what a mailto: needs.
  return `mailto:${REPORT_ADDRESS}?${query.toString().replace(/\+/g, '%20')}`;
}
