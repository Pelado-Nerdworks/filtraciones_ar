/**
 * Las tarjetas sociales: la de marca, que lleva toda página sin la suya, y la
 * que el build dibuja para cada ficha.
 *
 * X, WhatsApp y las demás redes no generan nada: leen el `og:image` del HTML y
 * muestran ese archivo. Así que hay tres cosas distintas que pueden romperse
 * por separado, y las tres se miran acá: que la etiqueta nombre el archivo que
 * nombra el registro, que ese archivo se haya emitido, y que tenga tinta
 * encima — una máquina de build sin tipografía serif igual emite un PNG de
 * 1200×630, en blanco.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { sep } from 'node:path';

import {
  BRECHAS,
  INTERRUPCIONES,
  brechaPath,
  interrupcionPath,
} from '../src/lib/registro.ts';
import { BRAND, SITE_ORIGIN } from '../src/lib/seo.ts';
import {
  OG_DIR,
  OG_DIR_INTERRUPCION,
  TEMA,
  huellaDeTarjeta,
  sitioDeInterrupciones,
  sitioDeTarjetas,
  tarjetaDeBrecha,
  tarjetaDeInterrupcion,
  tarjetaPath,
  textoAlternativo,
} from '../src/lib/tarjeta.ts';
import { drawCard } from '../src/registro-ar/lib/og-draw.ts';

/** La tarjeta de marca, versionada en `public/`. */
const MARCA_URL = `${SITE_ORIGIN}/registro.png`;

const layout = readFileSync('src/components/Layout.astro', 'utf8');
const huella = readFileSync('public/huella.svg', 'utf8');

/**
 * El mismo `CardSite` que usa el build. `src/lib/tarjeta-sitio.ts` no se puede
 * importar acá: lee la huella con el `?raw` de Vite, que solo resuelve adentro
 * de un build. Así que se rearma con el archivo del disco.
 */
const SITIO = sitioDeTarjetas(huella);

/** El mismo dibujo en el directorio de las interrupciones. */
const SITIO_INTERRUPCION = sitioDeInterrupciones(SITIO);

/** Las rutas de `readdirSync`, sin el separador de esta plataforma. */
function paginasDe(dir: string): readonly string[] {
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .map((entrada) => entrada.split(sep).join('/'))
    .filter((entrada) => entrada.endsWith('.html'));
}

