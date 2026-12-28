/**
 * Genera los iconos de la pestaña y de la app (public/icon-192.png, public/icon-512.png y
 * public/favicon.ico) a partir de public/icon.svg.
 *
 * Se corre a mano cuando cambie la marca (`node tools/iconos.mjs`), igual que la imagen OG: los
 * archivos quedan versionados para que publicar el sitio no necesite sharp. El dibujo va sobre la
 * placa celeste honda del archivo, que ya le da al icono su propio fondo —un icono transparente se
 * pierde en la pestaña— y deja las líneas interiores en blanco y el disco en dorado. Lo que queda
 * fuera de las esquinas redondeadas se aplana sobre blanco, el tercer color de la bandera.
 */

import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const aqui = dirname(fileURLToPath(import.meta.url));
const publico = resolve(aqui, '../public');

const icono = await readFile(resolve(publico, 'icon.svg'), 'utf8');
/** Sin el CSS del archivo, que oscurece o aclara los trazos según el tema del sistema. */
const plano = icono
  .replace(/<style>[\s\S]*?<\/style>/, '')
  .replace(/class="placa"/g, 'fill="#15558b" stroke="none"')
  .replace(/class="linea"/g, 'stroke="#ffffff"')
  .replace(/class="sol"/g, 'stroke="#f6b40e"');

/** Un .ico de un solo tamaño es una cabecera de 22 bytes más el PNG tal cual. */
function ico(png, lado) {
  const cabecera = Buffer.alloc(22);
  cabecera.writeUInt16LE(0, 0); // reservado
  cabecera.writeUInt16LE(1, 2); // tipo: icono
  cabecera.writeUInt16LE(1, 4); // una imagen
  cabecera.writeUInt8(lado, 6);
  cabecera.writeUInt8(lado, 7);
  cabecera.writeUInt16LE(1, 10); // planos
  cabecera.writeUInt16LE(32, 12); // bits por pixel
  cabecera.writeUInt32LE(png.length, 14);
  cabecera.writeUInt32LE(22, 18); // dónde empieza el PNG
  return Buffer.concat([cabecera, png]);
}

/** Rasteriza el SVG al tamaño pedido, sobre blanco y sin transparencia. */
function pintar(svg, lado) {
  return sharp(Buffer.from(svg), { density: (lado / 38) * 72 })
    .resize(lado, lado, { fit: 'contain', background: '#ffffff' })
    .flatten({ background: '#ffffff' })
    .png({ compressionLevel: 9, palette: true })
    .toBuffer();
}

for (const lado of [192, 512]) {
  await writeFile(resolve(publico, `icon-${lado}.png`), await pintar(plano, lado));
}
await writeFile(resolve(publico, 'favicon.ico'), ico(await pintar(plano, 32), 32));
console.log('Iconos escritos: icon-192.png, icon-512.png y favicon.ico.');
