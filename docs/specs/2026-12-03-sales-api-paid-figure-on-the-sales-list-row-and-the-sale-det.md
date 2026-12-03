---
status: draft
---
## Goal

Agregar a la API de ventas la cifra `paid`: lo que el Settlement ya cubrió de una Sale pagada en parte. Así las pantallas de la parte 2 de GH-1278 pueden mostrarle a la vendedora cuánto de una Sale ya está cubierto junto a cuánto se debe todavía, sin que abra la cuenta del Customer ni haga la cuenta. Esta parte no cambia ninguna pantalla.

## Acceptance criteria

- `SalePayment.paid` en `app/sales/domain/sale_bill.py` es una propiedad de solo lectura: da `total - still_owed` para `PaymentState.PART_PAID` y None para cualquier otro estado. Nunca se guarda.
- Un test unitario de dominio muestra que en una Sale pagada en parte `paid` es el total menos `still_owed` y que `paid + still_owed == total`.
- Un test unitario de dominio muestra que `paid` es None en una Sale pagada y en una sin pagar.
- Un test unitario muestra que `view_payment` devuelve None cuando una Sale no pagada tiene un `still_owed` fuera del rango entre 0 y el total. No se agrega ninguna rama nueva y ningún test arma un `SalePayment` pagado en parte fuera de rango.
- `SaleOut` y `SaleDetailOut` llevan `paid: MoneyOut | None`, armado por `_paid_out` (junto a `_owed_out`). `_paid_out` lee solo `payment.paid` y da null, nunca 0, cuando no hay pago.
- En el test de todos los estados de `tests/sales/test_payment_state_api.py`, en la lista y en el detalle, `paid` más `still_owed` da el total contra `_settlement(engine, customer)`.
- Las Sales pagadas y las sin pagar dan `paid` null en la API.
- Con `_bend`, una entrada que se cae y una que queda fuera del rango entre 0 y el total dan `paid` null en `GET /api/sales`, `GET /api/sales/{id}` y `PUT /api/sales/{id}/customer`, y las demás filas no cambian.
- Los cuerpos de `POST /api/sales` y `PUT /api/sales/{id}/customer` son iguales a la fila de la lista de la Sale, `paid` incluido.
- `BillPayment` y `BillPaymentOut` del Sale bill no cambian.
- Ningún router, schema, ayuda de tests ni código del front resta `still_owed` del total.
- `paid` está en los fixtures `web/src/api/fixtures/sale.json`, `sale-detail.json` y `sale-detail-gift.json`, y figura como nullable en `tests/contract_nullable.py`. Los controles de forma del contrato pasan.
- `web/src/api/sales.ts` declara `paid` obligatorio y nullable en los tipos de la lista y del detalle, con el tipo de dinero que ya existe. `saleWith.ts`, `statesSales.ts` y cada fake que marque el type-check lo incluyen.
- Ningún WalkState, entrada de la lista de infractores, cambio en front-exclude ni edición de `docs/api/**`.
- pytest, mypy --strict, ruff, el type-check del web, oxlint y vitest pasan sin silenciar nada.

## Out of scope

- Mostrar `paid` en cualquier pantalla (la lista de Sales o el detalle): es de la parte 2 de GH-1278.
- Cualquier texto nuevo o modificado para el usuario.
- Cambios en el Sale bill, en `docs/api/**`, en el Balance, en el Total owed o en Sales still owing.
- Un caso especial para el Deposit de GH-1063.

## Decisions

- `paid` es lo que el Settlement cubrió de esa Sale, no lo que el Customer entregó por ella.
  - Reason: un solo Payment puede repartirse entre varias Sales empezando por la deuda más antigua, así que llamarlo lo entregado por la Sale le diría a la vendedora algo falso.
- `paid` es null, nunca $0, en una Sale pagada, en una sin pagar y en una cuyo pago no se puede mostrar.
  - Reason: null significa "sin cifra" y un $0 le haría leer una cobertura que no existe.
- La resta vive solo en `SalePayment.paid`, a partir del mismo Payment state que `still_owed`.
  - Reason: una sola fuente garantiza que paid más still owed da el total en todas las respuestas, sin brecha de redondeo.
- La capacidad que lleva la definición es `payment-state.md`, y se amplía el término Payment state del glosario.
  - Reason: `paid` es un dato del Payment state, junto a `still_owed`. No es un concepto nuevo.

## Risks

Que algún fake del front o un helper de tests calcule `paid` restando `still_owed` del total en lugar de tomar el valor del servidor. Eso rompería el criterio de una sola fuente sin que falle ningún test.
Que un fixture o un fake quede sin `paid` y el type-check o el control de contrato lo marque recién en CI.

## Screens

none

## Slices

### sales-api-paid-figure

#### Acceptance criteria

- `SalePayment.paid` da `total - still_owed` solo para PART_PAID y None para los demás estados, con tests de dominio que muestran que `paid + still_owed == total`.
- `GET /api/sales`, `GET /api/sales/{id}`, `POST /api/sales` y `PUT /api/sales/{id}/customer` devuelven `paid`, que es null en las Sales pagadas, en las sin pagar y en las fuera de rango con `_bend`, y es igual en todas las respuestas para la misma Sale.
- Los fixtures, `contract_nullable.py`, `web/src/api/sales.ts`, `saleWith.ts`, `statesSales.ts` y los fakes llevan `paid` obligatorio y nullable. Ninguno resta `still_owed` del total.
- pytest, mypy --strict, ruff, el type-check del web, oxlint y vitest pasan sin silenciar nada.

#### Risks

- front-fake-recomputes-paid
- missing-paid-in-fixture
