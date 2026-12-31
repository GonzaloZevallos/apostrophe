# Flujos clave

Siete recorridos, de punta a punta, tal como el código los hace hoy: iniciar sesión, registrar una venta con pago en el acto, mover stock, abrir un Business nuevo, una falla inesperada de la API, la copia diaria con su revisión y anular una venta. Cada diagrama numera sus flechas con `autonumber` y termina en una tabla **Fuentes** con una fila por flecha: el paso, el archivo y el símbolo que lo define. Las flechas de vuelta (`-->>`) también llevan número. Los componentes que intervienen están en [componentes.md](componentes.md).

## Iniciar sesión

El freno de intentos cuenta por email y por dirección, y la sesión es un token firmado que lleva la huella de la contraseña.

```mermaid
sequenceDiagram
  autonumber
  actor Browser
  participant Router
  participant Address as client_address
  participant Cookie as secure_cookie
  participant UseCase as log_in
  participant Store as Accounts
  participant Refuse as refuse_attempt
  participant Hasher as PasswordHasher
  participant Tx as Transaction
  participant Signer as SessionSigner
  Browser->>Router: POST /auth/login
  Router->>Address: digest of the client address
  Router->>Cookie: Secure or not for this request
  Router->>UseCase: log_in
  UseCase->>Store: login_locks
  alt a brake is locked
    UseCase->>Refuse: count the failure
    UseCase-->>Router: LoginLocked
    Router-->>Browser: 429
  else no brake is locked
    UseCase->>Store: user_by_email
    UseCase->>Hasher: verify, or burn when the email is unknown
    alt unknown email or wrong password
      UseCase->>Refuse: count the failure
      UseCase-->>Router: None
      Router-->>Browser: 401
    else right password
      UseCase->>Store: clear_email
      UseCase->>Tx: commit
      UseCase->>Signer: issue
      UseCase-->>Router: token
      Router-->>Browser: 200 and the session cookie
    end
  end
```

**Fuentes**

| Paso | Archivo | Símbolo |
| --- | --- | --- |
| 1 | [app/accounts/adapters/router.py](../../app/accounts/adapters/router.py) | `login` |
| 2 | [app/accounts/adapters/deps.py](../../app/accounts/adapters/deps.py) | `client_address` |
| 3 | [app/accounts/adapters/deps.py](../../app/accounts/adapters/deps.py) | `secure_cookie` |
| 4 | [app/accounts/application/sign_in.py](../../app/accounts/application/sign_in.py) | `log_in` |
| 5 | [app/accounts/application/ports.py](../../app/accounts/application/ports.py) | `login_locks` |
| 6 | [app/accounts/application/sign_in.py](../../app/accounts/application/sign_in.py) | `refuse_attempt` |
| 7 | [app/accounts/application/sign_in.py](../../app/accounts/application/sign_in.py) | `LoginLocked` |
| 8 | [app/accounts/adapters/router.py](../../app/accounts/adapters/router.py) | `as_http` |
| 9 | [app/accounts/application/ports.py](../../app/accounts/application/ports.py) | `user_by_email` |
| 10 | [app/accounts/domain/password.py](../../app/accounts/domain/password.py) | `verify` |
| 11 | [app/accounts/application/sign_in.py](../../app/accounts/application/sign_in.py) | `refuse_attempt` |
| 12 | [app/accounts/application/sign_in.py](../../app/accounts/application/sign_in.py) | `log_in` |
| 13 | [app/accounts/adapters/deps.py](../../app/accounts/adapters/deps.py) | `raise_unauthenticated` |
| 14 | [app/accounts/application/ports.py](../../app/accounts/application/ports.py) | `clear_email` |
| 15 | [app/shared/transaction.py](../../app/shared/transaction.py) | `Transaction` |
| 16 | [app/accounts/domain/session_token.py](../../app/accounts/domain/session_token.py) | `issue` |
| 17 | [app/accounts/application/sign_in.py](../../app/accounts/application/sign_in.py) | `log_in` |
| 18 | [app/accounts/adapters/router.py](../../app/accounts/adapters/router.py) | `login` |

En el paso 10, `burn` (en el mismo archivo que `verify`) gasta el mismo tiempo cuando el email no existe y `verify` no corre. `refuse_attempt` es una función de `sign_in.py`, no del puerto: en ambos pasos (6 y 11) cuenta los dos frenos y confirma antes de volver. Solo bloquea el freno que acaba de llegar al límite cuando ninguno estaba ya bloqueado al comenzar el intento, como en el paso 11; en el paso 6 hay un freno activo, así que solo cuenta y no fija ningún bloqueo. Un email mal formado nunca se guarda: solo cuenta la dirección, y esa rama no está dibujada. Las rutas siguientes llevan el token a [app/accounts/adapters/deps.py](../../app/accounts/adapters/deps.py) `require_session`, que lo abre con [app/accounts/application/sign_in.py](../../app/accounts/application/sign_in.py) `open_session`; el Business sale de ahí ([modelo-de-datos.md](modelo-de-datos.md)).

