---
status: accepted
date: 2026-12-09
summary: "Hay un solo rechazo por decimales de más, `quantity.too_many_decimals`, lanzado por `Quantity.of` y por `Unit.check`; `unit.py` importa `quantity.py` y nunca al revés; un chequeo de Unit pasa solo por `Unit.admits` y `Unit.check`"
---

# Un solo rechazo por decimales de más y un chequeo de Unit solo por `admits` y `check`

GH-390, parte 2. ADR-0056 fija que la cantidad se guarda en centésimos y que los decimales de cada Unit solo
validan y muestran. Este ADR deja tres decisiones para que las partes siguientes no las rediscutan.

## Decisión

1. **Un solo rechazo por decimales de más.** `QuantityTooManyDecimals` (subclase de `InvalidQuantity`, en
   `app/shared/quantity.py`) tiene el código `quantity.too_many_decimals` y un mensaje fijo, sin argumento de
   constructor, que nunca lleva el valor mandado. Lo lanzan `Quantity.of` (más de 2 decimales) y `Unit.check`
   (más decimales que la Unit). No hay un segundo código para el mismo error. Un valor que no es un número
   sigue siendo `InvalidQuantity` con `grams.invalid`.
2. **El import va en un solo sentido.** `app/shared/unit.py` puede importar `app/shared/quantity.py`; este
   último nunca importa `unit.py`. Lo fija `tests/architecture/test_quantity_unit_direction.py`.
3. **Un chequeo de Unit solo por `Unit.admits` y `Unit.check`.** Nadie más lee `decimals` para decidir si una
   cantidad se admite. `check` devuelve la misma cantidad o lanza; nunca redondea. Hoy ninguna ruta chequea
   contra la Unit de su Product: eso llega en una parte posterior de GH-390.

`stock.withdrawal_grams_too_precise` se conserva aquí y #1340 lo retira.

## Consecuencias

- La API cambia el código de inmediato, sin período en que responda los dos; el único cliente es el front
  propio, que sale en el mismo cambio y muestra el mismo texto que antes.
- ADR-0056 no se edita.
