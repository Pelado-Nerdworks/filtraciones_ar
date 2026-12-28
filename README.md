# Dos sitios estáticos para un registro de incidentes

El código propio se distribuye bajo [MIT](LICENSE). La licencia no incluye marcas, logotipos ni el contenido del registro, sus copias ni las fuentes periodísticas. Los componentes de terceros conservan sus licencias en [brechasar/LICENSE-brechas.es](brechasar/LICENSE-brechas.es) y [brechasar/src/fonts/OFL.txt](brechasar/src/fonts/OFL.txt).

Usá Node 24.24 y npm. En la raíz y después dentro de brechasar ejecutá los siguientes comandos.

```sh
npm ci --ignore-scripts
npm run check
npm run build
npm test
npm run links
npm run preview
```

Cada build deja su propio dist/. La segunda interfaz sincroniza los módulos desde la primera. La fuente es src/data/public-register.json. Antes de adaptar el proyecto, revisá las fuentes, los derechos sobre los datos, marcas y fuentes tipográficas. Personalizá los dominios, correos, imágenes y enlaces a los servicios de reporte y MCP. Los enlaces existentes apuntan a servicios reales. No ingreses datos privados.

## MCP de lectura

El módulo Python de [examples/prod/mcp](examples/prod/mcp) usa la biblioteca estándar y el archivo público register.json de su directorio. Desde la raíz, después de instalar las dependencias, regenerá los datos y probá el servidor con Python 3.12 o posterior.

```sh
npm run mcp:data
python3 -B -m unittest discover -s examples/prod/mcp
(cd brechasar && npm run mcp:data)
python3 -B -m unittest discover -s examples/brechasar/mcp
```

La función de entrada es mcp_server.handler y espera eventos HTTP de Lambda. El módulo no abre un puerto ni instala un endpoint. Para adaptarlo, revisá los dominios, el nombre del servidor y las pruebas. El comando equivalente en brechasar regenera su propio archivo de datos.

## Infraestructura opcional

[examples/terraform](examples/terraform) contiene un ejemplo mínimo para un bucket S3 privado. No sube datos ni publica el sitio. En ese directorio, con Terraform 1.11.4 o posterior de la serie 1, validá sin credenciales del proyecto.

```sh
terraform init -backend=false
terraform validate
terraform test
```

Las pruebas simulan AWS. Para un plan real se necesitan region y project_id propios. Mantené las credenciales, variables, planes y estados fuera de Git. Revisá el destino y los costos antes de crear recursos.

## Fuentes y archivos generados

El registro compartido se edita solo en src/data/public-register.json.
El build de brechasar genera módulos locales en src/registro-ar/. Los comandos npm run mcp:data generan los dos archivos register.json, uno por sitio. npm test prepara los datos de su sitio. Ninguno de estos resultados se incluye en Git. Antes de probar Python, generá el registro MCP en la raíz.