Si la cookie de la Session sale con `Secure` lo decide [app/accounts/adapters/deps.py](../../app/accounts/adapters/deps.py) `secure_cookie`, antes de que corra la ruta: mira la conexión directa, el `X-Forwarded-Proto` que manda un proxy de confianza y la dirección pública. La regla completa está en [tunnel.md](../product/tunnel.md).

## Una venta con pago en el acto

El caso de uso resuelve todas las referencias y arma y valida la venta entera, pago incluido, antes de la primera y única llamada al repositorio; confirma una sola vez, al final. El upkeep del Pinned catalog corre después, ya respondido el pedido.

```mermaid
sequenceDiagram
  autonumber
  actor Browser
  participant Gate as require_session
  participant Router
  participant Trigger as schedule_upkeep
  participant UseCase as record_sale
  participant Customers as CustomerFacts
  participant Book as PriceBook
  participant Domain as Sale
  participant Store as Sales
  participant Tx as Transaction
  participant Upkeep as run_upkeep_safely
  Browser->>Gate: POST /sales
  Gate->>Router: the Business, as CurrentBusinessId
  Router->>Trigger: queue the upkeep task
  Router->>UseCase: record_sale
  UseCase->>Customers: get
  UseCase->>Book: for_variety
  UseCase->>Domain: record
  UseCase->>Store: add
  UseCase->>Tx: commit
  UseCase-->>Router: the stored Sale
  Router-->>Browser: 201
  Trigger->>Upkeep: after the response
```

**Fuentes**

| Paso | Archivo | Símbolo |
| --- | --- | --- |
| 1 | [app/accounts/adapters/deps.py](../../app/accounts/adapters/deps.py) | `require_session` |
| 2 | [app/accounts/adapters/deps.py](../../app/accounts/adapters/deps.py) | `CurrentBusinessId` |
| 3 | [app/pinned_catalog/adapters/upkeep_trigger.py](../../app/pinned_catalog/adapters/upkeep_trigger.py) | `schedule_upkeep` |
| 4 | [app/sales/adapters/router.py](../../app/sales/adapters/router.py) | `record_sale` |
| 5 | [app/sales/application/ports.py](../../app/sales/application/ports.py) | `CustomerFacts` |
| 6 | [app/sales/application/ports.py](../../app/sales/application/ports.py) | `for_variety` |
| 7 | [app/sales/domain/sale.py](../../app/sales/domain/sale.py) | `record` |
| 8 | [app/sales/adapters/sql_sales.py](../../app/sales/adapters/sql_sales.py) | `SqlSales` |
| 9 | [app/shared/transaction.py](../../app/shared/transaction.py) | `Transaction` |
| 10 | [app/sales/application/record_sale.py](../../app/sales/application/record_sale.py) | `record_sale` |
| 11 | [app/sales/adapters/router.py](../../app/sales/adapters/router.py) | `record_sale` |
| 12 | [app/pinned_catalog/adapters/safe_upkeep.py](../../app/pinned_catalog/adapters/safe_upkeep.py) | `run_upkeep_safely` |

**Con clave de guardado.** El router ([app/sales/adapters/router.py](../../app/sales/adapters/router.py) `record_sale`) arma antes la clave de guardado (una clave inválida responde 422 antes de leer ninguna línea) y sigue por la rama con clave, que llama a [app/sales/application/record_sale_once.py](../../app/sales/application/record_sale_once.py) `record_sale_once` en lugar del caso de uso común:

```mermaid
sequenceDiagram
  autonumber
  participant Router
  participant Once as record_sale_once
  participant Keys as SaveKeys
  participant Add as add_sale
  participant Tx as Transaction
  Router->>Once: content as sent, SaveKey, render_answer
  Once->>Keys: find
  alt same fingerprint and Sale present
    Once-->>Router: Replayed, the stored answer
  else free
    Once->>Add: add_sale (no commit)
    Once->>Router: render_answer(Sale)
    Once->>Keys: hold
    alt SaveKeyTaken
      Once->>Tx: rollback
      Once->>Keys: find, then Replayed or 409
    else held
      Once->>Tx: commit, once
      Once-->>Router: Recorded
    end
  end
```

La huella sale solo de la función de [app/sales/domain/save_key.py](../../app/sales/domain/save_key.py) `fingerprint_of`, sobre el contenido tal como se mandó, que arma solo el router. Una repetición con la misma huella y su Sale presente devuelve la respuesta guardada justo después de buscar la clave, sin leer precios, formato de dinero ni Customer y sin escribir. Otra huella, o una clave cuya Sale fue eliminada, es 409 sale.key_already_used. Tomar la clave corre después de [app/sales/application/record_sale.py](../../app/sales/application/record_sale.py) `add_sale` y antes del único commit, y un rechazo de la venta no deja fila de clave. El router devuelve la respuesta como una respuesta 201 cruda, igual para el primer éxito y para la repetición.

