/**
 * La portada muestra solo las últimas diez brechas, así que su buscador no filtra
 * en el sitio: lleva al listado completo con la consulta puesta.
 *
 * Sin este script el formulario igual funciona (es un GET a `/brechas/`, con su
 * botón «Aplicar» para quien no tenga JavaScript). Lo que agrega es enviarlo al
 * cambiar un desplegable y el atajo «/» para ir al buscador.
 */

/**
 * La misma regla que `looksLikeIdNumber` en `registro-ar/lib/data-search.ts`,
 * copiada porque este paquete no depende de nada. Un test compara los cuerpos.
 */
function looksLikeIdNumber(value: string): boolean {
  const digitsOnly = value.replace(/[\s.\-/]/g, '');
  return /^\d{6,}$/.test(digitsOnly);
}

const formulario = document.querySelector<HTMLFormElement>('#buscador');
const buscar = document.querySelector<HTMLInputElement>('#buscar');
const borrar = document.querySelector<HTMLButtonElement>('#borrar');
const limpiar = document.querySelector<HTMLButtonElement>('#limpiar');
const avisoNumero = document.querySelector<HTMLElement>('[data-aviso-id]');

const SELECTS = ['#year', '#estado', '#risk', '#sector'];

/**
 * Un número de documento no se manda al listado: viajaría en la URL de la
 * página siguiente, y este sitio no consulta ni guarda esos números. En su
 * lugar se explica acá, sin perder lo que el lector haya tipeado.
 */
function esConsultaDeDocumento(): boolean {
  const pidioUnNumero = looksLikeIdNumber(buscar?.value ?? '');
  if (avisoNumero) avisoNumero.hidden = !pidioUnNumero;
  return pidioUnNumero;
}

formulario?.addEventListener('submit', (evento) => {
  if (esConsultaDeDocumento()) evento.preventDefault();
});

buscar?.addEventListener('input', () => {
  if (avisoNumero && !avisoNumero.hidden) esConsultaDeDocumento();
});

for (const id of SELECTS) {
  document.querySelector<HTMLSelectElement>(id)?.addEventListener('change', () => {
    // Los demás filtros no dicen nada de nadie: se comparten igual, con el
    // buscador vacío si lo que había era un número.
    if (esConsultaDeDocumento() && buscar) buscar.value = '';
    formulario?.requestSubmit();
  });
}

borrar?.addEventListener('click', () => {
  if (!buscar) return;
  buscar.value = '';
  buscar.focus();
  if (avisoNumero) avisoNumero.hidden = true;
});

limpiar?.addEventListener('click', () => {
  for (const id of SELECTS) {
    const select = document.querySelector<HTMLSelectElement>(id);
    if (select) select.value = '';
  }
  if (buscar) buscar.value = '';
  if (avisoNumero) avisoNumero.hidden = true;
});

document.addEventListener('keydown', (evento) => {
  if (evento.key !== '/' || evento.metaKey || evento.ctrlKey || evento.altKey) return;
  const activo = document.activeElement;
  if (activo instanceof HTMLInputElement || activo instanceof HTMLTextAreaElement) return;
  if (!buscar) return;
  evento.preventDefault();
  buscar.focus();
  buscar.select();
});

/** Marca el archivo como módulo: los dos scripts declaran los mismos nombres. */
export {};
