---
status: draft
---
## Goal

`GET /panel` devuelve `today.last_7_days` sabiendo dónde empieza la historia del Business, su First record. Un día anterior al First record no tiene cifra (`null`, nunca $0). La serie entera es `null` cuando el Business no tiene historia antes de hoy. Así, el gráfico de una parte posterior de GH-320 puede poner las ventas de hoy al lado de los seis días anteriores sin inventar días en cero. La parte es solo de backend: la usan quienes llevan un negocio chico desde el teléfono y abren Home para saber si hoy es un día bueno o flojo.

## Acceptance criteria

- `read_panel` reutiliza el First record que `scan` ya devuelve y no hace ninguna lectura más; la constante de cantidad de sentencias del Panel no cambia.
- `today_series.last_7_days(buckets, today, first_record)` se calcula en el dominio con los mismos buckets que dan `today.sales`.
- `today.last_7_days` es `null` cuando el Business no tiene First record o cuando su First record es hoy o posterior a hoy.
- En cualquier otro caso, `today.last_7_days` tiene 7 elementos, del más antiguo a hoy, en el día del Business.
- En un día anterior al First record, `sales` es `null`. Desde el First record en adelante, `sales` es el total de las Sales con esa fecha, envío incluido, pagadas o no; un día sin ventas vale 0.
- Una prueba HTTP verifica que el elemento de hoy de `last_7_days` es igual a `today.sales` ("Sold today") de la misma respuesta.
- Una prueba HTTP verifica que los días anteriores al First record tienen `sales` en `null`.
- Una prueba HTTP verifica que `last_7_days` es `null` cuando solo hoy tiene historia.
- `DaySales.sales` es `int | None`, el esquema de respuesta lo mapea y `TodayOut.last_7_days` acepta `null`.
- Se actualizan las aserciones de forma de `/panel` en `tests/test_business_isolation.py` sin perder ninguna comprobación, y la historia de otro Business no cambia la serie.
- `web/src/api/fixtures/panel.json`, las pruebas del Panel y cualquier tipo del front para estos campos aceptan `null`.
- El cuerpo del PR lleva una línea `Breaking-API:` que declara que `today.last_7_days` y el `sales` de cada día pueden ser `null`, y el job `docs` pasa en verde sin editar `docs/api/**` a mano.

## Out of scope

- Cualquier gráfico o pantalla: el gráfico de los últimos 7 días es una parte posterior de GH-320, y el navegador no calcula nada.
- Cualquier otro campo de `/panel`.
- Cambios en Week, Month, Analysis o Sales.

## Decisions

- La serie entera es `null` cuando el First record es hoy o posterior a hoy, no solo cuando es exactamente hoy.
  - Reason: con un First record de fecha futura, hoy quedaría antes del First record y valdría `null`, mientras que "Sold today" es $0. Eso rompería el criterio de que hoy es igual a Sold today. Es la misma regla del punto solo, ampliada a ese caso.
- El First record es cualquier registro del Business (una Sale, una Stock entry, un Stock withdrawal, un Payment o una Expense), así que un día desde él sin ventas vale $0 aunque la primera Sale haya llegado después.
  - Reason: es la definición del glosario y la que ya usa Analysis. Reutilizar el valor de `scan` evita una lectura más y una segunda definición.
- Se declara el cambio de la respuesta de `/panel` con una línea `Breaking-API:` en el PR.
  - Reason: ADR-0066 lo exige para cualquier campo de respuesta que pasa a ser nulo, y la falta de esa línea fue lo que impidió integrar el intento anterior.

## Risks

Si la rama no parte del `origin/master` actual, el chequeo de cambios de API vuelve a fallar por el campo `paid` de las respuestas de Sales, que no tiene nada que ver con esta parte.
Un front que lea `last_7_days` como lista siempre presente fallaría con `null`. Hoy ninguna pantalla lo lee, pero los tipos y el fixture tienen que reflejar el cambio.

## Screens

none

## Slices

### panel-last-7-days-first-record

#### Acceptance criteria

- `today.last_7_days` es `null` sin First record o con el First record hoy o después; si no, tiene 7 días, del más antiguo a hoy, con `sales` en `null` antes del First record y el monto, 0 incluido, desde él.
- Las pruebas HTTP verifican que hoy es igual a Sold today, que los días anteriores al First record son `null` y que el campo es `null` con historia solo de hoy.
- `read_panel` no agrega ninguna lectura; se actualizan las aserciones de aislamiento, las pruebas del Panel y `web/src/api/fixtures/panel.json`.
- El PR declara el cambio con `Breaking-API:` y el job `docs` pasa en verde.

#### Risks

- api-break-undeclared
- stale-base-branch