El paso 5 solo ocurre si la venta nombra un Customer. Si el repositorio rechaza una referencia borrada entre tanto, el caso de uso hace `rollback` y vuelve a preguntar antes de rechazar, y esa rama no está dibujada. [app/sales/adapters/sql_sales.py](../../app/sales/adapters/sql_sales.py) `SqlSales` guarda en el paso 8 la venta, sus líneas y el pago en el acto, todos con el id del Business de la sesión (el pago en el acto se inserta con un solo `INSERT … SELECT` guardado que exige un Payment method ofrecido de ese Business; si no hay, el caso de uso responde 404 `payment_method.unavailable`); antes de insertar la venta, y dentro del mismo commit, sube con un solo `UPDATE ... RETURNING` el contador last_sale_number de la fila del Business (una tabla del hexágono de accounts) y el valor devuelto es el número de la venta (docs/adr/0073). La flecha del paso 3 no es una llamada del handler: es una dependencia del router que FastAPI resuelve antes de entrar a él. La tarea del paso 3 la agrega [app/main.py](../../app/main.py) `upkeep_gated`, la lista de dependencias de los routers de ventas, stock, productos y catálogo; si el pedido es rechazado, la tarea se descarta. El paso 12 corre dentro de la tarea que agrega [app/pinned_catalog/adapters/upkeep_trigger.py](../../app/pinned_catalog/adapters/upkeep_trigger.py) `schedule_upkeep`, que antes cierra la sesión de la petición (la que `schedule_upkeep` recibe de [app/db.py](../../app/db.py) `get_session`) para que el upkeep no corra con su conexión tomada. Entre los pasos 6 y 7, el caso de uso resuelve primero todas las líneas (404 si falta una Variety) y aplica a cada línea `Unit.check` con el `VarietyPricing.unit` de su Variety ([app/sales/application/record_sale.py](../../app/sales/application/record_sale.py) `record_sale`, [app/sales/domain/pricing.py](../../app/sales/domain/pricing.py) `VarietyPricing`) antes de `Sale.record`: una línea con más decimales que la Unit rechaza la venta entera con 422 `quantity.too_many_decimals`, sin guardar nada ni gastar un número de venta.

## Un movimiento de stock

Entra mercadería (Stock entry), sale por un retiro (Stock withdrawal) y el nivel se lee ordenando todo en un solo Lot order. Un retiro nunca se rechaza por falta de stock: los lotes posteriores se recalculan en la próxima lectura.

```mermaid
sequenceDiagram
  autonumber
  actor Browser
  participant Router
  participant Entry as record_entry
  participant Catalog as VarietyCatalog
  participant Entries as StockEntries
  participant Tx as Transaction
  participant Withdrawal as record_withdrawal
  participant Reasons as WithdrawalReasons
  participant Withdrawals
  participant Read as read_stock
  participant History as business_history
  participant Order as lots_and_draws
  participant Level as stock_level
  Browser->>Router: POST /stock/entries
  Router->>Entry: record_entry
  Entry->>Catalog: exists
  Entry->>Catalog: units
  Entry->>Entries: add
  Entry->>Tx: commit
  Entry-->>Router: the StockEntry
  Router->>Catalog: units
  Router-->>Browser: 201
  Browser->>Router: POST /stock/withdrawals
  Router->>Withdrawal: record_withdrawal
  Withdrawal->>Catalog: exists
  Withdrawal->>Reasons: get
  Withdrawal->>Catalog: units
  Withdrawal->>Withdrawals: add
  Withdrawal->>Tx: commit
  Withdrawal-->>Router: the WithdrawalView
  Router-->>Browser: 201
  Browser->>Router: GET /stock
  Router->>Read: read_stock
  Read->>History: business_history
  History->>Order: lots_and_draws
  Read->>Level: stock_level
  Read->>Catalog: units
  Read-->>Router: the StockView
  Router-->>Browser: 200
```

**Fuentes**

