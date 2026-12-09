---
status: draft
---
## Goal

Cada Payment nuevo guarda quién lo registró, así los Businesses con varios Users pueden saber después quién cobró cada Payment, aunque esa persona ya no esté. Vale para un Payment posterior registrado con Record payment y para un On-the-spot payment guardado con su Sale: el Payment guarda al User de la Session como su Recorder (User, iniciales y `recorded_at`). Es la parte 2 de 3 de GH-1057: guarda el dato y no muestra nada; mostrarlo es la parte 3.

## Acceptance criteria

- Después de Record payment, `recorded_by_app_user_id` y `recorded_by_initials` del Payment tienen al User de la Session y sus iniciales, según se lee con el engine.
- Después del POST de una Sale pagada en el momento, su On-the-spot payment tiene al User de la Session, sus iniciales y el `recorded_at` de la Sale.
- Un User que se suma con la Invitation de unirse, con un email cuya parte local es una letra y 40 marcas combinantes, registra un Payment posterior y una Sale pagada en el momento. Los dos responden 2xx y las iniciales guardadas tienen como máximo 32 caracteres.
- Un Spreadsheet import deja `recorded_by_app_user_id` y `recorded_by_initials` en null en cada Payment que carga.
- Un segundo User del mismo Business le asigna un Customer a una Sale sin Customer, y las dos columnas y el `recorded_at` de su On-the-spot payment quedan idénticos.
- El router de payments y el router de sales toman `CurrentRecorder`. Ningún router calcula iniciales, y ningún pedido lleva quién registró ni un id de User.
- Ninguna UPDATE sobre `payment` toca `recorded_by_app_user_id`, `recorded_by_initials` ni `recorded_at`.
- El snapshot de OpenAPI, las respuestas de Payments, Sales y la cuenta, las filas de la cuenta y `ledger_key` quedan sin cambios.

## Out of scope

- Mostrar quién registró un Payment en una respuesta de la API o en pantalla: la parte 3 de GH-1057.
- Completar quién registró los Payments anteriores o los importados.
- Cualquier fallback o marcador de iniciales fuera de la regla única de `app/accounts/domain/recorder.py`.
- Migraciones: las columnas ya existen desde `0036_payment_recorder`.
- Roles o permisos dentro de un Business.

## Decisions

- No se completa quién registró los Payments anteriores, ni siquiera con el único User de un Business con un solo User.
  - Reason: un registrador supuesto rompería la promesa del job de que el Recorder es la persona que registró el Payment en ese momento.
- Las iniciales salen solo de `recorder_initials`, sin un marcador propio de esta parte. El `?` existente para una parte local hecha solo de U+FEFF se mantiene.
  - Reason: los Invariants 1, 4 y 5 ya deciden que todo email aceptado da un Recorder. Un segundo fallback haría dos reglas que se pueden contradecir.
- Eliminar y volver a registrar una Sale o un Payment da un Recorder nuevo con el User que lo registra.
  - Reason: un Payment se elimina y se vuelve a registrar, nunca se edita, así que el registro nuevo es un hecho nuevo.
- Que el User sea del mismo Business lo garantiza el camino de escritura (`CurrentRecorder` desde la Session), no el esquema.
  - Reason: la FK es simple. Tomar el Recorder solo de la Session es lo que impide que un Business mezcle Users de otro.

## Risks

- Si el puerto de `Sales.add` o `insert_later` vuelve opcional el Recorder para que lo use el Spreadsheet import, un camino de la API podría guardar un Payment sin Recorder sin que nadie lo note.
- Una UPDATE existente sobre `payment` (por ejemplo, en la asignación de Customer) podría reescribir la fila entera y tocar las columnas de quién registró.

## Screens

none

## Slices

### store-payment-recorder

#### Acceptance criteria

- Record payment y una Sale pagada en el momento guardan al User de la Session, sus iniciales y `recorded_at` en el Payment. El On-the-spot payment usa el `recorded_at` de su Sale.
- Un email con una letra y 40 marcas combinantes registra los dos con 2xx, y las iniciales guardadas tienen como máximo 32 caracteres.
- El Spreadsheet import deja las dos columnas en null.
- Asignar un Customer a una Sale sin Customer deja las dos columnas y `recorded_at` idénticos.
- Ninguna respuesta de la API ni el snapshot de OpenAPI cambian.

#### Risks

- optional-recorder-port
- update-rewrites-recorder-columns