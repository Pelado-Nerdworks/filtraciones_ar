/**
 * Tests of the view model: the risk mapping brechas.es paints with, the order
 * of the listings, the dates and the monogram.
 *
 * The risk mapping is the one thing a redesign could silently break: the bars
 * are coloured by `level0`–`level3`, so if `r4` ever stopped being `level0` the
 * worst cases would be painted as the mildest and nothing else would complain.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  BRECHAS,
  RIESGOS,
  RISK_LABEL,
  anio,
  brechaPath,
  cobertura,
  fecha,
  masGraves,
  monograma,
  nivelRiesgo,
  porRiesgo,
} from '../src/lib/registro.ts';

describe('riesgo', () => {
  it('mapea cada nivel al que pinta brechas.es, del peor al más leve', () => {
    assert.equal(nivelRiesgo('r4'), 0);
    assert.equal(nivelRiesgo('r3'), 1);
    assert.equal(nivelRiesgo('r2'), 2);
    assert.equal(nivelRiesgo('r1'), 3);
  });

  it('usa las etiquetas del registro, no otras inventadas acá', () => {
    assert.equal(RISK_LABEL.r4, 'Muy alto');
    assert.equal(RISK_LABEL.r3, 'Alto');
    assert.equal(RISK_LABEL.r2, 'Medio');
    assert.equal(RISK_LABEL.r1, 'Bajo');
  });

  it('lista los niveles de peor a mejor y sin huecos', () => {
    assert.deepEqual([...RIESGOS], ['r4', 'r3', 'r2', 'r1']);
    assert.deepEqual(
      RIESGOS.map((riesgo) => nivelRiesgo(riesgo)),
      [0, 1, 2, 3],
    );
  });
});

describe('el registro', () => {
  it('trae los casos del snapshot, sin repetidos', () => {
    assert.ok(BRECHAS.length > 0);
    assert.equal(new Set(BRECHAS.map((brecha) => brecha.id)).size, BRECHAS.length);
  });

  it('va de la más nueva a la más vieja', () => {
    const fechas = BRECHAS.map((brecha) => brecha.date);
    assert.deepEqual(fechas, [...fechas].sort().reverse());
  });

  it('enlaza cada ficha por el id del registro', () => {
    for (const brecha of BRECHAS) {
      assert.equal(brechaPath(brecha), `/brecha/${brecha.id}/`);
    }
  });

  it('cubre del caso más viejo al más nuevo', () => {
    const { primera, ultima } = cobertura();
    assert.ok(primera <= ultima);
    assert.equal(ultima, BRECHAS[0]?.date);
  });
});

describe('las más graves', () => {
  it('devuelve la cantidad pedida, por riesgo y después por fecha', () => {
    const graves = masGraves(BRECHAS, 4);
    assert.equal(graves.length, 4);
    const pesos = graves.map((brecha) => nivelRiesgo(brecha.risk));
    assert.deepEqual(pesos, [...pesos].sort((a, b) => a - b));
  });

  it('no inventa casos cuando el registro tiene menos de los pedidos', () => {
    // Sin los desmentidos, que la tira no destaca: ver jerarquia.test.ts.
    const dos = BRECHAS.filter((brecha) => brecha.verification !== 'denied').slice(0, 2);
    assert.equal(masGraves(dos, 5).length, 2);
  });

  it('ordena por riesgo sin perder ni duplicar ninguna', () => {
    const ordenadas = porRiesgo(BRECHAS);
    assert.equal(ordenadas.length, BRECHAS.length);
    assert.deepEqual(
      new Set(ordenadas.map((brecha) => brecha.id)),
      new Set(BRECHAS.map((brecha) => brecha.id)),
    );
  });
});

describe('fechas', () => {
  it('no corre el día por la zona horaria', () => {
    assert.match(fecha('2024-01-01'), /^1 de enero de 2024$/);
    assert.equal(anio('2024-01-01'), 2024);
  });
});

describe('monograma', () => {
  it('toma las iniciales de la organización', () => {
    assert.equal(monograma('Aerolíneas Argentinas'), 'AA');
    assert.equal(monograma('PAMI (INSSJP)'), 'PA');
    assert.equal(monograma('Renaper'), 'RE');
  });

  it('da dos caracteres para cada organización del registro', () => {
    for (const brecha of BRECHAS) {
      assert.equal(monograma(brecha.organization).length, 2, brecha.organization);
    }
  });
});
