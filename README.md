# Generador de Archivos de Prueba QA (`gen-xlsx`)

Herramienta CLI en Node.js diseñada para el equipo de QA que permite generar y preparar insumos de prueba:
1. **Archivos Excel (`.xlsx`)** masivos con datos reales de siniestros, lesionados, cartas de garantía e IPRESS desde PostgreSQL (con respaldo automático en modo offline usando JSON locales).
2. **Archivos PDF y ZIP (`.pdf` / `.zip`)** válidos con **peso byte-exacto** en streaming (sin saturar la memoria RAM ni crear archivos temporales), ideales para pruebas de límite de carga y validación de peso.
3. **Conversor de Video por Lotes (`.mp4`, `.webm`, `.mov`, `.mkv`)** con motor inteligente de alto rendimiento (remuxing instantáneo `TURBO COPY` o aceleración por hardware `GPU`), barra de progreso en consola y preservación de la resolución original.

---

## Requisitos Previos

* **Node.js** v18 o superior.
* Acceso a la base de datos PostgreSQL de QA *(solo necesario para generar Excel en modo online; para PDF, ZIP, Video o Excel `--offline` no requiere red ni BD)*.

---

## Instalación y Configuración

1. **Instalar dependencias:**
   ```bash
   npm install
   ```

2. **Crear archivo de variables de entorno (`.env`):**
   Duplica la plantilla `.env.example` desde la terminal:
   
   * **Desde la terminal / Multiplataforma:**
     ```bash
     npm run env
     ```
   * **Windows (CMD / PowerShell):**
     ```bash
     copy .env.example .env
     ```
   * **Git Bash / Linux / Mac:**
     ```bash
     cp .env.example .env
     ```

3. **Completar variables en `.env`:**
   ```env
   # Base de datos (solo para Excel online)
   PG_HOST=https://amazonaws.com
   PG_PORT=5432
   PG_USERNAME=tu_usuario
   PG_PASSWORD=tu_contraseña
   PG_DATABASE=nombre_base_datos
   PG_TIMEOUT=3000

   # Rutas y formatos permitidos para el conversor de video
   VIDEO_CONVERT_INPUT_DIR=src/convert/video
   VIDEO_CONVERT_OUTPUT_DIR=generados/video
   VIDEO_ALLOWED_FORMATS=webm,mkv,mov,avi,flv,wmv,mp4
   ```

---

## 1. Comandos para Excel (`.xlsx`)

Todos los archivos se generan en `./generados/` bajo la pestaña **`FACTURAS`**.

| Comando | Descripción | Archivo de salida |
| :--- | :--- | :--- |
| `npm run xlsx:filas -- 500` | Genera una cantidad personalizada de **filas** (ej. 500). | `excel_500_filas.xlsx` |
| `npm run xlsx:mb -- 2.5` | Genera un archivo con un **peso objetivo en MB** (ej. 2.5 MB). | `excel_2.5MB.xlsx` |
| `npm run xlsx:offline -- 50 --filas` | Fuerza la generación **sin conectarse a PostgreSQL** usando JSON locales. | `excel_50_filas.xlsx` |

> **Límite físico de Excel:** Una sola hoja (`FACTURAS`) soporta máximo **1,048,575 registros** (~175 MB). Si solicitas un valor superior, el script detendrá la ejecución antes de conectar a la BD para evitar archivos corruptos.

---

## 2. Comandos para PDF y ZIP (Peso Byte-Exacto)

Genera archivos `.pdf` y `.zip` válidos con tamaño exacto al byte (`MB * 1024 * 1024` bytes), sin límite de tamaño y sin usar base de datos.

### Archivos individuales

| Comando | Descripción | Archivo de salida |
| :--- | :--- | :--- |
| `npm run gen:pdf -- 1536` | Genera 1 PDF válido de **1536 MB exactos**. | `pdf-1536MB-test.pdf` |
| `npm run gen:pdf -- 1537` | Genera 1 PDF válido de **1537 MB exactos**. | `pdf-1537MB-test.pdf` |
| `npm run gen:zip -- 1536` | Genera 1 ZIP válido de **1536 MB exactos**. | `zip-1536MB-test.zip` |
| `npm run gen:zip -- 1537` | Genera 1 ZIP válido de **1537 MB exactos**. | `zip-1537MB-test.zip` |

### Lotes y división de peso (`--cantidad` y `--dividir`)

> ⚠️ **Importante:** Al pasar parámetros o flags (`--cantidad`, `--dividir`) a un script de `npm run`, es obligatorio colocar **`-- `** (doble guion con espacio) antes de los argumentos para que `npm` no los intercepte.

| Comando | Descripción | Archivos de salida |
| :--- | :--- | :--- |
| `npm run gen:zip -- 600 --cantidad 3` | Genera **3 archivos ZIP de 600 MB** cada uno. | `zip-600MB-test-1.zip` ... `-3.zip` |
| `npm run gen:pdf -- 600 --cantidad 3` | Genera **3 archivos PDF de 600 MB** cada uno. | `pdf-600MB-test-1.pdf` ... `-3.pdf` |
| `npm run gen:pdf -- 1536 --cantidad 3 --dividir` | Divide **1536 MB entre 3 PDFs** (512 MB exactos c/u). | `pdf-512MB-test-1.pdf` ... `-3.pdf` |
| `npm run gen:zip -- 1536 --cantidad 3 --dividir` | Divide **1536 MB entre 3 ZIPs** (512 MB exactos c/u). | `zip-512MB-test-1.zip` ... `-3.zip` |

