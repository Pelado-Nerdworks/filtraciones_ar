/**
 * Las interrupciones de servicio y la línea que las separa del registro de
 * brechas.
 *
 * Una interrupción es un caso en el que no se pudo acreditar exposición de datos
 * personales, así que nada de lo que publica el sitio puede leerse como una
 * brecha. Eso es lo que se comprueba acá, y se comprueba justo donde puede
 * romperse —las cifras, la página, la portada, el sitemap, el feed y la
 * tarjeta—, porque todas esas superficies se escribieron cuando el registro
 * traía un solo tipo de caso.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { existsSync, readFileSync } from 'node:fs';

import {
  BRECHAS,
  INTERRUPCIONES,
  brechaPath,
  interrupcionPath,
} from '../src/lib/registro.ts';
import { resumen } from '../src/lib/estadisticas.ts';
import { sitemapEntries } from '../src/lib/seo.ts';
import {
  descripcionInterrupcion,
  LIMITES,
  tituloInterrupcion,
} from '../src/lib/textos.ts';
import { tarjetaDeInterrupcion } from '../src/lib/tarjeta.ts';
import type { Incident } from '../src/lib/registro.ts';

const pagina = readFileSync('src/pages/interrupcion/[id].astro', 'utf8');
const bloque = readFileSync('src/components/Interrupciones.astro', 'utf8');
const portada = readFileSync('src/pages/index.astro', 'utf8');
const feed = readFileSync('src/pages/rss.xml.ts', 'utf8');

/** Una interrupción, con la forma que deja pasar el cargador del registro. */
function interrupcion(cambios: Partial<Incident> = {}): Incident {
  return {
    id: 'organizacion-2026-12-27',
    kind: 'disruption',
    date: '2026-12-27',
    organization: 'Organización (ejemplo)',
    sector: 'finanzas',
    headline: 'La organización confirmó una caída y niega exposición de datos',
    exposedSummary:
      'El servicio estuvo caído dos días. La empresa dice que no hubo acceso a datos.',
    dataCategories: [],
    risk: 'r1',
    verification: 'org-confirmed',
    peopleAffected: null,
    sources: [
      {
        outlet: 'Medio',
        title: 'Nota',
        url: 'https://medio.example/nota',
        publishedOn: '2026-12-28',
      },
    ],
    ...cambios,
  };
}

describe('las interrupciones publicadas', () => {
  it('quedan fuera del registro de brechas', () => {
    const ids = new Set(BRECHAS.map((brecha) => brecha.id));
    for (const caso of INTERRUPCIONES) {
      assert.equal(caso.kind, 'disruption', caso.id);
      assert.ok(!ids.has(caso.id), `${caso.id} está en las dos listas`);
    }
    for (const brecha of BRECHAS) {
      assert.equal(brecha.kind, 'exposure', brecha.id);
    }
  });

  it('no exponen nada y traen el nivel de piso, que no se publica', () => {
    for (const caso of INTERRUPCIONES) {
      assert.deepEqual(caso.dataCategories, [], caso.id);
      assert.equal(caso.risk, 'r1', caso.id);
    }
  });

  it('no mueven ninguna cifra del sitio', () => {
    // Las cifras cuentan brechas. Sumarles las interrupciones cambiaría el único
    // número por el que se conoce al registro.
    assert.equal(resumen().brechas, BRECHAS.length);
    assert.ok(
      INTERRUPCIONES.every((caso) => !BRECHAS.includes(caso)),
      'una interrupción llegó a la lista que se cuenta',
    );
  });

  it('se publican con su fuente pública y en orden de fecha', () => {
    const fechas = INTERRUPCIONES.map((caso) => caso.date);
    assert.deepEqual(fechas, [...fechas].sort().reverse());
    for (const caso of INTERRUPCIONES) {
      assert.ok(caso.sources.length > 0, caso.id);
      assert.ok(
        caso.sources.every((fuente) => fuente.url.startsWith('https://')),
        caso.id,
      );
    }
  });

  it('viven bajo una ruta propia, que no dice «brecha»', () => {
    assert.equal(interrupcionPath({ id: 'caso-2026-01-01' }), '/interrupcion/caso-2026-01-01/');
    assert.notEqual(
      interrupcionPath({ id: 'caso-2026-01-01' }),
      brechaPath({ id: 'caso-2026-01-01' }),
    );
  });
});