| Paso | Archivo | Símbolo |
| --- | --- | --- |
| 1 | [app/stock/adapters/router.py](../../app/stock/adapters/router.py) | `record_entry` |
| 2 | [app/stock/application/manage_entries.py](../../app/stock/application/manage_entries.py) | `record_entry` |
| 3 | [app/stock/application/ports.py](../../app/stock/application/ports.py) | `exists` |
| 4 | [app/stock/application/ports.py](../../app/stock/application/ports.py) | `units` |
| 5 | [app/stock/application/ports.py](../../app/stock/application/ports.py) | `StockEntries` |
| 6 | [app/shared/transaction.py](../../app/shared/transaction.py) | `Transaction` |
| 7 | [app/stock/application/manage_entries.py](../../app/stock/application/manage_entries.py) | `record_entry` |
| 8 | [app/stock/application/ports.py](../../app/stock/application/ports.py) | `units` |
| 9 | [app/stock/adapters/router.py](../../app/stock/adapters/router.py) | `record_entry` |
| 10 | [app/stock/adapters/router.py](../../app/stock/adapters/router.py) | `record_withdrawal` |
| 11 | [app/stock/application/manage_withdrawals.py](../../app/stock/application/manage_withdrawals.py) | `record_withdrawal` |
| 12 | [app/stock/application/ports.py](../../app/stock/application/ports.py) | `exists` |
| 13 | [app/stock/application/ports.py](../../app/stock/application/ports.py) | `WithdrawalReasons` |
| 14 | [app/stock/application/ports.py](../../app/stock/application/ports.py) | `units` |
| 15 | [app/stock/application/ports.py](../../app/stock/application/ports.py) | `Withdrawals` |
| 16 | [app/shared/transaction.py](../../app/shared/transaction.py) | `Transaction` |
| 17 | [app/stock/application/manage_withdrawals.py](../../app/stock/application/manage_withdrawals.py) | `WithdrawalView` |
| 18 | [app/stock/adapters/router.py](../../app/stock/adapters/router.py) | `record_withdrawal` |
| 19 | [app/stock/adapters/router.py](../../app/stock/adapters/router.py) | `get_stock` |
| 20 | [app/stock/application/read_stock.py](../../app/stock/application/read_stock.py) | `read_stock` |
| 21 | [app/stock/application/history.py](../../app/stock/application/history.py) | `business_history` |
| 22 | [app/stock/domain/lot_order.py](../../app/stock/domain/lot_order.py) | `lots_and_draws` |
| 23 | [app/stock/domain/stock_level.py](../../app/stock/domain/stock_level.py) | `stock_level` |
| 24 | [app/stock/application/ports.py](../../app/stock/application/ports.py) | `units` |
| 25 | [app/stock/application/read_stock.py](../../app/stock/application/read_stock.py) | `StockView` |
| 26 | [app/stock/adapters/router.py](../../app/stock/adapters/router.py) | `get_stock` |

En el paso 3, y en el 12 para el retiro, se revisa primero la Variety (404); en el 13 el motivo del retiro (404 `stock.withdrawal_reason_not_found`, también si es de otro Business) y recién después las reglas del dominio (422). El paso 22 arma, por Variety, los lotes y los retiros del Stock: fecha primero y después orden de registro, con `rank` para desempatar entre una entrada, una línea de venta y una línea de retiro ([app/stock/domain/lot_order.py](../../app/stock/domain/lot_order.py) `LotOrder`). Los routers de stock también llevan el upkeep de la venta de arriba. El paso 14 es la lectura de las Units de las líneas del retiro: [app/stock/application/manage_withdrawals.py](../../app/stock/application/manage_withdrawals.py) `record_withdrawal` (y `edit_withdrawal` y `read_withdrawal`) llama a [app/stock/application/variety_use.py](../../app/stock/application/variety_use.py) `require_units` después de las revisiones de arriba y antes de `Withdrawals.add` y de `Transaction.commit`, así que un id sin Unit levanta UnitMissing sin guardar nada. [app/stock/application/manage_withdrawals.py](../../app/stock/application/manage_withdrawals.py) `WithdrawalView` (paso 17) lleva las Units de las líneas y el total del retiro por Unit, una cifra por Unit armada con [app/shared/unit.py](../../app/shared/unit.py) `QuantityByUnit` en el caso de uso, sin sumar Units distintas; el router ya no lee las Units del retiro y `WithdrawalOut.of(view)` solo lee la vista. Después de las reglas del dominio, el retiro (alta y edición) lee las Units de todas sus líneas con una sola consulta (la del paso 14, [app/stock/application/variety_use.py](../../app/stock/application/variety_use.py) `require_units`) y [app/stock/application/variety_use.py](../../app/stock/application/variety_use.py) `check_quantities` juzga cada línea con `Unit.check` contra la Unit de su propio Product, al final: más decimales que la Unit son 422 `quantity.too_many_decimals`, y una sola línea rechazada rechaza todo el retiro ([app/stock/application/manage_withdrawals.py](../../app/stock/application/manage_withdrawals.py) `record_withdrawal` y `edit_withdrawal`). Los pasos 8 y 24 son la lectura de la Unit que el router y read_stock hacen para que cada respuesta lleve el unit del Product: el router llama a [app/stock/application/variety_use.py](../../app/stock/application/variety_use.py) `require_units` (una sola consulta de VarietyCatalog.units por petición, sobre los ids que la respuesta nombra; un id sin Unit levanta UnitMissing, un 500, y nunca se asume gramo) y [app/stock/application/read_stock.py](../../app/stock/application/read_stock.py) `read_stock` la llama una vez para armar la Unit de cada Product y `total_by_unit`, una cifra por Unit sin sumar Units distintas ([app/shared/unit.py](../../app/shared/unit.py) `QuantityByUnit`). El paso 4 lee la Unit de la Variety (`VarietyCatalog.units`, una sola consulta del Business; un id ajeno o desconocido responde el mismo 404) y [app/stock/application/variety_use.py](../../app/stock/application/variety_use.py) `check_quantity` la aplica con `Unit.check` a la cantidad tal como llegó (con signo, sin redondear) antes de las reglas de costo y de dominio: más decimales que la Unit son 422 `quantity.too_many_decimals`. [app/stock/application/manage_entries.py](../../app/stock/application/manage_entries.py) `edit_entry` y [app/stock/application/set_threshold.py](../../app/stock/application/set_threshold.py) `set_threshold` hacen la misma lectura (la edición solo si cambió la Variety o la cantidad, según [app/stock/domain/entry.py](../../app/stock/domain/entry.py) `needs_unit_check`).

