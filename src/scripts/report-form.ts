/**
 * Turns the report fields into a pre-filled e-mail draft.
 *
 * The fields live in a labelled group, not a native form: a native submit
 * without JavaScript would default to GET and place the report in the URL.
 * The button only builds a mailto, and the printed address remains the path
 * when the script is unavailable. Nothing is posted anywhere.
 */

import { buildReportMailto } from '../lib/report-mailto.ts';

const fields = document.querySelector<HTMLElement>('[data-report-form]');
const submit = fields?.querySelector<HTMLButtonElement>('[data-report-submit]');

if (fields && submit) {
  const status = fields.querySelector<HTMLElement>('[data-report-status]');

  submit.addEventListener('click', () => {
    const value = (name: string): string =>
      fields.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${name}"]`)?.value ?? '';

    const href = buildReportMailto({
      organization: value('organizacion'),
      what: value('que-paso'),
      where: value('donde'),
      source: value('fuente'),
    });

    if (status) {
      status.textContent =
        href.length > 1800
          ? 'El texto es largo y tu programa de correo podría recortarlo. Si el borrador llega incompleto, copiá el contenido y escribinos a la dirección de arriba.'
          : 'Te abrimos el borrador en tu programa de correo. Si no se abre, escribinos a la dirección de arriba.';
      status.hidden = false;
    }

    // A temporary anchor opens the external mail client without replacing the
    // register page in browsers and embedded web views.
    const link = document.createElement('a');
    link.href = href;
    link.rel = 'noopener';
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
  });
}