describe('lo que dice la página de una interrupción', () => {
  it('arranca con el cartel de que esto no es una brecha', () => {
    assert.match(pagina, /DISRUPTION_NOTICE\.statement/);
    assert.match(pagina, /aviso-sc--info/);
    assert.ok(
      pagina.indexOf('DISRUPTION_NOTICE.statement') < pagina.indexOf('exposedSummary'),
      'el cartel tiene que ir antes del resumen',
    );
  });

  it('no imprime nunca un nivel de riesgo ni una categoría de dato', () => {
    for (const prohibido of [
      'Riesgo',
      'RISK_LABEL',
      'riskDisplay',
      'CATEGORY_LABEL',
      'guiaDeCategoria',
      'dataCategories',
      'potentialRiskNote',
    ]) {
      assert.ok(!pagina.includes(prohibido), `la página usa ${prohibido}`);
    }
  });

  it('publica el resumen aprobado tal cual y las fuentes con su fecha', () => {
    assert.match(pagina, /\{interrupcion\.exposedSummary\}/);
    assert.match(pagina, /interrupcion\.sources\.map/);
    assert.match(pagina, /fuente\.publishedOn/);
  });

  it('dice la verificación y la fecha, los dos ejes que sí tiene', () => {
    assert.match(pagina, /<Verificacion estado=\{interrupcion\.verification\} \/>/);
    assert.match(pagina, /fecha\(interrupcion\.date\)/);
  });
});

describe('el título y la descripción que se comparten', () => {
  it('dicen el tipo de caso antes que nada', () => {
    const titulo = tituloInterrupcion(interrupcion());
    assert.match(titulo, /^Interrupción/);
    assert.ok(titulo.length <= LIMITES.titulo, titulo);
    assert.ok(titulo.includes('Organización (ejemplo)'), titulo);
  });

  it('nunca llaman brecha a una interrupción', () => {
    for (const caso of [...INTERRUPCIONES, interrupcion()]) {
      const titulo = tituloInterrupcion(caso);
      assert.doesNotMatch(titulo, /brecha/i, titulo);
      assert.doesNotMatch(descripcionInterrupcion(caso), /^Brecha/i);
    }
  });

  it('reservan el lugar del aviso en la descripción', () => {
    const descripcion = descripcionInterrupcion(interrupcion());
    assert.match(descripcion, /^Interrupción de servicio, sin exposición de datos acreditada\./);
    assert.ok(descripcion.length <= LIMITES.descripcion, descripcion);
    // Lo que sigue al aviso sale del resumen aprobado, no de una redacción nueva.
    assert.ok(descripcion.includes('El servicio estuvo caído dos días.'), descripcion);
  });

  it('se quedan en el aviso cuando no entra ni una frase del resumen', () => {
    const largo = interrupcion({
      exposedSummary: `Una sola frase, sin puntos en el medio, que de ninguna manera entra en lo que queda libre después del aviso, ${'y sigue '.repeat(10)}y termina.`,
      headline: `Un titular que tampoco entra, porque mide bastante más que el hueco que deja el aviso, ${'y sigue '.repeat(10)}y termina`,
    });
    assert.equal(
      descripcionInterrupcion(largo),
      'Interrupción de servicio, sin exposición de datos acreditada.',
    );
  });
});

