/**
 * The feed of the newest cases. One item per published record, with its
 * headline and its approved summary — never the leaked material, and never an
 * identifier of anybody. Written by hand instead of with a dependency: it is
 * twenty lines and this app should stay easy to audit.
 */

import type { APIRoute } from 'astro';
import { BRECHAS, brechaPath } from '../lib/registro.ts';
import { SITE_ORIGIN, TAGLINE } from '../lib/seo.ts';

/** XML-escape a text node or attribute value. */
const esc = (texto: string): string =>
  texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** RFC 822 date, which is what RSS readers expect. */
const rfc822 = (iso: string): string =>
  new Date(`${iso}T00:00:00Z`).toUTCString();

export const GET: APIRoute = () => {
  const items = BRECHAS.slice(0, 30)
    .map((brecha) => {
      const url = `${SITE_ORIGIN}${brechaPath(brecha)}`;
      return [
        '    <item>',
        `      <title>${esc(`${brecha.organization}: ${brecha.headline}`)}</title>`,
        `      <link>${url}</link>`,
        `      <guid isPermaLink="true">${url}</guid>`,
        `      <pubDate>${rfc822(brecha.date)}</pubDate>`,
        `      <description>${esc(brecha.exposedSummary)}</description>`,
        '    </item>',
      ].join('\n');
    })
    .join('\n');

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0">',
    '  <channel>',
    '    <title>brechasar.com · Últimas brechas</title>',
    `    <link>${SITE_ORIGIN}/</link>`,
    `    <description>${esc(TAGLINE)}</description>`,
    '    <language>es-AR</language>',
    items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');

  return new Response(xml, {
    headers: { 'content-type': 'application/rss+xml; charset=utf-8' },
  });
};
