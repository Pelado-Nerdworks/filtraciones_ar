/**
 * Filtrado del listado en el navegador.
 *
 * Mejora progresiva: las páginas son estáticas y ya llegan filtradas desde la
 * consulta de la URL, y el formulario funciona sin este script (recarga
 * `/brechas/`). Lo que agrega es filtrar sin recargar y dejar la URL compartible.
 *
 * Nunca vuelve a construir el listado: las filas están en el HTML y solo se
 * esconden con `hidden`, así que la marca, el contenido y el recuento salen del
 * mismo sitio corra o no el script.
 */

/** El mismo plegado que `registro-ar/lib/stats.ts`, copiado para que este paquete no dependa de nada. */
function foldForSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

/**
 * La misma regla que `looksLikeIdNumber` en `registro-ar/lib/data-search.ts`,
 * copiada por el mismo motivo que el plegado de arriba. Un test compara los dos
 * cuerpos carácter por carácter, así que no pueden separarse.
 */
function looksLikeIdNumber(value: string): boolean {
  const digitsOnly = value.replace(/[\s.\-/]/g, '');
  return /^\d{6,}$/.test(digitsOnly);
}

const lista = document.querySelector<HTMLElement>('#brechas');
const buscar = document.querySelector<HTMLInputElement>('#buscar');
const borrar = document.querySelector<HTMLButtonElement>('#borrar');
const limpiar = document.querySelector<HTMLButtonElement>('#limpiar');
const anio = document.querySelector<HTMLSelectElement>('#year');
const estado = document.querySelector<HTMLSelectElement>('#estado');
const riesgo = document.querySelector<HTMLSelectElement>('#risk');
const sector = document.querySelector<HTMLSelectElement>('#sector');
const cuenta = document.querySelector<HTMLElement>('[data-cuenta]');
const vacio = document.querySelector<HTMLElement>('[data-empty]');
const vacioNumero = document.querySelector<HTMLElement>('[data-empty-id]');
const ordenes = [...document.querySelectorAll<HTMLAnchorElement>('[data-orden]')];
const filas = lista ? [...lista.querySelectorAll<HTMLAnchorElement>('.row')] : [];

/** Orden original del HTML: el más reciente primero. */
const porFecha = [...filas];
/** Peor riesgo primero y, dentro de cada nivel, el más reciente. */
const pesos: Record<string, number> = { r4: 4, r3: 3, r2: 2, r1: 1 };
const porRiesgo = [...filas].sort((a, b) => {
  const pesoA = pesos[a.dataset['riesgo'] ?? ''] ?? 0;
  const pesoB = pesos[b.dataset['riesgo'] ?? ''] ?? 0;
  if (pesoA !== pesoB) return pesoB - pesoA;
  return porFecha.indexOf(a) - porFecha.indexOf(b);
});

/**
 * El estado llega en la URL. La página es estática, así que el HTML siempre trae
 * las 22 filas (eso es lo que se ve sin JavaScript) y es acá donde se aplican los
 * filtros compartidos en un enlace.
 */
const consultaInicial = new URLSearchParams(location.search);
if (buscar) buscar.value = consultaInicial.get('q') ?? '';
// Un valor desconocido en la URL (editada a mano, o de una versión vieja del
// sitio) se ignora y el filtro queda en «todos», nunca deja el listado vacío.
for (const [clave, select] of [
  ['anio', anio],
  ['estado', estado],
  ['riesgo', riesgo],
  ['sector', sector],
] as const) {
  const valor = consultaInicial.get(clave) ?? '';
  if (select && [...select.options].some((opcion) => opcion.value === valor)) {
    select.value = valor;
  }
}

let orden = consultaInicial.get('orden') === 'mayor-riesgo' ? 'mayor-riesgo' : 'reciente';
for (const enlace of ordenes) {
  const elegido = (enlace.dataset['orden'] ?? '') === orden;
  enlace.classList.toggle('activo', elegido);
  if (elegido) enlace.setAttribute('aria-current', 'true');
  else enlace.removeAttribute('aria-current');
}

