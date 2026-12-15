---
status: draft
---
## Goal

Este issue protege la cifra "You gave away" de Week y Month en Home, que entregó #1489 (parte 2 de GH-1472). Para quien vende, esa cifra es lo que le costaron los Gifts, tomados de sus Lots primero el más antiguo tal como están hoy. El issue suma pruebas de comportamiento por TestClient que demuestran que la cifra sigue el Lot order y forma parte del Cost of goods sold. También confirma la línea "Regalaste" de la captura de muestra y pone `docs/product/results.md` en línea con la línea en plata. Quien vende no ve ningún cambio.

## Acceptance criteria

- Una prueba por TestClient (Caso A) tiene dos Lots de costos distintos, y el Gift es el último Draw de su Product en el Lot order.
  - El `gift_cost` de Week y Month es igual a un dict literal: un monto mayor que 0, sin marcas.
  - Entre dos lecturas del Panel del mismo período, antes y después de eliminar la Sale del Gift, `cost_of_goods` baja exactamente en ese monto literal.
- Una prueba por TestClient (Caso B) tiene un Gift con fecha anterior a una línea vendida.
  - `gift_cost.amount` es igual al costo literal del propio Gift, nunca al de la línea vendida.
  - Después de agregar una Stock entry que cae antes en el Lot order, es igual a un segundo literal, distinto del primero.
- `scripts/design/capture_muestra.py` escribe "Regalaste" como un monto en plata, o "without cost" cuando el monto es nulo. Las dos filas "Regalaste" de la muestra dicen "$ 0" sin nota, y la prueba que corre el script pasa.
- `docs/product/results.md`:
  - describe la línea "You gave away" de Home como Gift cost en plata, con la nota de Pending cost y "without cost" cuando todo está pendiente;
  - en ningún pasaje de Home la describe como una cantidad;
  - conserva el `quantity_gifted` de Analysis.
- `docs/product/results.md` no tiene ninguna línea que le deje trabajo pendiente a #1510, y dice que las capturas de Week y Month de Home no tienen dueño, sin nombrar ningún número de issue nuevo.
- El diff no cambia código de producción, la respuesta de la API, pantallas ni textos de la app, y no commitea nada bajo `docs/api`, `docs/architecture/generated` ni `decisiones.md`.

## Out of scope

- Capturas nuevas de Week o Month de Home, y cualquier cambio al registro de Screen images o a las filas del Mobile check.
- Gifts costeados o pendientes en el negocio de muestra; los datos de la muestra no cambian.
- Casos en parte pendientes o todo pendientes en los Casos A y B.
- Cualquier cambio de comportamiento, pantalla, API o texto de la app.
- Commits bajo `docs/api`, `docs/architecture/generated` o `decisiones.md`.

## Decisions

- El negocio de muestra conserva su Gift sacado de un Lot de Harvest, así que las dos filas "Regalaste" dicen "$ 0" sin nota.
  - Reason: un Gift costeado en la muestra movería cada cifra de la muestra y cada Screen image, sin darle nada a quien vende; los Casos A y B demuestran la cifra con costo.
- No se agregan capturas de Week ni de Month de Home, y `results.md` dice que no tienen dueño.
  - Reason: una fila de captura nueva cambia el registro de Screen images y el Mobile check, que es trabajo aparte que el dueño puede programar.
- Los Casos A y B están costeados por completo y comparan contra montos literales.
  - Reason: lo pendiente en parte y todo pendiente ya lo cubren #1489 y el criterio 25 de `results.md`, así que repetirlo no suma nada.
- El Caso B exige que el segundo literal sea distinto del primero.
  - Reason: si no, la prueba podría pasar aunque la cifra no siga a la Stock entry agregada.
- Solo cambian los pasajes de Home de `results.md`; el `quantity_gifted` de Analysis se queda.
  - Reason: Analysis sigue mostrando la cantidad regalada, así que las dos cifras son medidas distintas a propósito.

## Risks

Las pruebas pueden ser frágiles por las fechas, si los Lots, el Gift y la Stock entry agregada no caen dentro de la misma Week o Month bajo el reloj de prueba.

## Screens

none

## Slices

### gift-cost-lot-order-checks-and-docs

#### Acceptance criteria

- El Caso A por TestClient da un `gift_cost` literal para un Gift que es el último Draw sobre dos Lots de costos distintos, y eliminar su Sale baja `cost_of_goods` exactamente en ese monto.
- El Caso B por TestClient da el costo literal propio del Gift, y pasa a un segundo literal, distinto del primero, después de agregar una Stock entry antes en el Lot order.
- `capture_muestra.py` escribe "Regalaste" en plata, o "without cost" cuando el monto es nulo; las filas de la muestra dicen "$ 0" sin nota.
- `docs/product/results.md` describe "You gave away" de Home solo como plata, conserva el `quantity_gifted` de Analysis, no le deja nada pendiente a #1510 y dice que las capturas de Week y Month de Home no tienen dueño.
- No cambian código de producción, la API, pantallas ni textos de la app, y no hay commits bajo `docs/api`, `docs/architecture/generated` ni `decisiones.md`.

#### Risks

- date-fragile-tests