/** Ancho y alto del chunk IHDR de un PNG, sin ninguna librería de imágenes. */
function tamañoPng(ruta: string): { width: number; height: number } {
  const bytes = readFileSync(ruta);
  const firma = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.ok(bytes.subarray(0, 8).equals(firma), `${ruta} no es un PNG`);
  assert.equal(bytes.subarray(12, 16).toString('ascii'), 'IHDR', `${ruta} no tiene IHDR`);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

describe('la tarjeta de marca', () => {
  it('se publica como PNG de 1200×630', () => {
    assert.ok(existsSync('public/registro.png'), 'falta public/registro.png');
    assert.deepEqual(tamañoPng('public/registro.png'), { width: 1200, height: 630 });
  });
});

describe('el armazón', () => {
  it('declara og:image con la URL absoluta de la tarjeta de la página', () => {
    // Armada desde el origen configurado, no a mano: lo que sale de ahí se
    // comprueba contra el HTML real más abajo.
    assert.match(layout, /const ogImage = new URL\([\s\S]*?SITE_ORIGIN\)\.href/);
    assert.match(layout, /<meta property="og:image" content=\{ogImage\} \/>/);
    assert.match(layout, /<meta property="og:image:alt" content=\{ogAlt\} \/>/);
  });

  it('le pide a X la tarjeta grande y le da la misma imagen', () => {
    assert.match(layout, /<meta name="twitter:card" content="summary_large_image" \/>/);
    assert.match(layout, /<meta name="twitter:image" content=\{ogImage\} \/>/);
  });
});

describe('la tarjeta de una ficha', () => {
  it('lleva la marca de este sitio y no la del registro de origen', () => {
    for (const brecha of BRECHAS) {
      assert.equal(tarjetaDeBrecha(brecha).brand, BRAND);
    }
  });

  it('vive bajo /og/brecha/ y se llama como su propio contenido', () => {
    for (const brecha of BRECHAS) {
      const ruta = tarjetaPath(brecha.id, tarjetaDeBrecha(brecha), SITIO);
      assert.match(ruta, new RegExp(`^${OG_DIR}/${brecha.id}\\.[0-9a-f]{10}\\.png$`));
    }
  });

  it('cambia de nombre cuando cambia lo que dice', () => {
    const brecha = BRECHAS[0]!;
    const tarjeta = tarjetaDeBrecha(brecha);
    const otra = { ...tarjeta, title: `${tarjeta.title} (corregido)` };
    assert.notEqual(tarjetaPath(brecha.id, tarjeta, SITIO), tarjetaPath(brecha.id, otra, SITIO));
  });

  it('cambia de nombre cuando cambia el dibujo, aunque no cambie lo que dice', () => {
    // Las tarjetas se sirven inmutables por un año: una repintada con el nombre
    // viejo no le llega nunca a quien ya tiene la anterior en su red.
    const brecha = BRECHAS[0]!;
    const tarjeta = tarjetaDeBrecha(brecha);
    const repintado = { ...SITIO, look: sitioDeTarjetas(huella.replace('M7 36v-3', 'M7 37v-3')).look };
    assert.notEqual(repintado.look, SITIO.look);
    assert.notEqual(tarjetaPath(brecha.id, tarjeta, repintado), tarjetaPath(brecha.id, tarjeta, SITIO));
  });

  it('usa el directorio que publica el sitio', () => {
    assert.equal(SITIO.dir, OG_DIR);
    assert.match(readFileSync('src/lib/tarjeta-sitio.ts', 'utf8'), /sitioDeTarjetas\(huella\)/);
  });

  it('describe en el texto alternativo lo mismo que dibuja', () => {
    const tarjeta = tarjetaDeBrecha(BRECHAS[0]!);
    const alt = textoAlternativo(tarjeta);
    for (const parte of [tarjeta.kicker, tarjeta.title, tarjeta.sub, ...tarjeta.chips]) {
      assert.ok(alt.includes(parte), `el alt no dice «${parte}»`);
    }
  });
});

describe('el dibujo', () => {
  const svg = drawCard(tarjetaDeBrecha(BRECHAS[0]!), huellaDeTarjeta(huella), TEMA);

  it('mide 1200×630 y usa los colores de este sitio', () => {
    assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"'));
    assert.ok(svg.includes(TEMA.paper), 'falta el papel del sitio');
    assert.ok(svg.includes(TEMA.accent), 'falta el azul de la marca');
  });

  it('deja la huella sin su hoja de estilos ni sus clases', () => {
    // El archivo se pinta con clases y una regla de `prefers-color-scheme`:
    // dentro de una imagen suelta no hay tema que consultar, así que los
    // colores tienen que estar escritos.
    assert.ok(!svg.includes('<style'), 'el CSS de la huella no va en la tarjeta');
    assert.ok(!svg.includes('class="'), 'quedó una clase sin color propio');
    assert.ok(svg.includes('#15558b'), 'falta la placa de la huella');
  });

  it('escribe el dominio, no el del registro de origen', () => {
    assert.ok(svg.includes(BRAND));
    assert.ok(!svg.includes('filtraciones.ar'));
  });
});

/*
 * El sitio construido. Estas comprobaciones solo corren con un build en disco:
 * leen el HTML que recibiría un navegador.
 */
const construido = existsSync('dist/index.html');

describe('el sitio construido', { skip: construido ? false : 'corré npm run build antes' }, () => {
  it('apunta cada página indexable a una URL absoluta que existe', () => {
    const paginas = paginasDe('dist').filter((entrada) => entrada !== '404.html');
    assert.ok(paginas.length > 0, 'el build no emitió ninguna página');
    for (const pagina of paginas) {
      const html = readFileSync(`dist/${pagina}`, 'utf8');
      const imagen = html.match(/<meta property="og:image" content="([^"]+)">/);
      assert.ok(imagen, `${pagina} no tiene og:image`);
      assert.ok(imagen[1]!.startsWith(`${SITE_ORIGIN}/`), `${pagina}: ${imagen[1]}`);
      assert.ok(
        html.includes(`<meta name="twitter:image" content="${imagen[1]}">`),
        `${pagina} le muestra a X otra imagen`,
      );
      assert.ok(
        existsSync(`dist${imagen[1]!.slice(SITE_ORIGIN.length)}`),
        `${pagina} apunta a un archivo que el build no emitió: ${imagen[1]}`,
      );
    }
  });

  it('le da la tarjeta de marca a toda página que no sea una ficha', () => {
    const paginas = paginasDe('dist').filter(
      (entrada) =>
        entrada !== '404.html' &&
        !entrada.startsWith('brecha/') &&
        !entrada.startsWith('interrupcion/'),
    );
    assert.ok(paginas.length > 0);
    for (const pagina of paginas) {
      const html = readFileSync(`dist/${pagina}`, 'utf8');
      assert.ok(
        html.includes(`<meta property="og:image" content="${MARCA_URL}">`),
        `${pagina} tendría que caer en la tarjeta de marca`,
      );
    }
  });

  it('le da a cada ficha la tarjeta que nombra su propio registro', () => {
    for (const brecha of BRECHAS) {
      const html = readFileSync(`dist${brechaPath(brecha)}index.html`, 'utf8');
      const esperada = tarjetaPath(brecha.id, tarjetaDeBrecha(brecha), SITIO);
      assert.ok(
        html.includes(`<meta property="og:image" content="${SITE_ORIGIN}${esperada}">`),
        `${brecha.id} no apunta a ${esperada}`,
      );
      assert.deepEqual(tamañoPng(`dist${esperada}`), { width: 1200, height: 630 });
    }
  });

  it('le da a cada interrupción su tarjeta, desde su propio directorio', () => {
    for (const interrupcion of INTERRUPCIONES) {
      const html = readFileSync(`dist${interrupcionPath(interrupcion)}index.html`, 'utf8');
      const esperada = tarjetaPath(
        interrupcion.id,
        tarjetaDeInterrupcion(interrupcion),
        SITIO_INTERRUPCION,
      );
      assert.ok(
        esperada.startsWith(`${OG_DIR_INTERRUPCION}/`),
        `la tarjeta de ${interrupcion.id} sale de ${esperada}`,
      );
      assert.ok(
        html.includes(`<meta property="og:image" content="${SITE_ORIGIN}${esperada}">`),
        `${interrupcion.id} no apunta a ${esperada}`,
      );
      assert.deepEqual(tamañoPng(`dist${esperada}`), { width: 1200, height: 630 });
    }
  });

  it('dibuja tinta en cada tarjeta, no una hoja en blanco', async () => {
    const { default: sharp } = await import('sharp');
    for (const brecha of BRECHAS) {
      const ruta = `dist${tarjetaPath(brecha.id, tarjetaDeBrecha(brecha), SITIO)}`;
      const { channels } = await sharp(ruta).stats();
      // Solo los canales de color: una tarjeta opaca tiene un canal alfa cuyo
      // mínimo es 255, y eso taparía una hoja vacía.
      const masOscuro = Math.max(...channels.slice(0, 3).map((canal) => canal.min));
      assert.ok(masOscuro < 60, `${brecha.id} parece en blanco: píxel más oscuro ${masOscuro}`);
    }
  });

  it('le deja al 404 la tarjeta de marca, y el noindex puesto', () => {
    // La página de error no describe ningún caso: lo que tiene que mostrar
    // quien comparta su enlace es el sitio, no una ficha.
    const html = readFileSync('dist/404.html', 'utf8');
    assert.ok(html.includes(`<meta property="og:image" content="${MARCA_URL}">`));
    assert.ok(html.includes('<meta name="robots" content="noindex, follow">'));
  });
});
