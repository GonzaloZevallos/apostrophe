---
status: draft
---
## Goal

Las respuestas de un Stock withdrawal (registrar, leer y editar) suman `total_quantity_by_unit`: el total del retiro como una entrada por Unit, armado con `QuantityByUnit` en el caso de uso de stock. Así una cifra que suma cantidades de varios Products nunca suma kilogramos más unidades. Es un paso solo de API, que se suma a lo que hay, para el cliente web que construyen las partes posteriores de GH-1376. El vendedor lo aprovecha cuando las pantallas de retiro muestren la cifra. `total_quantity` sigue en la respuesta.

## Acceptance criteria

- POST, GET y PUT de un retiro responden `total_quantity_by_unit`, con una entrada por Unit presente, en el orden del enum de Unit y sin las Units en cero. Se prueba con TestClient en los tres caminos.
- Un retiro solo en gramos da una sola entrada en gram.
- Una línea en kilogramos y otra en unidades dan dos entradas en el orden del enum, nunca sumadas.
- Una línea cuyo Product se archivó después del retiro cuenta en su propia Unit.
- Dos líneas en la misma Unit se suman en una entrada.
- Cada respuesta pasa `assert_matches_fixture(..., "withdrawal")`. El fixture `withdrawal` conserva `total_quantity` y agrega `total_quantity_by_unit`.
- `_viewed` en `app/stock/application/manage_withdrawals.py` lee las Units con `require_units` a través del puerto `VarietyCatalog`, acotado al Business. Si falta la Unit del Product de una línea, lanza `UnitMissing` y nunca devuelve una Unit por defecto.
- `WithdrawalView` tiene `units: dict[int, Unit]` y `total_quantity_by_unit: QuantityByUnit`. `WithdrawalOut.of(view)` no recibe un parámetro `units`, y `_line_units` ya no existe en `app/stock/adapters/router.py`.
- Ningún código de dominio ni de esquema suma cantidades de Products distintos.
- El snapshot de OpenAPI incluye el campo nuevo, y `tests/contract_nullable.py` también, si lista campos. Si `web/src/api/contract.json` se genera desde el snapshot, está regenerado y no editado a mano.
- La lista de movimientos que lee "All entries", con una Stock entry en kilogramos, coincide con el fixture `movements`, que tiene una fila en kg.
- `cost_per_gram` responde 4000 para una Purchase en kilogramos de costo 5000 y cantidad 1,25, y 300 para una Purchase en unidades de costo 900 y cantidad 3.
- No cambia ningún campo, propiedad, esquema, fixture ni pantalla de `total_quantity` de las Sales.
- Pasan pytest, mypy --strict, ruff y las pruebas de arquitectura. No se commitea nada de `docs/api/**`, `docs/architecture/generated/**` ni `docs/architecture/decisiones.md`.

## Out of scope

- Mostrar el total por Unit de un retiro en cualquier pantalla.
- Retirar `total_quantity` de la respuesta del retiro.
- Cualquier cambio a `total_quantity` de las Sales.
- Las invariantes de pantalla de GH-1376: `quantityText`, `isUnit` y las funciones de copy.

## Decisions

- Una línea cuya Unit no se encuentra es un error (`UnitMissing`) y nunca toma gram ni otra Unit por defecto.
  - Reason: criterio 4 del brief, "Assume nothing". Gram no puede ser un valor por defecto escondido.
- El job termina cuando cada respuesta de retiro lleva el total por Unit correcto. Esta parte es solo de API y se puede entregar sola.
  - Reason: mantiene la parte aditiva y segura, y deja las pantallas para las partes posteriores de GH-1376.
- `UnitMissing` se prueba a nivel caso de uso, sin fijar una respuesta HTTP nueva.
  - Reason: el pedido no define qué responde por HTTP, y esta parte no cambia ese manejo.

## Risks

Un archivo de contrato generado editado a mano, en lugar de regenerado, haría que el contrato del front se desvíe del snapshot.
Si `_viewed` lee las Units fuera del puerto acotado al Business, podría romper el aislamiento entre Businesses.

## Screens

none

## Slices

### withdrawal-total-quantity-by-unit

#### Acceptance criteria

- POST, GET y PUT de un retiro responden `total_quantity_by_unit` en el orden del enum, sin Units en cero, y nunca suman Units distintas. Lo prueban los casos de solo gramos, kilogramos más unidades, Product archivado después y misma Unit sumada, cada uno contra el fixture `withdrawal`.
- `_viewed` arma el total con `require_units` y `QuantityByUnit`, y lanza `UnitMissing` cuando falta una Unit.
- `total_quantity` sigue en la respuesta del retiro, y los campos de las Sales no se tocan.
- El snapshot de OpenAPI, el fixture `movements` con una fila en kg y las cifras fijadas de `cost_per_gram` (4000 y 300) pasan.
- Pasan pytest, mypy --strict, ruff y las pruebas de arquitectura.

#### Risks

- generated-contract-hand-edited
- business-scope-of-unit-lookup