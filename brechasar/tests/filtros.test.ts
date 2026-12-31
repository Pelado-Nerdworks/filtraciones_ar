/**
 * Tests of the listing filters, including the one rule that matters most for
 * what this site promises: typing a document number finds nothing, on purpose,
 * and the page has to say why instead of showing an empty table.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';

import {
  BRECHAS,
  isVerificationGroup,
  nivelRiesgo,
  VERIFICATION_GROUPS,
  verificationGroupOf,
} from '../src/lib/registro.ts';
import {
  consulta,
  filtrar,
  foldForSearch,
  looksLikeIdNumber,
  ordenar,
} from '../src/lib/filtros.ts';

describe('filtrar', () => {
  it('sin filtros devuelve todo el registro', () => {
    assert.equal(filtrar(BRECHAS, {}).length, BRECHAS.length);
  });

  it('filtra por año, riesgo y sector', () => {
    const brecha = BRECHAS[0]!;
    const porAnio = filtrar(BRECHAS, { anio: brecha.date.slice(0, 4) });
    assert.ok(porAnio.every((otra) => otra.date.startsWith(brecha.date.slice(0, 4))));
    assert.ok(porAnio.some((otra) => otra.id === brecha.id));

    const porRiesgo = filtrar(BRECHAS, { riesgo: brecha.risk });
    assert.ok(porRiesgo.every((otra) => otra.risk === brecha.risk));

    const porSector = filtrar(BRECHAS, { sector: brecha.sector });
    assert.ok(porSector.every((otra) => otra.sector === brecha.sector));
  });

  it('busca por organización sin acentos ni mayúsculas', () => {
    const brecha = BRECHAS[0]!;
    const encontradas = filtrar(BRECHAS, { q: foldForSearch(brecha.organization) });
    assert.ok(encontradas.some((otra) => otra.id === brecha.id));
  });

  it('no encuentra nada con un número de documento', () => {
    // Número inventado: el registro no guarda ninguno, y este test tampoco.
    for (const numero of ['12345678', '20-12345678-3', '20123456783']) {
      assert.ok(looksLikeIdNumber(numero), numero);
      assert.equal(filtrar(BRECHAS, { q: numero }).length, 0, numero);
    }
  });

  it('no confunde un año ni un nombre con un documento', () => {
    assert.equal(looksLikeIdNumber('2024'), false);
    assert.equal(looksLikeIdNumber('renaper'), false);
  });
});

describe('el estado de verificación', () => {
  // El censo no se congela acá: el registro con el que se construye el sitio
  // viene del panel, así que un número escrito en el test sólo diría cuándo se
  // escribió. Lo que sí se exige es que los grupos repartan el registro entero.
  it('manda cada estado al grupo que lo declara', () => {
    // Contar no alcanzaría: sumar un grupo por ficha da el total del registro
    // aunque el estado haya caído en el grupo equivocado. Lo que se compara es
    // el grupo devuelto contra el grupo que declara ese estado, que es la
    // tabla del selector y no un censo.
    for (const grupo of VERIFICATION_GROUPS) {
      for (const estado of grupo.states) {
        assert.equal(verificationGroupOf(estado), grupo.value, estado);
      }
    }
    assert.ok(BRECHAS.length > 0, 'el registro no puede estar vacío');
    for (const brecha of BRECHAS) {
      const grupo = verificationGroupOf(brecha.verification);
      assert.ok(isVerificationGroup(grupo), `${brecha.verification} → ${grupo}`);
    }
  });

  it('cubre cada estado una sola vez', () => {
    const estados = VERIFICATION_GROUPS.flatMap((grupo) => [...grupo.states]);
    assert.equal(estados.length, new Set(estados).size);
    for (const brecha of BRECHAS) {
      assert.ok(estados.includes(brecha.verification), brecha.verification);
    }
  });

  it('filtra por grupo y no por estado suelto', () => {
    for (const grupo of VERIFICATION_GROUPS) {
      const filtradas = filtrar(BRECHAS, { estado: grupo.value });
      assert.ok(filtradas.every((brecha) => grupo.states.includes(brecha.verification)));
      assert.equal(
        filtradas.length,
        BRECHAS.filter((brecha) => grupo.states.includes(brecha.verification)).length,
      );
    }
    assert.equal(isVerificationGroup('r4'), false);
  });

  it('se combina con los demás filtros sin pisarlos', () => {
    const anio = BRECHAS[0]!.date.slice(0, 4);
    const combinadas = filtrar(BRECHAS, { anio, estado: 'confirmados' });
    assert.ok(
      combinadas.every(
        (brecha) =>
          brecha.date.startsWith(anio) && verificationGroupOf(brecha.verification) === 'confirmados',
      ),
    );
  });

  it('viaja en la URL junto al resto', () => {
    assert.equal(consulta({ estado: 'desmentidos' }), '?estado=desmentidos');
    assert.equal(
      consulta({ anio: '2026', estado: 'confirmados', riesgo: 'r4' }),
      '?anio=2026&estado=confirmados&riesgo=r4',
    );
  });

  it('está en el buscador y en las filas', () => {
    const buscador = readFileSync('src/components/Buscador.astro', 'utf8');
    const filas = readFileSync('src/components/Filas.astro', 'utf8');
    const script = readFileSync('src/scripts/registro.ts', 'utf8');
    assert.match(buscador, /aria-label="Estado de verificación"/);
    assert.match(buscador, /<option value="">Todos los estados<\/option>/);
    assert.match(filas, /data-estado=\{verificationGroupOf\(brecha\.verification\)\}/);
    assert.match(script, /fila\.dataset\['estado'\]/);
  });
});

describe('ordenar', () => {
  it('por reciente deja las más nuevas primero', () => {
    const fechas = ordenar(BRECHAS, 'reciente').map((brecha) => brecha.date);
    assert.deepEqual(fechas, [...fechas].sort().reverse());
  });

  it('por mayor riesgo deja las más graves primero', () => {
    const niveles = ordenar(BRECHAS, 'mayor-riesgo').map((brecha) => nivelRiesgo(brecha.risk));
    assert.deepEqual(niveles, [...niveles].sort((a, b) => a - b));
  });

  it('no pierde ni duplica casos', () => {
    for (const orden of ['reciente', 'mayor-riesgo'] as const) {
      const ids = ordenar(BRECHAS, orden).map((brecha) => brecha.id);
      assert.equal(new Set(ids).size, BRECHAS.length);
    }
  });
});

describe('consulta', () => {
  it('solo escribe los filtros que están puestos', () => {
    assert.equal(consulta({}), '');
    assert.equal(consulta({ q: 'renaper' }), '?q=renaper');
    assert.equal(consulta({ riesgo: 'r4', orden: 'mayor-riesgo' }), '?riesgo=r4&orden=mayor-riesgo');
  });
});

describe('el filtrado del navegador', () => {
  // Las páginas filtran en el cliente con una copia de estas funciones, porque
  // el script no puede importar del servidor. Si una copia se corrige y la otra
  // no, el buscador de la página deja de coincidir con el del build, así que
  // este test compara los cuerpos carácter por carácter.
  const cuerpo = (fuente: string, nombre: string): string => {
    const texto = readFileSync(fuente, 'utf8');
    const desde = texto.indexOf(nombre);
    assert.notEqual(desde, -1, `${nombre} no está en ${fuente}`);
    const abre = texto.indexOf('{', desde);
    let nivel = 0;
    for (let i = abre; i < texto.length; i++) {
      if (texto[i] === '{') nivel += 1;
      if (texto[i] === '}') {
        nivel -= 1;
        if (nivel === 0) return texto.slice(abre, i + 1);
      }
    }
    throw new Error(`No se cerró el cuerpo de ${nombre} en ${fuente}`);
  };

  it('tiene la misma función looksLikeIdNumber que el registro', () => {
    assert.equal(
      cuerpo('src/scripts/registro.ts', 'function looksLikeIdNumber'),
      cuerpo('src/registro-ar/lib/data-search.ts', 'function looksLikeIdNumber'),
    );
  });

  it('la portada usa la misma regla de documento que el registro', () => {
    assert.equal(
      cuerpo('src/scripts/portada.ts', 'function looksLikeIdNumber'),
      cuerpo('src/registro-ar/lib/data-search.ts', 'function looksLikeIdNumber'),
    );
  });

  it('no deja un número de documento en la URL compartida', () => {
    const registro = readFileSync('src/scripts/registro.ts', 'utf8');
    const portada = readFileSync('src/scripts/portada.ts', 'utf8');
    const index = readFileSync('src/pages/index.astro', 'utf8');
    assert.match(registro, /if \(buscar\?\.value && !pidioUnNumero\) parametros\.set\('q'/);
    assert.match(portada, /if \(esConsultaDeDocumento\(\)\) evento\.preventDefault\(\)/);
    assert.match(index, /data-aviso-id/);
  });

  it('muestra el aviso de documento mientras se escribe en la portada', () => {
    const portada = readFileSync('src/scripts/portada.ts', 'utf8');
    assert.match(portada, /buscar\?\.addEventListener\('input', esConsultaDeDocumento\)/);
  });

  it('los filtros del celular están en el flujo de la página', () => {
    const css = readFileSync('src/styles/registro.css', 'utf8');
    const movil = css.slice(css.indexOf('@media (max-width: 760px)'));
    // El cajón modal que nadie podía abrir ya no está: ni la clase que lo
    // mostraba ni la regla que escondía los desplegables.
    assert.doesNotMatch(movil, /#filtros\.abierto \{/);
    assert.doesNotMatch(movil, /#filtros \.selects \{\s*display: none/);
    assert.match(movil, /#filtros \.selects \{\s*display: grid/);
  });

  it('en pantallas angostas los cuatro desplegables van en una sola columna', () => {
    const css = readFileSync('src/styles/registro.css', 'utf8');
    const angosto = css.slice(css.indexOf('@media (max-width: 480px)'));
    // El selector lleva el id porque la regla de dos columnas de 760px
    // también lo lleva: sin eso gana la de arriba y quedan a mitad de ancho.
    assert.match(
      angosto,
      /#filtros \.selects,\s*\.selects \{\s*grid-template-columns: 1fr;/,
    );
  });

  it('tiene la misma función foldForSearch que el registro', () => {
    assert.equal(
      cuerpo('src/scripts/registro.ts', 'function foldForSearch'),
      cuerpo('src/registro-ar/lib/stats.ts', 'function foldForSearch'),
    );
  });
});