## Abrir un Business nuevo

El Operator imprime una Invitation, el User la acepta y, en la misma transacción que crea el Business, cada capacidad que siembra algo al abrir lo hace por el puerto `BusinessOpening`; el Onboarding es una de ellas. Después el User avanza con el Onboarding.

```mermaid
sequenceDiagram
  autonumber
  actor Operator
  actor Browser
  participant Cli
  participant Accept as accept_invitation
  participant Opening as CompositeOpening
  participant Seed as OnboardingOpening
  participant Tx as Transaction
  participant Router
  participant Progress as read_progress
  participant Facts as read_facts
  participant Pass as record_pass
  Operator->>Cli: invite-business
  Browser->>Accept: accept the Invitation
  Accept->>Opening: opened
  Opening->>Seed: opened
  Accept->>Tx: commit
  Accept-->>Browser: session token
  Browser->>Router: GET /onboarding-progress
  Router->>Progress: read_progress
  Progress->>Facts: read_facts
  Router-->>Browser: the Progress
  Browser->>Router: POST /onboarding-progress/passes
  Router->>Pass: record_pass
  Pass->>Tx: commit
  Router-->>Browser: the Progress
```

**Fuentes**

| Paso | Archivo | Símbolo |
| --- | --- | --- |
| 1 | [app/accounts/adapters/cli.py](../../app/accounts/adapters/cli.py) | `main` |
| 2 | [app/accounts/application/invitations.py](../../app/accounts/application/invitations.py) | `accept_invitation` |
| 3 | [app/main.py](../../app/main.py) | `CompositeOpening` |
| 4 | [app/onboarding/adapters/opening.py](../../app/onboarding/adapters/opening.py) | `OnboardingOpening` |
| 5 | [app/shared/transaction.py](../../app/shared/transaction.py) | `Transaction` |
| 6 | [app/accounts/application/invitations.py](../../app/accounts/application/invitations.py) | `accept_invitation` |
| 7 | [app/onboarding/adapters/router.py](../../app/onboarding/adapters/router.py) | `get_progress` |
| 8 | [app/onboarding/application/use_cases.py](../../app/onboarding/application/use_cases.py) | `read_progress` |
| 9 | [app/onboarding/application/facts.py](../../app/onboarding/application/facts.py) | `read_facts` |
| 10 | [app/onboarding/adapters/router.py](../../app/onboarding/adapters/router.py) | `get_progress` |
| 11 | [app/onboarding/adapters/router.py](../../app/onboarding/adapters/router.py) | `post_pass` |
| 12 | [app/onboarding/application/use_cases.py](../../app/onboarding/application/use_cases.py) | `record_pass` |
| 13 | [app/shared/transaction.py](../../app/shared/transaction.py) | `Transaction` |
| 14 | [app/onboarding/adapters/router.py](../../app/onboarding/adapters/router.py) | `post_pass` |

`accept_invitation` llama al puerto [app/accounts/application/ports.py](../../app/accounts/application/ports.py) `BusinessOpening` solo en la rama de Business nuevo, antes del único commit (pasos 3 a 5); una Invitation para sumarse a un Business existente no abre nada.

[app/onboarding/application/use_cases.py](../../app/onboarding/application/use_cases.py) `record_pass` guarda y confirma una sola vez, y termina el Onboarding cuando se cumplen los dos pasos obligatorios y cada paso opcional está hecho o pasado; `advance`, en el mismo archivo, hace lo mismo sin registrar un pase.

