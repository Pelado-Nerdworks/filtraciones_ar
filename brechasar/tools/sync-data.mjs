/**
 * Copies the register of the root app into `src/registro-ar/`.
 *
 * Why a copy and not an import: the modules under `../src` are type-checked by
 * the root app's own `tsconfig.json`, which the bundler of this app insists on
 * reading while it transforms them, so importing across the two roots only
 * works when the root app's dependencies are installed too. Copying keeps this
 * app buildable on its own — which matters, because it may be handed over as a
 * separate project.
 *
 * It stays a single source of truth in two ways:
 *
 *  1. the copy is byte for byte, taken from `../src`, and the closure of files
 *     is discovered by following the relative imports, so nothing is listed by
 *     hand and nothing is edited on the way in;
 *  2. `node tools/sync-data.mjs --check` fails when a copy differs from its
 *     original, and `tests/registro.test.ts` runs that check, so a change in
 *     the root register that was not synced breaks this app's tests.
 *
 * Usage:
 *   node tools/sync-data.mjs          copy (used by `npm run build`)
 *   node tools/sync-data.mjs --check  compare only, exit 1 on any difference
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
/** The root app's source directory. */
const ORIGEN = resolve(here, '../../src');
/** Where the copy lands inside this app. */
const DESTINO = resolve(here, '../src/registro-ar');

/**
 * Entry points. Everything else is pulled in by following their imports:
 * the register itself, the risk vocabulary, the aggregates, the guides, the
 * advice shown on a case page, what the page of a disruption says, and the
 * social card — what it says and how it is laid out, which this app draws with
 * its own theme and its own mark.
 *
 * `lib/disruption-detail.ts` is listed by hand because no other entry point
 * imports it: the two sites read it straight from their own page of a
 * disruption, and the closure only follows imports.
 */
const ENTRADAS = [
  'data/incidents.ts',
  'lib/taxonomy.ts',
  'lib/stats.ts',
  'lib/guides.ts',
  'lib/incident-detail.ts',
  'lib/disruption-detail.ts',
  'lib/data-search.ts',
  'lib/og-card.ts',
  'lib/og-draw.ts',
];

const IMPORTS = /(?:from|import)\s*(?:\(\s*)?['"](\.[^'"]+)['"]/g;

/** Every file the entry points need, as paths relative to the root `src/`. */
function cerradura() {
  const pendientes = [...ENTRADAS];
  const vistos = new Set();
  while (pendientes.length > 0) {
    const archivo = pendientes.shift();
    if (vistos.has(archivo)) continue;
    vistos.add(archivo);
    if (!archivo.endsWith('.ts')) continue;
    const fuente = readFileSync(join(ORIGEN, archivo), 'utf8');
    for (const [, especificador] of fuente.matchAll(IMPORTS)) {
      const destino = relative(
        ORIGEN,
        resolve(dirname(join(ORIGEN, archivo)), especificador),
      );
      pendientes.push(destino);
    }
  }
  return [...vistos].sort();
}

const archivos = cerradura();
const comprobar = process.argv.includes('--check');
const diferencias = [];

for (const archivo of archivos) {
  const original = readFileSync(join(ORIGEN, archivo));
  const copia = join(DESTINO, archivo);
  if (comprobar) {
    let actual = null;
    try {
      actual = readFileSync(copia);
    } catch {
      diferencias.push(`${archivo}: falta la copia`);
      continue;
    }
    if (!actual.equals(original)) diferencias.push(`${archivo}: la copia difiere`);
  } else {
    mkdirSync(dirname(copia), { recursive: true });
    writeFileSync(copia, original);
  }
}

if (comprobar) {
  if (diferencias.length > 0) {
    console.error('El registro copiado no coincide con el del root:');
    for (const linea of diferencias) console.error(' - ' + linea);
    console.error('Ejecutá `npm run sync` en brechasar/ para actualizarlo.');
    process.exit(1);
  }
  console.log(`Registro sincronizado: ${archivos.length} archivos iguales al root.`);
} else {
  console.log(`Registro copiado: ${archivos.length} archivos desde ../src.`);
}
