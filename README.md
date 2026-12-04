# Generador de Archivos Excel de Facturas (`gen-xlsx`)

Herramienta CLI en Node.js diseñada para el equipo de QA que genera archivos `.xlsx` masivos con datos reales de siniestros, lesionados, cartas de garantía e IPRESS desde PostgreSQL (con respaldo automático en modo offline usando JSON locales).

---

## Requisitos Previos

* **Node.js** v18 o superior.
* Acceso a la base de datos PostgreSQL de QA (opcional, si no hay red funciona en modo offline).

---

## Instalación y Configuración

1. **Instalar dependencias:**
   ```bash
   npm install
   ```

2. **Crear archivo de variables de entorno (`.env`):**
   Ejecuta el comando según tu terminal para duplicar la plantilla:

   * **Windows (CMD / PowerShell):**
     ```bash
     copy .env.example .env
     ```
   * **Git Bash / Linux / Mac:**
     ```bash
     cp .env.example .env
     ```

3. **Completar credenciales:**
   Abre el archivo `.env` recién creado y reemplaza los valores de ejemplo con las credenciales de PostgreSQL:
   ```env
   HOST=https://amazonaws.com
   PORT=5432
   USERNAME=tu_usuario
   PASSWORD=tu_contraseña
   DB_NAME=nombre_base_datos
   TIMEOUT=3000
   ```
   > **Nota:** Si no cuentas con acceso a la BD o VPN, el sistema cambiará automáticamente a modo offline usando los archivos de `src/data/`.

---

## Comandos Rápidos (`npm run`)

Todos los archivos generados se guardan automáticamente dentro de la carpeta `./generados/`.

| Comando | Descripción | Archivo de salida |
| :--- | :--- | :--- |
| `npm run gen:test` | Genera un Excel rápido de **10 filas** para pruebas de humo. | `excel_10_filas.xlsx` |
| `npm run gen:pesado` | Genera un archivo de **4.1 MB** (~24,500 filas) para pruebas de carga. | `excel_4.1MB.xlsx` |
| `npm run gen:filas -- 500` | Genera una cantidad personalizada de **filas** (ej. 500). | `excel_500_filas.xlsx` |
| `npm run gen:mb -- 2.5` | Genera un archivo con un **peso objetivo en MB** (ej. 2.5 MB). | `excel_2.5MB.xlsx` |
| `npm run gen:offline -- 50 --filas` | Fuerza la generación **sin conectarse a PostgreSQL** usando JSON locales. | `excel_50_filas.xlsx` |

### Ejemplos de uso combinado
Si necesitas pasar parámetros personalizados directamente:

* **1,000 filas sin usar la base de datos:**
  ```bash
  npm run gen -- 1000 --filas --offline
  ```
* **Archivo de 10 MB conectado a PostgreSQL:**
  ```bash
  npm run gen -- 10
  ```

---

## Estructura del Proyecto

```text
gen-xlsx/
├── generados/                # Carpeta de salida donde se guardan los .xlsx
├── src/
│   ├── app.js                # Orquestador principal del flujo
│   ├── config/
│   │   └── env.js            # Carga y validación de variables .env
│   ├── data/                 # Respaldo local en JSON para modo --offline
│   ├── db/
│   │   ├── conect.js         # Switch automático entre PostgreSQL y JSON local
│   │   ├── pgRepository.js   # Consultas a PostgreSQL
│   │   ├── jsonRepository.js # Cruce de datos en memoria para modo offline
│   │   └── query.js          # Sentencias SQL
│   ├── services/
│   │   ├── excelService.js   # Escritura por streaming en disco (ExcelJS)
│   │   └── filasGenerator.js # Reglas de negocio y armado de filas
│   └── utils/
│       ├── argsParser.js     # Lectura de parámetros CLI
│       └── fileHelper.js     # Utilidades de lectura de archivos y ordenamiento
├── .env                      # Credenciales locales (ignorado por Git)
├── .env.example              # Plantilla de variables de entorno
├── index.js                  # Punto de entrada de la aplicación
└── package.json
```

---

## Reglas de Negocio Implementadas

* **Alternancia de Tipo de Pago:** Genera aproximadamente 50% registros de tipo `CREDITO` (con Carta de Garantía activa) y 50% de tipo `REEMBOLSO`.
* **Comprobantes:** Los créditos siempre se emiten como `FACTURA`; los reembolsos alternan entre `FACTURA` y `BOLETA`.
* **Series Únicas:** Genera códigos de serie irrepetibles (`D0`, `S0`, `F0`, `B0` + correlativo) evitando duplicados en el lote.
* **Bajo consumo de memoria:** Utiliza `ExcelJS.stream` para escribir fila por fila en disco, permitiendo generar archivos de varios megabytes sin saturar la RAM.