## Una falla inesperada de la API

Una falla que la app no decidió deja un Error record y contesta lo mismo de siempre más el encabezado marcador. Starlette vuelve a lanzar la excepción, así que uvicorn la escribe en su log, filtrada.

```mermaid
sequenceDiagram
  autonumber
  participant Server
  participant Handler
  participant Failure as record_failure
  participant Recorder as ErrorRecorder
  participant Store as ErrorRecords
  participant Filter as WithoutExceptionText
  Server->>Handler: the unhandled exception
  Handler->>Failure: scope and exception
  Failure->>Recorder: kind, place and route template
  Recorder->>Store: append
  Handler-->>Server: 500 with the marker
  Server->>Filter: the re-raised exception, logged
```

**Fuentes**

| Paso | Archivo | Símbolo |
| --- | --- | --- |
| 1 | [app/main.py](../../app/main.py) | `answer_api_failure` |
| 2 | [app/error_records/adapters/api_failures.py](../../app/error_records/adapters/api_failures.py) | `record_failure` |
| 3 | [app/error_records/application/recorder.py](../../app/error_records/application/recorder.py) | `ErrorRecorder` |
| 4 | [app/error_records/application/recorder.py](../../app/error_records/application/recorder.py) | `ErrorRecords` |
| 5 | [app/main.py](../../app/main.py) | `answer_api_failure` |
| 6 | [app/error_records/adapters/uvicorn_log.py](../../app/error_records/adapters/uvicorn_log.py) | `WithoutExceptionText` |

El filtro que instala `filter_server_log` deja solo el nombre de la clase y, si falla el arranque o el cierre, también el archivo, la línea y la función de cada frame. El handler lo registra `create_app`; el mismo `record_failure` sirve al 500 de un monto guardado que no es entero.

## La copia diaria y su revisión

El Operator corre el comando a mano: ninguna copia está programada. Una corrida hace una Sealed copy, la sube al repositorio privado de copias y, con la subida confirmada, borra las copias vencidas. Con `--check` solo dice si la copia más nueva es reciente. El comportamiento completo está en [daily-copy.md](../product/daily-copy.md).

### Hacer, subir y limpiar

```mermaid
sequenceDiagram
  autonumber
  actor Operator
  participant Command
  participant Drill
  participant Copy
  participant Names
  participant Repo as BackupRepository
  Operator->>Command: python -m scripts.daily_copy
  Command->>Drill: which database is live
  Drill-->>Command: the path of the SQLite file
  Command->>Copy: check_source
  loop until the repository answers, up to the deadline
    Command->>Repo: list_heads
  end
  loop while the database is busy, up to the deadline
    Command->>Copy: snapshot
  end
  Command->>Command: read the clock once
  Command->>Drill: integrity of the copy
  Command->>Drill: row_counts of the copy
  Command->>Names: copy_name
  Command->>Copy: seal
  loop until the push is confirmed, up to the deadline
    Command->>Repo: push
  end
  Command->>Repo: list_heads, one attempt
  Command->>Names: expired, as of the same clock reading
  Names-->>Command: the expired names
  Command->>Repo: delete, one attempt
  Command-->>Operator: the success line
```

**Fuentes**

| Paso | Archivo | Símbolo |
| --- | --- | --- |
| 1 | [scripts/daily_copy.py](../../scripts/daily_copy.py) | `main` |
| 2 | [scripts/drill.py](../../scripts/drill.py) | `resolve_live_database_url` |
| 3 | [scripts/drill.py](../../scripts/drill.py) | `sqlite_path` |
| 4 | [scripts/backup_copy.py](../../scripts/backup_copy.py) | `check_source` |
| 5 | [scripts/backup_repository.py](../../scripts/backup_repository.py) | `list_heads` |
| 6 | [scripts/backup_copy.py](../../scripts/backup_copy.py) | `snapshot` |
| 7 | [scripts/daily_copy.py](../../scripts/daily_copy.py) | `Inputs` |
| 8 | [scripts/drill.py](../../scripts/drill.py) | `integrity` |
| 9 | [scripts/drill.py](../../scripts/drill.py) | `row_counts` |
| 10 | [scripts/newest_backup.py](../../scripts/newest_backup.py) | `copy_name` |
| 11 | [scripts/backup_copy.py](../../scripts/backup_copy.py) | `seal` |
| 12 | [scripts/backup_repository.py](../../scripts/backup_repository.py) | `push` |
| 13 | [scripts/backup_repository.py](../../scripts/backup_repository.py) | `list_heads` |
| 14 | [scripts/newest_backup.py](../../scripts/newest_backup.py) | `expired` |
| 15 | [scripts/newest_backup.py](../../scripts/newest_backup.py) | `expired` |
| 16 | [scripts/backup_repository.py](../../scripts/backup_repository.py) | `delete` |
| 17 | [scripts/daily_copy.py](../../scripts/daily_copy.py) | `main` |

