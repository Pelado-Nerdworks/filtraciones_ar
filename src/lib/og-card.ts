/**
 * What a social preview card says, and nothing about how it is drawn.
 *
 * X, WhatsApp, Slack and the rest do not generate anything: they read the
 * `og:image` URL out of the HTML the server returns and show that file. So a
 * card per ficha means one PNG per ficha, emitted by the build and named after
 * its own content.
 *
 * The name carries a digest of exactly what the picture says, which buys three
 * things. The same content keeps the same path, so nothing is redrawn or
 * re-uploaded. Changed content gets a new path, so no network can ever show the
 * old picture. And every path is immutable, so the objects are served with a
 * one-year cache and the CDN never needs an invalidation for them.
 *
 * This module is deliberately free of `sharp` and of any drawing: it is what
 * the tests and the page templates read, and it has to run wherever the
 * register does.
 */

import { createHash } from 'node:crypto';

import type { Incident } from '../types/incident.ts';
import { formatLongDate } from './format.ts';
import {
  RISK_LABEL,
  SECTOR_LABEL,
  VERIFICATION_LABEL,
  VERIFICATION_SHORT_LABEL,
  riskDisplay,
} from './taxonomy.ts';

/** Every card is this size: the 1.91:1 that the large card expects. */
export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

/** Length of the digest in a card's file name. */
export const OG_DIGEST_LENGTH = 10;

/**
 * The texts a card shows. The digest is taken from this object and from
 * nothing else, so a field that does not appear in the picture must not appear
 * here either: it would change the file name without changing the image.
 */
export interface OgCard {
  /** Small line above the heading: who the case is about. */
  readonly kicker: string;
  /** The approved headline, verbatim. */
  readonly title: string;
  /** Quiet line under it: the date and the sector. */
  readonly sub: string;
  /** Status labels, drawn as chips along the bottom. */
  readonly chips: readonly string[];
  /** The domain printed next to the isotype. */
  readonly brand: string;
}

/**
 * Strip control characters and bidi marks. Headlines come from the panel, which
 * is written by people reading the press, so the text that reaches a drawing
 * routine is cleaned first and not trusted to be printable.
 */
export function cleanText(value: string): string {
  let out = '';
  for (const character of value) {
    const code = character.codePointAt(0)!;
    const isControl = code < 0x20 || (code >= 0x7f && code <= 0x9f);
    const isBidiOrFormat =
      (code >= 0x200b && code <= 0x200f) ||
      (code >= 0x202a && code <= 0x202e) ||
      (code >= 0x2060 && code <= 0x2064) ||
      (code >= 0x2066 && code <= 0x2069) ||
      code === 0xfeff;
    if (!isControl && !isBidiOrFormat) out += character;
  }
  return out.replace(/\s+/g, ' ').trim();
}

/**
 * The chips of a card: the verification state always, and the risk level as
 * `lib/taxonomy.ts` allows it to be printed here.
 *
 * A social card is a `listado` surface, not a ficha: it is read on its own, far
 * from the page, with no room for the condition a level depends on. So a denial
 * carries no level at all — a bare «Muy alto» beside «Desmentido» contradicts
 * itself — and an unconfirmed case carries it with the prefix the chips of the
 * listing use.
 */
function chipsFor(incident: Incident): readonly string[] {
  const verification =
    VERIFICATION_SHORT_LABEL[incident.verification] ??
    VERIFICATION_LABEL[incident.verification];
  const tone = riskDisplay(incident.verification, 'listado');
  if (tone === 'oculto') return [verification];
  const prefix = tone === 'potencial' ? 'Riesgo potencial' : 'Riesgo';
  return [verification, `${prefix}: ${RISK_LABEL[incident.risk]}`];
}

/** The card of one published record. */
export function cardForIncident(incident: Incident, brand: string): OgCard {
  return {
    kicker: cleanText(incident.organization),
    title: cleanText(incident.headline),
    sub: cleanText(`${formatLongDate(incident.date)} · ${SECTOR_LABEL[incident.sector]}`),
    chips: chipsFor(incident).map(cleanText),
    brand,
  };
}

/**
 * Digest of what the card says. Stable across runs and across machines: the
 * fields are serialised in a fixed order, so the same ficha keeps the same file
 * name until an editor changes something the picture shows.
 */
export function cardDigest(card: OgCard): string {
  const raw = JSON.stringify([card.kicker, card.title, card.sub, [...card.chips], card.brand]);
  return createHash('sha256').update(raw, 'utf8').digest('hex').slice(0, OG_DIGEST_LENGTH);
}

/** Where this site keeps its cards. `brechasar.com` passes its own directory. */
export const OG_DIR = '/og/filtracion';

/**
 * Site-relative path of the card, digest included. Callers turn it into the
 * absolute URL the networks need; a relative `og:image` is ignored.
 */
export function cardPath(id: string, card: OgCard, dir: string = OG_DIR): string {
  return `${dir}/${id}.${cardDigest(card)}.png`;
}

/**
 * `og:image:alt`, built from the same fields that are drawn. Somebody reading
 * the card through a screen reader gets what somebody looking at it gets.
 */
export function cardAlt(card: OgCard): string {
  return [card.kicker, card.title, card.sub, ...card.chips].filter((part) => part !== '').join(' · ');
}