---

## 3. Comandos para Conversión de Video

Convierte por lotes los videos colocados dentro de `src/convert/video/` manteniendo su **nombre original** y su **resolución nativa**, respetando la lista blanca de extensiones definida en `.env`.

| Comando | Descripción | Carpeta de salida |
| :--- | :--- | :--- |
| `npm run video:init` | Valida las llaves de video en `.env` y crea las carpetas de entrada/salida si no existen. | `src/convert/video/` y `generados/video/` |
| `npm run video:convert --mp4` | Convierte los videos compatibles a **`.mp4`**, omitiendo los que ya fueron convertidos previamente. | `generados/video/<nombre>.mp4` |
| `npm run video:convert --mp4 --force` | Fuerza la reconversión y **sobrescribe** los archivos existentes en la carpeta de salida. | `generados/video/<nombre>.mp4` |
| `npm run video:convert --webm` | Convierte los videos compatibles a formato **`.webm`** (también soporta `--mov` y `--mkv`). | `generados/video/<nombre>.webm` |

### Características del motor de video
* **Aceleración automática en 3 niveles:**
  1. `TURBO COPY`: Si el códec interno ya es compatible (ej. H.264), reempaqueta el contenedor en ~1 segundo sin recodificar.
  2. `GPU` (`NVENC` / `QSV` / `AMF` / `VideoToolbox`): Usa aceleración por tarjeta gráfica si está disponible.
  3. `CPU ULTRAFAST`: Respaldo multi-hilo si no hay GPU dedicada.
* **Progreso en tiempo real:** Calcula la duración mediante `ffprobe` y muestra una barra de progreso porcentual por cada archivo.

---

## 4. Utilidades de Desarrollo

| Comando | Descripción | Archivo de salida |
| :--- | :--- | :--- |
| `npm run arbol` | Genera un mapa visual actualizado de las carpetas y archivos del proyecto. | `arbol.txt` |

---

## Estructura del Proyecto

```text
gen-xlsx/
├── generados/                  # Carpeta de salida de los archivos generados
│   └── video/                  # Videos convertidos bajo demanda
├── src/
│   ├── app.js                  # Orquestador principal de flujos (Video, Binarios y Excel)
│   ├── config/
│   │   ├── env.js              # Carga y normalización de variables .env
│   │   └── paths.js            # Resolución, validación y creación de rutas de carpetas
│   ├── convert/
│   │   ├── audio/              # Carpeta de entrada reservada para audios
│   │   └── video/              # Carpeta de entrada para videos a convertir
│   ├── data/                   # Respaldo local en JSON para modo --offline
│   ├── db/
│   │   ├── conect.js           # Switch automático entre PostgreSQL y JSON local
│   │   ├── pgRepository.js     # Consultas a PostgreSQL
│   │   ├── jsonRepository.js   # Cruce de datos en memoria para modo offline
│   │   └── query.js            # Sentencias SQL
│   ├── services/
│   │   ├── excel/
│   │   │   ├── excelService.js     # Escritura streaming y validaciones de ExcelJS
│   │   │   └── filasGenerator.js   # Reglas de negocio y armado de filas de Excel
│   │   ├── pdf/
│   │   │   └── pdfService.js       # Generador PDF byte-exacto por streaming
│   │   ├── video/
│   │   │   └── videoService.js     # Conversor multi-formato con progreso y aceleración
│   │   ├── zip/
│   │   │   └── zipService.js       # Generador ZIP (STORE + CRC32) byte-exacto por streaming
│   │   └── binariosService.js      # Orquesta lotes y nombres de archivos PDF/ZIP
│   └── utils/
│       ├── argsParser.js       # Lectura de parámetros y flags CLI
│       └── fileHelper.js       # Utilidades de lectura de archivos y ordenamiento
├── .env                        # Credenciales y rutas locales (ignorado por Git)
├── .env.example                # Plantilla de variables de entorno
├── index.js                    # Punto de entrada de la aplicación
├── package.json                # Dependencias y scripts npm
└── tree.js                     # Script generador de estructura de directorios (arbol.txt)
```

---

## Reglas de Negocio Implementadas (Excel)

* **Alternancia de Tipo de Pago:** Genera aproximadamente 50% registros de tipo `CREDITO` (con Carta de Garantía activa) y 50% de tipo `REEMBOLSO`.
* **Comprobantes:** Los créditos siempre se emiten como `FACTURA`; los reembolsos alternan entre `FACTURA` y `BOLETA`.
* **Series Únicas:** Genera códigos de serie irrepetibles (`D0`, `S0`, `F0`, `B0` + correlativo) evitando duplicados en el lote.
* **Validación Fail-Fast:** Verifica antes de abrir conexión a PostgreSQL que el archivo no esté bloqueado por Excel (`EBUSY`) y que no supere el límite de filas permitido.