Los pasos 5, 6 y 12 comparten un plazo de diez minutos y cada uno hace al menos un intento. El 13 y el 16 quedan fuera de ese plazo: no se reintentan y cada llamada a git tiene 60 segundos. El paso 16 borra todas las copias o ninguna, en un solo push atómico que nunca se fuerza, y con una lista vacía no ejecuta nada. Los archivos sin cifrar viven en un directorio temporal privado, que se borra después del paso 16 (o apenas algo falla) y antes del 17.

Una falla deja una sola línea fija en stderr, la del paso que falló, y termina con 1. Si falla el borrado de las vencidas, la copia nueva ya está subida y la línea lo dice; una corrida posterior borra lo que haya quedado. Ante SIGINT, SIGTERM o SIGHUP no empieza ningún paso más, el directorio temporal se borra, sale la línea de interrupción del paso y el código es 128 más el número de la señal. Si se juntan varias cosas, gana el aviso de que el directorio temporal puede seguir ahí, después la señal y después la falla.

### Revisar con `--check`

```mermaid
sequenceDiagram
  autonumber
  actor Operator
  participant Command
  participant Names
  participant Repo as BackupRepository
  Operator->>Command: python -m scripts.daily_copy --check
  loop until the repository answers, up to the deadline
    Command->>Repo: list_heads
  end
  Repo-->>Command: the listing
  Command->>Command: read the clock
  Command->>Names: newest_as_of
  Names-->>Command: the newest copy that counts
  Command-->>Operator: the pass line or a failure line
```

**Fuentes**

| Paso | Archivo | Símbolo |
| --- | --- | --- |
| 1 | [scripts/daily_copy.py](../../scripts/daily_copy.py) | `main` |
| 2 | [scripts/backup_repository.py](../../scripts/backup_repository.py) | `list_heads` |
| 3 | [scripts/backup_repository.py](../../scripts/backup_repository.py) | `list_heads` |
| 4 | [scripts/daily_copy.py](../../scripts/daily_copy.py) | `Inputs` |
| 5 | [scripts/newest_backup.py](../../scripts/newest_backup.py) | `newest_as_of` |
| 6 | [scripts/newest_backup.py](../../scripts/newest_backup.py) | `NewestAsOf` |
| 7 | [scripts/daily_copy.py](../../scripts/daily_copy.py) | `main` |

La revisión no abre la base ni escribe en el repositorio. Pasa si la copia del paso 6 tiene como mucho 26 horas. Un listado que no se completa se reintenta hasta diez minutos; uno mal formado, no. Una señal corta la revisión con una línea que no da veredicto y el código 128 más el número de la señal.

## Anular una venta

"Anular" y "Deshacer" comparten una sola mutación de borrado. Vive en la caché, así que termina aunque quien vende salga de la página, y cualquier página de esa venta lee de ahí cómo va. Mientras está pendiente, una página que todavía tiene los datos de la venta la sigue mostrando aunque su propia lectura responda que ya no está. Sin esos datos, muestra la pantalla de venta que ya no está.

Cómo termina depende de dónde se abrió la página. Una que no se abrió desde la cuenta de un Customer va a Ventas. La que se abrió desde la cuenta, mandó el borrado y sigue abierta vuelve un paso, a la tarjeta del Customer. También vuelve así, mientras siga abierta, la página donde se tocó "Anular" cuando la lectura de antes de la pregunta encuentra que la venta ya no está, y la que mandó el borrado cuando este responde que ya no estaba. Cualquier otra página de esa venta abierta desde la cuenta no navega: con el borrado hecho, se queda en la pantalla de venta que ya no está cuando termina su propia lectura, o en su error si esa lectura falló por otro motivo. La regla completa está en [sale-detail.md](../product/sale-detail.md).

Si la página que mandó el borrado desde la cuenta se cierra antes de la respuesta, el aviso es tardío. El registro del envío guarda el resultado y si ya se avisó, y lo consultan la respuesta y el cierre de la página: el que llega segundo actúa, una sola vez. Con el borrado hecho, vuelve a leer también Inicio, Análisis y la vista previa de cobro que estén a la vista y muestra "Sale deleted" donde esté quien vende. Si la venta ya no estaba, vuelve a leer lo mismo sin aviso. Sin conexión o con otra falla no hace nada. Ese camino nunca saca de la caché la tarjeta del Customer ni vuelve a pedir la venta borrada.

