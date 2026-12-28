/**
 * Genera la imagen de Open Graph (public/registro.png, 1200x630).
 *
 * Se corre a mano cuando cambie la marca o el lema (`node tools/og-image.mjs`),
 * no en cada build: el PNG queda versionado para que el sitio sea estático de
 * verdad y no haga falta sharp para publicarlo. El dibujo es la huella de
 * brechas.es (MIT) y el texto es el lema del sitio, sin cifras: una cifra en una
 * imagen envejece mal y acá nada se escribe a mano dos veces.
 */

import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = resolve(aqui, '../public/registro.png');

const huella = await readFile(resolve(aqui, '../public/huella.svg'), 'utf8');
/** El contenido de la huella, sin su etiqueta `svg` exterior. */
const trazos = huella
  .replace(/^[\s\S]*?>/, '')
  .replace(/<\/svg>\s*$/, '')
  // La imagen va sobre papel claro siempre: fuera el CSS del archivo (que cambia con el tema del
  // sistema) y los colores escritos a mano. La placa celeste honda viene en el propio dibujo, así
  // que las líneas de dentro van blancas y el disco con el dorado del Sol de Mayo.
  .replace(/<style>[\s\S]*?<\/style>/, '')
  .replace(/class="placa"/g, 'fill="#15558b" stroke="none"')
  .replace(/class="linea"/g, 'stroke="#ffffff"')
  .replace(/class="sol"/g, 'stroke="#f6b40e"');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#faf8f5"/>
  <rect x="0" y="0" width="1200" height="12" fill="#1f6fb2"/>
  <g transform="translate(96 150) scale(3.1)" fill="none" stroke="#74acdf" stroke-linecap="round" stroke-linejoin="round" stroke-width="3.6">
    ${trazos}
  </g>
  <text x="372" y="250" font-family="Georgia, serif" font-size="78" font-weight="700" fill="#161310">brechasar.com</text>
  <text x="372" y="328" font-family="Georgia, serif" font-size="33" fill="#3d3833">Registro público de brechas de seguridad</text>
  <text x="372" y="376" font-family="Georgia, serif" font-size="33" fill="#3d3833">y exposición de datos personales en Argentina</text>
  <text x="372" y="462" font-family="Georgia, serif" font-size="27" fill="#6b635a">Casos documentados, con sus fuentes públicas</text>
  <rect x="96" y="536" width="1008" height="2" fill="#e2dcd3"/>
  <text x="96" y="586" font-family="Georgia, serif" font-size="25" fill="#6b635a">Edición argentina basada en brechas.es · Datos del registro de filtraciones.ar</text>
</svg>`;

await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(destino);
console.log(`Imagen OG escrita en ${destino}`);