describe('el bloque de la portada', () => {
  it('las lista aparte, con su propia ancla', () => {
    assert.match(bloque, /id="interrupciones"/);
    assert.match(bloque, /No son brechas/);
    assert.match(bloque, /interrupcionPath\(interrupcion\)/);
    // Los atributos pueden reordenarse o partirse en varias líneas: lo que no
    // puede cambiar es que la portada le pase su propia cifra de brechas.
    assert.match(portada, /<Interrupciones[^>]*brechas=\{brechas\}/);
    // Después del listado del registro, nunca adentro.
    assert.ok(portada.indexOf('<Interrupciones') > portada.indexOf('<Filas'));
  });

  it('dice cuántas brechas tiene el registro, no cuántas filas', () => {
    // La cifra del párrafo es la de la portada, que sale de `resumen()`, y esa
    // función cuenta brechas.
    assert.match(portada, /const \{ brechas, organizaciones \} = resumen\(\)/);
    assert.match(bloque, /no cuentan\s+en las \{brechas\} brechas del registro/);
  });

  it('no publica el nivel de riesgo en la lista', () => {
    for (const prohibido of ['Riesgo', 'RISK_LABEL', 'nivelRiesgo', 'risk']) {
      assert.ok(!bloque.includes(prohibido), `el bloque usa ${prohibido}`);
    }
  });
});

/*
 * La portada construida. Lo de arriba lee el componente; esto lee el HTML que
 * recibe un navegador, que es donde se ve si el bloque salió entero, con su
 * ancla, su cifra y sus enlaces. Solo corre con un build en disco.
 */
const construido = existsSync('dist/index.html');

describe('el bloque, ya renderizado', { skip: construido ? false : 'corré npm run build antes' }, () => {
  const html = construido ? readFileSync('dist/index.html', 'utf8') : '';

  it('sale con su ancla, después del listado del registro', () => {
    assert.ok(html.includes('id="interrupciones"'), 'la portada salió sin el ancla');
    assert.ok(
      html.indexOf('id="interrupciones"') > html.indexOf('id="registro"'),
      'el bloque salió antes del registro',
    );
  });

  it('aclara que no son brechas y repite la cifra del registro', () => {
    assert.ok(html.includes('No son brechas'));
    assert.ok(
      html.includes(`en las ${resumen().brechas} brechas del registro`),
      'el párrafo no publica la cifra de brechas del registro',
    );
  });

  it('enlaza cada interrupción a su propia página', () => {
    for (const caso of INTERRUPCIONES) {
      assert.ok(
        html.includes(`href="${interrupcionPath(caso)}"`),
        `la portada no enlaza ${interrupcionPath(caso)}`,
      );
    }
  });
});

describe('el sitemap y el feed', () => {
  it('lista las interrupciones con su ruta, después de las brechas', () => {
    const entradas = sitemapEntries();
    for (const caso of INTERRUPCIONES) {
      const encontrada = entradas.find((entrada) => entrada.path === interrupcionPath(caso));
      assert.ok(encontrada, caso.id);
      assert.equal(encontrada?.lastmod, caso.date);
    }
    const rutas = entradas.map((entrada) => entrada.path);
    const primera = rutas.findIndex((ruta) => ruta.startsWith('/interrupcion/'));
    const ultimaBrecha = rutas.map((ruta) => ruta.startsWith('/brecha/')).lastIndexOf(true);
    if (primera !== -1) assert.ok(primera > ultimaBrecha);
  });

  it('deja el feed de brechas con brechas solas', () => {
    // El feed se titula «Últimas brechas» y lo leen clientes que no miran nada
    // más del sitio: una interrupción ahí adentro se lee como una brecha.
    assert.match(feed, /BRECHAS\.slice/);
    assert.ok(!feed.includes('INTERRUPCIONES'), 'el feed trae interrupciones');
  });
});

describe('la tarjeta social de una interrupción', () => {
  it('dice qué es y no lleva nivel', () => {
    const tarjeta = tarjetaDeInterrupcion(interrupcion());
    assert.deepEqual(tarjeta.chips, ['Interrupción de servicio', 'Confirmado']);
    for (const chip of tarjeta.chips) {
      assert.doesNotMatch(chip, /riesgo/i);
    }
  });

  it('se dibuja desde un directorio que no dice «brecha»', () => {
    const ruta = readFileSync('src/pages/og/interrupcion/[file].png.ts', 'utf8');
    assert.match(ruta, /SITIO_INTERRUPCION/);
    assert.match(ruta, /INTERRUPCIONES/);
    assert.match(
      readFileSync('src/lib/tarjeta.ts', 'utf8'),
      /OG_DIR_INTERRUPCION = '\/og\/interrupcion'/,
    );
  });
});
