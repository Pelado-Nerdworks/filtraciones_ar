# brechasar.com

Edición argentina de [brechas.es](https://brechas.es/): el registro público de
brechas de seguridad y exposición de datos personales en Argentina, con el mismo
contenido que publica [filtraciones.ar](https://filtraciones.ar/) y el diseño de
brechas.es.

Es un sitio estático. No tiene backend, ni formularios, ni cookies, ni rastreo, y
nunca guarda datos filtrados ni identificadores de personas: publica el resumen
revisado de cada caso y las fuentes públicas que lo documentan.

## Cómo se trabaja

Hace falta Node 24. Todos los comandos se corren desde esta carpeta.

```sh
npm install
npm run dev      # servidor de desarrollo
npm run check    # astro check (TypeScript estricto)
npm test         # tests de node:test, sin dependencias de testing
npm run build    # sitio estático en dist/
npm run links    # enlaces rotos sobre dist/, después del build
```

## Una sola fuente de verdad

Los casos, las categorías de dato, los titulares y las guías salen de la app
raíz del repositorio (`../src`), que valida el snapshot exportado del panel
privado. Acá no hay nada tipeado a mano sobre un caso.

Como Vite no puede compilar módulos de fuera de la raíz de esta app,
`tools/sync-data.mjs` copia esos módulos byte a byte a `src/registro-ar/`
siguiendo sus imports. Se corre solo antes de `dev`, `build` y `check`; en
`npm test` se regenera y se verifica con `--check`, que falla si la copia quedó vieja. Nada de
`src/registro-ar/` se edita a mano.

`src/lib/` es la capa de presentación: el riesgo con las palabras y los niveles
de brechas.es (`r4` → `level0` «Muy alto», hasta `r1` → `level3` «Bajo»), las
fechas en es-AR, los filtros del listado, las cifras derivadas y los títulos.

## Páginas

| Ruta | Qué es |
| --- | --- |
| `/` | Portada: las más graves, el registro con buscador, las guías y las cifras |
| `/brechas/` | Listado completo, con filtros y orden |
| `/brecha/<id>/` | Ficha del caso, con fuentes y pasos |
| `/guias/`, `/guias/<dato>/` | Las ocho guías por tipo de dato |
| `/criterios/` | Cómo verificamos, cómo estimamos el riesgo, qué publicamos y qué no |
| `/estadisticas/` | Las cifras del registro, todas contadas sobre los casos |

También emite `404`, `sitemap.xml`, `rss.xml`, `robots.txt` y el manifiesto.
`tools/og-image.mjs` regenera `public/registro.png` y `tools/iconos.mjs` los
iconos (`icon-192.png`, `icon-512.png`, `favicon.ico`) a partir de
`public/icon.svg`. Se corren a mano cuando cambia la marca; las imágenes quedan
versionadas, así publicar el sitio no necesita sharp.

## La marca

La huella es la de brechas.es con la paleta argentina: anillos celestes afuera,
líneas blancas adentro y un solo elemento dorado, el disco del Sol de Mayo en el
núcleo. Cada color tiene un tono para cada tema, porque ni el celeste claro se
ve sobre blanco ni el blanco puro: están en `--huella`, `--linea` y `--sol`
(`src/styles/global.css`) —en tema claro las líneas interiores van en tinta—, y los
archivos sueltos (`public/huella.svg`, `public/icon.svg`) llevan su propio
`prefers-color-scheme` para valerse solos. Los acentos de riesgo son otra cosa y
no cambian: el nivel más alto sigue en rojo (`--red`) para que la escala se lea
de rojo a verde. Si tocás el dibujo, tocá a la vez `src/data/iconos.ts`
(la versión en línea, que se anima) y `public/huella.svg`.

## Créditos y licencias

El diseño y buena parte del código de la interfaz son de brechas.es, creado por
midudev, bajo licencia MIT: la copia está en [`LICENSE-brechas.es`](./LICENSE-brechas.es).
Las tipografías Registro Serif y Registro Sans vienen del mismo proyecto, con
licencia SIL Open Font License (`src/fonts/OFL.txt`). Los datos salen del
registro público de filtraciones.ar. Sin patrocinadores, sin cookies y sin
rastreo.