```mermaid
sequenceDiagram
    autonumber
    participant Pagina
    participant useVoidSale
    participant API
    participant Caches
    participant Aviso
    Pagina->>useVoidSale: toca "Anular"
    useVoidSale->>API: GET /sales/{id}
    API-->>useVoidSale: la venta, para preguntar
    Pagina->>useVoidSale: confirma
    useVoidSale->>Caches: guarda el registro del borrado, pendiente
    useVoidSale->>API: DELETE /sales/{id}
    Pagina->>Pagina: si su lectura responde que no está y tiene la venta, la sigue mostrando
    API-->>useVoidSale: respuesta del borrado
    useVoidSale->>Caches: si salió bien, marca ventas, stock y clientes como viejos
    Caches-->>useVoidSale: el registro pasa a éxito o a error
    alt la página no se abrió desde la cuenta
        useVoidSale-->>Pagina: con éxito va a Ventas, con aviso solo si lo vio pendiente y nadie avisó antes
    else se abrió desde la cuenta, mandó el borrado y sigue abierta
        useVoidSale-->>Pagina: con éxito le avisa que salga
        Pagina->>Pagina: vuelve un paso, a la tarjeta, con el aviso
    else otra página de esa venta abierta desde la cuenta
        useVoidSale-->>Pagina: con éxito y su lectura terminada, se queda como venta que ya no está
    end
    useVoidSale->>API: si ya la había borrado otro y la página no actuó sobre esa respuesta, la vuelve a leer una vez
    Pagina->>Caches: una asignación que responde tarde pregunta por el borrado
    opt la página que lo mandó desde la cuenta se cerró sin haberlo avisado
        useVoidSale->>useVoidSale: con la respuesta y el cierre, avisa tarde una sola vez
        alt se borró
            useVoidSale->>Caches: vuelve a leer Inicio, Análisis y la vista previa de cobro a la vista
            useVoidSale-->>Aviso: muestra "Sale deleted" donde esté quien vende
            useVoidSale-->>Pagina: una reabierta desde la lista de Ventas va a Ventas sin descartar ese aviso
        else ya no estaba
            useVoidSale->>Caches: hace lo mismo que tras un borrado y relee esas tres, sin aviso
        end
    end
```

### Fuentes

| Paso | Archivo | Símbolo |
| --- | --- | --- |
| 1 | [web/src/screens/ventas/VentaDetalle.tsx](../../web/src/screens/ventas/VentaDetalle.tsx) | askToVoid |
| 2 | [web/src/sales/useVoidSale.ts](../../web/src/sales/useVoidSale.ts) | read |
| 3 | [web/src/api/sales.ts](../../web/src/api/sales.ts) | getSale |
| 4 | [web/src/sales/useVoidSale.ts](../../web/src/sales/useVoidSale.ts) | confirmVoid |
| 5 | [web/src/sales/useVoidSale.ts](../../web/src/sales/useVoidSale.ts) | send |
| 6 | [web/src/sales/useVoidSale.ts](../../web/src/sales/useVoidSale.ts) | useVoidSale |
| 7 | [web/src/screens/ventas/VentaDetalle.tsx](../../web/src/screens/ventas/VentaDetalle.tsx) | readFailed |
| 8 | [app/sales/adapters/router.py](../../app/sales/adapters/router.py) | `delete_sale` |
| 9 | [web/src/api/keys.ts](../../web/src/api/keys.ts) | refreshAfterSaleDeletion |
| 10 | [web/src/sales/useVoidSale.ts](../../web/src/sales/useVoidSale.ts) | useVoidSale |
| 11 | [web/src/screens/ventas/VentaDetalle.tsx](../../web/src/screens/ventas/VentaDetalle.tsx) | onDeleted |
| 12 | [web/src/sales/useVoidSale.ts](../../web/src/sales/useVoidSale.ts) | stepsBack |
| 13 | [web/src/screens/ventas/VentaDetalle.tsx](../../web/src/screens/ventas/VentaDetalle.tsx) | stepBack |
| 14 | [web/src/sales/useVoidSale.ts](../../web/src/sales/useVoidSale.ts) | outcomeNow |
| 15 | [web/src/sales/useVoidSale.ts](../../web/src/sales/useVoidSale.ts) | refetch |
| 16 | [web/src/sales/useVoidSale.ts](../../web/src/sales/useVoidSale.ts) | deletionOf |
| 17 | [web/src/sales/useVoidSale.ts](../../web/src/sales/useVoidSale.ts) | tellLate |
| 18 | [web/src/api/keys.ts](../../web/src/api/keys.ts) | rereadFrozenReads |
| 19 | [web/src/screens/ventas/VentaDetalle.tsx](../../web/src/screens/ventas/VentaDetalle.tsx) | tellDeleted |
| 20 | [web/src/screens/ventas/VentaDetalle.tsx](../../web/src/screens/ventas/VentaDetalle.tsx) | noticeFollows |
| 21 | [web/src/api/keys.ts](../../web/src/api/keys.ts) | refreshAfterSaleDeletion |
