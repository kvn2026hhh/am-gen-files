# Generador de Archivos de Prueba QA (`gen-xlsx`)

Herramienta CLI en Node.js diseñada para el equipo de QA que permite generar:
1. **Archivos Excel (`.xlsx`)** masivos con datos reales de siniestros, lesionados, cartas de garantía e IPRESS desde PostgreSQL (con respaldo automático en modo offline usando JSON locales).
2. **Archivos PDF y ZIP (`.pdf` / `.zip`)** válidos con **peso byte-exacto** en streaming (sin saturar la memoria RAM ni crear archivos temporales), ideales para pruebas de límite de carga y validación de peso.

---

## Requisitos Previos

* **Node.js** v18 o superior.
* Acceso a la base de datos PostgreSQL de QA *(solo necesario para generar Excel en modo online; para PDF, ZIP o Excel `--offline` no requiere red ni BD)*.

---

## Instalación y Configuración

1. **Instalar dependencias:**
   ```bash
   npm install
   ```

2. **Crear archivo de variables de entorno (`.env`):**
   Duplica la plantilla `.env.example` desde la terminal:
   
   * **Desde la terminal / Multiplataforma**
      ````bash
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

3. **Completar credenciales en `.env`:**
   ```env
   PG_HOST=https://amazonaws.com
   PG_PORT=5432
   PG_USERNAME=tu_usuario
   PG_PASSWORD=tu_contraseña
   PG_DATABASE=nombre_base_datos
   PG_TIMEOUT=3000
   ```

---

## 1. Comandos para Excel (`.xlsx`)

Todos los archivos se generan en `./generados/` bajo la pestaña **`FACTURAS`**.

| Comando | Descripción | Archivo de salida |
| :--- | :--- | :--- |
| `npm run gen:test` | Genera un Excel rápido de **10 filas** para pruebas de humo. | `excel_10_filas.xlsx` |
| `npm run gen:pesado` | Genera un archivo de **4.1 MB** (~24,500 filas) para pruebas de carga. | `excel_4.1MB.xlsx` |
| `npm run gen:filas -- 500` | Genera una cantidad personalizada de **filas** (ej. 500). | `excel_500_filas.xlsx` |
| `npm run gen:mb -- 2.5` | Genera un archivo con un **peso objetivo en MB** (ej. 2.5 MB). | `excel_2.5MB.xlsx` |
| `npm run gen:offline -- 50 --filas` | Fuerza la generación **sin conectarse a PostgreSQL** usando JSON locales. | `excel_50_filas.xlsx` |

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

## 3. Utilidades de Desarrollo

| Comando | Descripción | Archivo de salida |
| :--- | :--- | :--- |
| `npm run arbol` | Genera un mapa visual actualizado de las carpetas y archivos del proyecto. | `arbol.txt` |

---

## Estructura del Proyecto

```text
gen-xlsx/
├── generados/                  # Carpeta de salida de los archivos generados
├── src/
│   ├── app.js                  # Orquestador principal de flujos (Excel vs Binarios)
│   ├── config/
│   │   └── env.js              # Carga y configuración de variables .env
│   ├── data/                   # Respaldo local en JSON para modo --offline
│   ├── db/
│   │   ├── conect.js           # Switch automático entre PostgreSQL y JSON local
│   │   ├── pgRepository.js     # Consultas a PostgreSQL
│   │   ├── jsonRepository.js   # Cruce de datos en memoria para modo offline
│   │   └── query.js            # Sentencias SQL
│   ├── services/
│   │   ├── binarioService.js   # Orquesta lotes y nombres de archivos PDF/ZIP
│   │   ├── excelService.js     # Escritura streaming y validaciones de ExcelJS
│   │   ├── filasGenerator.js   # Reglas de negocio y armado de filas de Excel
│   │   ├── pdfService.js       # Generador PDF byte-exacto por streaming
│   │   └── zipService.js       # Generador ZIP (STORE + CRC32) byte-exacto por streaming
│   └── utils/
│       ├── argsParser.js       # Lectura de parámetros y flags CLI
│       └── fileHelper.js       # Utilidades de lectura de archivos y ordenamiento
├── .env                        # Credenciales locales (ignorado por Git)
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