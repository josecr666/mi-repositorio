# Folio

Aplicación privada para documentos de confianza. Esta versión se probó en Debian 13, Python 3.12 y Chromium. No expongas el servidor de desarrollo a internet. Para producción se requiere aislamiento de los conversores, límites de recursos y autenticación. Revisa las licencias de las dependencias antes de distribuir, en particular las de PyMuPDF y Ghostscript.

## Instalación

Instala LibreOffice con Writer, Calc e Impress, Ghostscript y los perfiles ICC de Debian. Comprueba que los comandos soffice y gs estén disponibles. Ejecuta los comandos desde el directorio del proyecto en una red privada.

```sh
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r requirements.txt
python3 modelos.py
python3 server.py
```

Abre http://localhost:3000 en un navegador moderno. El paso modelos.py descarga los modelos opcionales de Argos Translate para español e inglés y comprueba sus sumas SHA-256. Los modelos de OCR y las bibliotecas del navegador se incluyen en web. No hace falta instalar Node para ejecutar la aplicación. Para las pruebas con Chromium en /usr/bin/chromium instala Playwright para Node y las dependencias de package.json. Con el servidor activo ejecuta node check.cjs, node test.cjs y node ui.cjs.

## Uso y límites

- Cada herramienta indica si el archivo se procesa localmente o se envía al servidor de Folio. El servidor admite hasta 50 MB por documento. La aplicación no guarda un historial. Los favoritos y la configuración del flujo, incluida la marca de agua, quedan en el navegador.
- OCR PDF usa Tesseract.js con modelos LSTM de seis idiomas. Admite fotos y PDF de varias páginas. Para un párrafo aislado selecciona un bloque. Revisa cifras, tildes y tablas. La confianza estimada no es una medida de exactitud. Usa originales nítidos y orientados hacia arriba. El PDF de salida reconstruye la página como imagen con texto buscable. El OCR puede requerir mucha memoria. Divide los archivos grandes. Antes de convertir un escaneo a Word, traducir o resumir, descarga el PDF con OCR.
- Word exporta texto, Excel intenta detectar tablas y PowerPoint conserva las páginas como imágenes. El sentido inverso acepta DOCX, XLSX y PPTX sin macros. HTML procesa texto y títulos de archivos, sin CSS ni URL. Markdown estima encabezados por tamaño.
- El resumen extrae frases por similitud TF-IDF. La traducción automática genera otro documento de texto sin el diseño original. Revisa ambos resultados. El modelo español-inglés procede de OPUS-MT, Jörg Tiedemann y Santhosh Thottingal, CC BY 4.0, distribuido por Argos Translate. El modelo inglés-español se entrenó con OpenSubtitles, ParaCrawl y UNPC de OPUS.
- El editor añade elementos sobre páginas sin rotación. La firma es gráfica. No gestiona solicitudes a terceros. Los formularios admiten texto y casillas. Recortar oculta contenido. Para retirar información usa Censurar y verifica el resultado rasterizado antes de compartirlo. Comparar resalta diferencias de píxeles entre páginas en el mismo orden.
- Comprimir rasteriza y puede aumentar el tamaño. Dividir separa páginas individuales. Reparar depende del daño. Valida PDF/A con un verificador independiente antes de archivar. El flujo guarda una combinación de giro, marca y numeración.

## Render Free

[Crear un Blueprint de Render para Folio](https://render.com/deploy?repo=https://github.com/josecr666/mi-repositorio)

En Render selecciona el repositorio josecr666/mi-repositorio, rama master y el archivo render.yaml de la raíz. Revisa que se cree un solo servicio web Free sin disco ni base de datos. Despliega solo si Render muestra coste cero. Las actualizaciones automáticas están desactivadas.

Abre la dirección HTTPS del servicio. El usuario es `folio` y la contraseña aleatoria se consulta en Environment, variable `FOLIO_PASSWORD`. Guárdala en tu gestor de contraseñas. Quien la conozca podrá entrar. Para revocar el acceso cambia la variable y vuelve a desplegar. Solo /healthz es público. Utiliza una ventana privada en equipos compartidos y ciérrala al terminar.

Este despliegue tiene una URL independiente de Sites. Las conversiones indicadas en cada herramienta se realizan en Render, con un máximo de 10 MB y una tarea simultánea. Usa solo archivos de confianza. Un PDF complejo puede agotar la memoria incluso por debajo del límite. El OCR y la traducción se ejecutan en el navegador. La traducción necesita compatibilidad con Translator API. El servicio puede tardar en arrancar tras 15 minutos de inactividad. Revisa los consumos del espacio de trabajo en Render.

Prueba de integración desde folio con Docker instalado

```sh
docker build -t folio-render .
docker run --rm --memory 512m -i folio-render python - < test_render.py
```
