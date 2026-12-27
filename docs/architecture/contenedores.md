# Contenedores

De qué procesos y almacenes se compone apostrophe. Contexto general: [contexto.md](contexto.md); lo que hay dentro del backend: [componentes.md](componentes.md).

## Vista de contenedores

```mermaid
C4Container
  title apostrophe, containers
  Person(user, "User", "Works in one Business")
  Person(operator, "Operator", "Runs the scripts")
  System_Boundary(app, "apostrophe") {
    Container(front, "React front", "TypeScript", "The screens, built to web/dist")
    Container(api, "FastAPI backend", "Python", "The API, the session gate and the front's static files")
    Container(jobs, "Background jobs", "asyncio and BackgroundTasks", "Upkeep of the Pinned catalog")
    Container(cli, "Operator commands", "Python", "Invitations, removal, import, daily copy, error list")
  }
  ContainerDb(db, "Database", "SQLite or libSQL", "Every Business, told apart by business_id")
  ContainerDb(records, "Error records", "JSON Lines files", "Capped, on the installation's machine")
  System_Ext(turso, "Turso", "Hosts the database")
  System_Ext(telegram, "Telegram", "Shows the Pinned catalog")
  System_Ext(copies, "Backup repository", "Keeps the encrypted copies")
  Rel(user, front, "Uses", "HTTPS")
  Rel(front, api, "Calls", "JSON")
  Rel(api, db, "Reads and writes")
  Rel(api, records, "Opens at start")
  Rel(jobs, db, "Reads and writes")
  Rel(jobs, records, "Records unexpected failures")
  Rel(jobs, telegram, "Edits the Pinned catalog")
  Rel(operator, cli, "Runs")
  Rel(cli, db, "Reads and writes")
  Rel(cli, records, "Lists the recorded errors")
  Rel(cli, copies, "Pushes copies of a local SQLite file to, lists")
  Rel(db, turso, "Lives in")
```

## Cada contenedor

- **Backend FastAPI**: [app/main.py](../../app/main.py) `create_app` arma la app, hace colgar de `app.state` el motor, el reloj y las fábricas de puertos, y monta cada router detrás de la compuerta de sesión [app/accounts/adapters/deps.py](../../app/accounts/adapters/deps.py) `require_session`. Al arrancar, [app/main.py](../../app/main.py) `lifespan` migra el esquema con [app/migrations/runner.py](../../app/migrations/runner.py) `upgrade_to_head`. Se arranca con [scripts/serve.sh](../../scripts/serve.sh), el único lugar donde producción inicia uvicorn (los tests end to end y las herramientas de diseño levantan el suyo).
- **Front React**: el código está en [web/](../../web/); `npm run build` lo deja en `web/dist` (lo hace el comando de build de [render.yaml](../../render.yaml)). El mismo backend lo sirve: [app/static_spa.py](../../app/static_spa.py) `SpaStatic` responde los archivos y [app/static_spa.py](../../app/static_spa.py) `FrontNavigation` deja que una navegación del navegador llegue al front antes que al router de la API ([docs/adr/0024-a-front-path-may-share-its-first-segment-with-the-api-only-through-an-exact-allowlist-served-to-browser-navigations.md](../adr/0024-a-front-path-may-share-its-first-segment-with-the-api-only-through-an-exact-allowlist-served-to-browser-navigations.md) lo explica). Los módulos del front y sus dependencias están en el [diagrama generado](generated/front-modules/overview.md); su cliente HTTP es [web/src/api/client.ts](../../web/src/api/client.ts).
- **Base de datos**: [app/db.py](../../app/db.py) `make_engine` crea el motor y `get_session` entrega una sesión por pedido; las tablas se declaran sobre [app/db.py](../../app/db.py) `Base`. En producción es Turso por libSQL; en desarrollo y en los tests, un archivo SQLite o uno en memoria. El esquema se ve en el [diagrama ER generado](generated/data-model.md).
- **Error records**: archivos JSON Lines fuera de la base, con un tope fijo de tamaño, en un directorio de la computadora de la instalación que nombra la variable `APOSTROPHE_ERROR_RECORDS_DIR`, con un archivo `since` que dice desde cuándo hay registros. [app/error_records/adapters/file_store.py](../../app/error_records/adapters/file_store.py) `FileErrorRecords` los escribe y [app/settings.py](../../app/settings.py) `Settings.from_env` lee esa variable. [app/main.py](../../app/main.py) `lifespan` abre el almacén al arrancar, que crea el directorio y ese archivo si faltan; registran el Upkeep del Pinned catalog ante una falla que Out of date no explica ([app/pinned_catalog/adapters/safe_upkeep.py](../../app/pinned_catalog/adapters/safe_upkeep.py) `run_upkeep_safely`), el ticker ante una falla de su vuelta ([app/pinned_catalog/adapters/ticker.py](../../app/pinned_catalog/adapters/ticker.py) `run_ticker`), `GET /first-run` cuando la base no puede tomar el stamp de first-run ([app/onboarding/adapters/first_run_router.py](../../app/onboarding/adapters/first_run_router.py) `get_first_run`) y una respuesta de ventas con una Sale cuyos datos de pago no se pueden conciliar ([app/sales/adapters/unreconciled.py](../../app/sales/adapters/unreconciled.py) `UnreconciledReporter.report`). También registra `POST /error-reports` ([app/error_records/adapters/front_reports_router.py](../../app/error_records/adapters/front_reports_router.py) `report_front_error`), que recibe el Front report de un front con Session y lo registra dentro de un límite ([app/error_records/application/front_reports.py](../../app/error_records/application/front_reports.py) `FrontReports`); en el front lo llama, ante un error que nadie atrapó o un error inesperado que atrapa una pantalla de gastos, [web/src/errorReports/report.ts `reportUnexpected`](../../web/src/errorReports/report.ts). Para la lista de errores registrados, [app/error_records/adapters/cli.py](../../app/error_records/adapters/cli.py) `main` los lee con [app/error_records/adapters/file_store.py](../../app/error_records/adapters/file_store.py) `FileErrorRecordsReader`: ese comando solo lee, no crea el directorio ni ningún archivo y no abre la base de datos. Por qué son archivos: [docs/adr/20261224-error-records-live-in-capped-files-on-the-installations-machine-never-in-a-table.md](../adr/20261224-error-records-live-in-capped-files-on-the-installations-machine-never-in-a-table.md).
- **Trabajos en segundo plano**, dos, ambos dentro del proceso del backend y ambos sobre el Pinned catalog:
  - el **ticker de cambio de día**: [app/pinned_catalog/adapters/ticker.py](../../app/pinned_catalog/adapters/ticker.py) `run_ticker`, que arranca [app/main.py](../../app/main.py) `lifespan` como tarea de asyncio solo si `upkeep_ticker` es verdadero;
  - el **upkeep posterior al commit**: [app/pinned_catalog/adapters/upkeep_trigger.py](../../app/pinned_catalog/adapters/upkeep_trigger.py) `schedule_upkeep` agrega una tarea de fondo en las escrituras de productos, ventas, stock y catálogo; `schedule_upkeep` recibe la sesión de la petición ([app/db.py](../../app/db.py) `get_session`, la misma que usa el router; [app/accounts/adapters/language_router.py](../../app/accounts/adapters/language_router.py) y [app/pricing_settings/adapters/router.py](../../app/pricing_settings/adapters/router.py), que lo llaman directo, pasan la suya); la tarea de fondo que agrega primero cierra esa sesión (FastAPI solo cierra la dependencia después de las tareas de fondo, y la conexión seguiría tomada durante el upkeep) y luego llama a [app/pinned_catalog/adapters/safe_upkeep.py](../../app/pinned_catalog/adapters/safe_upkeep.py) `run_upkeep_safely`.

  [scripts/serve.sh](../../scripts/serve.sh) arranca sin `--workers` justamente porque el candado por Business de ese trabajo vive en la memoria de un solo proceso.