function aplicar(): void {
  const texto = foldForSearch(buscar?.value ?? '');
  const año = anio?.value ?? '';
  const verificacion = estado?.value ?? '';
  const nivel = riesgo?.value ?? '';
  const rubro = sector?.value ?? '';
  let visibles = 0;

  for (const fila of filas) {
    const coincide =
      (texto === '' || (fila.dataset['q'] ?? '').includes(texto)) &&
      (año === '' || fila.dataset['anio'] === año) &&
      (verificacion === '' || fila.dataset['estado'] === verificacion) &&
      (nivel === '' || fila.dataset['riesgo'] === nivel) &&
      (rubro === '' || fila.dataset['sector'] === rubro);
    fila.hidden = !coincide;
    if (coincide) visibles++;
  }

  if (cuenta) {
    const recuento = `${visibles} ${visibles === 1 ? 'brecha' : 'brechas'}`;
    // Desmentidos se puede combinar con un nivel de riesgo, pero la fila no
    // muestra el nivel: es potencial y se explica en la ficha. Decirlo acá
    // evita que la columna vacía parezca un error del filtro.
    cuenta.textContent =
      verificacion === 'desmentidos'
        ? `${recuento} · el riesgo es potencial y figura en la ficha`
        : recuento;
  }
  // Quien escribe un número de documento recibe una explicación, no un «no hay nada».
  const pidioUnNumero = looksLikeIdNumber(buscar?.value ?? '');
  if (vacio) vacio.hidden = visibles > 0 || pidioUnNumero;
  if (vacioNumero) vacioNumero.hidden = visibles > 0 || !pidioUnNumero;

  const parametros = new URLSearchParams();
  // Una búsqueda que parece un documento no se serializa nunca: no encuentra
  // nada a propósito, y un enlace compartible con el DNI de alguien es
  // justamente lo que este sitio promete no hacer. Los demás filtros, que no
  // dicen nada de una persona, se conservan.
  if (buscar?.value && !pidioUnNumero) parametros.set('q', buscar.value);
  if (año) parametros.set('anio', año);
  if (verificacion) parametros.set('estado', verificacion);
  if (nivel) parametros.set('riesgo', nivel);
  if (rubro) parametros.set('sector', rubro);
  if (orden === 'mayor-riesgo') parametros.set('orden', orden);
  const consulta = parametros.toString();
  history.replaceState(null, '', consulta ? '?' + consulta : location.pathname);
}

function ordenarFilas(): void {
  if (!lista) return;
  for (const fila of orden === 'mayor-riesgo' ? porRiesgo : porFecha) lista.append(fila);
}

for (const control of [buscar, anio, estado, riesgo, sector]) {
  control?.addEventListener('input', aplicar);
  control?.addEventListener('change', aplicar);
}

borrar?.addEventListener('click', () => {
  if (!buscar) return;
  buscar.value = '';
  buscar.focus();
  aplicar();
});

limpiar?.addEventListener('click', () => {
  for (const select of [anio, estado, riesgo, sector]) if (select) select.value = '';
  if (buscar) buscar.value = '';
  aplicar();
});

for (const enlace of ordenes) {
  enlace.addEventListener('click', (evento) => {
    if (!lista) return;
    evento.preventDefault();
    orden = enlace.dataset['orden'] === 'mayor-riesgo' ? 'mayor-riesgo' : 'reciente';
    for (const otro of ordenes) {
      otro.classList.toggle('activo', otro === enlace);
      if (otro === enlace) otro.setAttribute('aria-current', 'true');
      else otro.removeAttribute('aria-current');
    }
    ordenarFilas();
    aplicar();
  });
}

// El atajo «/» lleva al buscador, como en brechas.es.
document.addEventListener('keydown', (evento) => {
  if (evento.key !== '/' || evento.metaKey || evento.ctrlKey || evento.altKey) return;
  const activo = document.activeElement;
  if (activo instanceof HTMLInputElement || activo instanceof HTMLTextAreaElement) return;
  if (!buscar) return;
  evento.preventDefault();
  buscar.focus();
  buscar.select();
});

ordenarFilas();
aplicar();

/** Marca el archivo como módulo: los dos scripts declaran los mismos nombres. */
export {};
