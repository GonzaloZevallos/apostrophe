---
status: draft
---
## Goal

Agregar `customer.type_name` a la fila de la lista de ventas de la API (`SaleOut`): el nombre actual del Customer type del Customer de la venta, condicionado por el interruptor Customer types. Sirve a la vendedora que recorre su lista de Sales en el teléfono y quiere reconocer a quién le vendió sin abrir el Customer; una parte posterior lo va a mostrar en la tarjeta de Sales. Esta parte no cambia ninguna pantalla.

## Acceptance criteria

- Con Customer types apagado, `customer.type_name` es null en toda fila, también para un Customer del VIP type, y en el mismo test `vip` no cambia.
- `type_name` es null para una venta sin Customer y para un Customer sin tipo.
- Con Customer types encendido, la fila muestra el nombre actual del tipo del Customer.
- Un tipo renombrado por su ruta se lee con su nombre nuevo.
- `PUT /api/sales/{id}/customer` muestra el tipo del Customer recién asignado.
- `GET /api/sales/{id}` no tiene la clave `type_name`; `SaleDetailOut` sigue con `SaleCustomerOut` y `SaleCustomerOut.vip` no cambia.
- Las respuestas de `POST /api/sales` y `PUT /api/sales/{id}/customer` son iguales, campo por campo, a la fila de la lista para la misma venta.
- Un Customer del primer Business apuntado por el motor a un tipo creado en el segundo Business con `other_client` da `type_name` null.
- `SqlSales._views` trae el nombre con un `outerjoin` a `CustomerTypeRow` acotado al `business_id` propio y nunca lee las Pricing settings; el interruptor se aplica solo en `customer_type_name_shown` de `app/sales/application/view_sales.py`.
- `tests/sales/test_list_cost.py` fija 10 sentencias (7 sin Customer), con el comentario que suma "the pricing settings (1)"; la igualdad entre 30 y 300 ventas y el control del plan siguen, sin nada por fila.
- `web/src/api/fixtures/sale.json` lleva `customer.type_name` y los fixtures del detalle no; está declarado nullable en `tests/contract_nullable.py`; `type_name: string | null` es obligatorio solo en el tipo del Customer de la lista en `web/src/api/sales.ts`; los chequeos de forma del contrato pasan.
- No hay cambios en `docs/api/**`, ni WalkState, ni infractores, ni `front-exclude.json`.
- pytest, mypy --strict, ruff, el type-check del front, oxlint y vitest pasan sin silenciar nada.
- El cuerpo del pull request lleva, en una línea propia, `Breaking-API: additive: GET /sales, POST /sales and PUT /sales/{id}/customer return the customer as SaleListCustomerOut, which adds the nullable type_name; id, name and vip are unchanged`, y el job `docs` pasa.

## Out of scope

- Mostrar el Customer type en la tarjeta de Sales o en cualquier pantalla.
- Agregar `type_name` al detalle de la venta o al Sale bill.
- Cambiar `vip`, la cotización, las Pricing rules o la copia del nombre del tipo guardada en cada Sale line.
- Filtrar u ordenar la lista por Customer type.
- Mostrar `paid` en pantalla.
- Editar `docs/api/**` a mano.

## Decisions

- `type_name` es el nombre actual del tipo, no el que cotizó la venta.
  - Reason: la Pricing rule de cada Sale line ya guarda su propia copia del nombre que nunca sigue un renombre; el trabajo es reconocer a quién se le vendió, no explicar el precio.
- Un tipo de otro Business da null, aunque solo se pueda construir como estado imposible en un test.
  - Reason: la regla de aislamiento del Brief es una restricción dura: nada de otro Business ni señal de que existe.
- La declaración `Breaking-API:` va en el cuerpo del pull request, en una línea propia, nunca en un commit.
  - Reason: ADR-0066 y `scripts/docs/api_breaks.py` leen solo el cuerpo del PR; la corrida anterior no aterrizó por eso.
- La definición se consolida en `payment-state.md`, junto a la parte 1 de GH-1278.
  - Reason: ese archivo ya define la fila de la API de ventas para GH-1278 y la tarjeta de Sales que va a mostrar el tipo.

## Risks

- El job `docs` falla de nuevo si la línea `Breaking-API:` no está en el cuerpo del pull request antes de volver a correr CI.
- Una lectura de las Pricing settings fuera del pedido único, o una lectura por fila, rompería el conteo fijado de sentencias.
- sales.md, criterio 56, queda con la cifra vieja de 9 sentencias hasta que se toque ese archivo.

## Screens

none

## Slices

### sale-list-customer-type-name

#### Acceptance criteria

- `customer.type_name` aparece en las filas de `GET /api/sales`, `POST /api/sales` y `PUT /api/sales/{id}/customer` con el nombre actual del tipo solo con Customer types encendido, y es null con el interruptor apagado, sin Customer, sin tipo o con un tipo de otro Business.
- `GET /api/sales/{id}` no tiene la clave `type_name` y `vip` no cambia.
- `tests/sales/test_list_cost.py` fija 10 y 7 sentencias, con la igualdad entre 30 y 300 ventas intacta.
- Los fixtures, `tests/contract_nullable.py` y los tipos del front están actualizados y todos los chequeos pasan sin silenciar nada.
- El cuerpo del pull request lleva la línea `Breaking-API:` y el job `docs` pasa.

#### Risks

- breaking-api-declaration-in-pr-body
- pinned-statement-count