- **Comandos del Operator**: [app/accounts/adapters/cli.py](../../app/accounts/adapters/cli.py) `main` (invitaciones y links de restablecimiento), [app/business_removal/adapters/cli.py](../../app/business_removal/adapters/cli.py) `main` (baja de un Business), [app/error_records/adapters/cli.py](../../app/error_records/adapters/cli.py) `main` (la lista de errores registrados), [scripts/daily_copy.py](../../scripts/daily_copy.py) `main` (la copia diaria) y los envoltorios [scripts/invite-business.sh](../../scripts/invite-business.sh), [scripts/reset-password.sh](../../scripts/reset-password.sh), [scripts/remove-business.sh](../../scripts/remove-business.sh), [scripts/import-spreadsheet.sh](../../scripts/import-spreadsheet.sh) y [scripts/list-errors.sh](../../scripts/list-errors.sh).
- **Backup**: no es parte del proceso de la app. No hay ninguna copia programada; instalar esa programación es un paso del dueño de la instalación. El Operator saca una a mano con [scripts/daily_copy.py](../../scripts/daily_copy.py) `main` (`python -m scripts.daily_copy`), que copia solo una base SQLite local: con una dirección libSQL falla sin copiar nada. Comprueba el origen con [scripts/backup_copy.py](../../scripts/backup_copy.py) `check_source`, lo copia sin modificarlo con `snapshot` en un directorio temporal privado que después borra, cuenta las filas de la copia, cifra con age en un solo archivo la copia y esos conteos con `seal`, y lo sube como una rama nueva al repositorio privado de copias con [scripts/backup_repository.py](../../scripts/backup_repository.py) `push`. Con la subida confirmada, borra las copias vencidas: las elige [scripts/newest_backup.py](../../scripts/newest_backup.py) `expired` y las borra [scripts/backup_repository.py](../../scripts/backup_repository.py) `delete`. Con `--check` lista el repositorio y dice si la copia más nueva tiene como mucho 26 horas; no escribe en el repositorio ni abre la base. El ensayo de restauración, [scripts/drill.py](../../scripts/drill.py) `main`, abre una Sealed copy con [scripts/backup_copy.py](../../scripts/backup_copy.py) `open_sealed`, que devuelve la base y sus conteos, en un directorio temporal propio, la comprueba, compara sus conteos ([scripts/drill.py](../../scripts/drill.py) `compare_counts`) y borra el directorio.
