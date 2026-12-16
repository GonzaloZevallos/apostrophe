---
status: accepted
date: 2026-12-08
summary: "el Bulk minimum lo alcanza la Bulk basis de la venta entera, no cada línea, y lo registrado no se vuelve a cotizar"
---

# The Bulk minimum is reached by the whole Sale

GH-1329. ADR-0034 decía que una línea toma el Bulk price cuando "the line reaches the bulk minimum": el mínimo se
medía línea por línea. El dueño decidió el 2026-12-08 que el Bulk minimum lo alcanza la venta entera, no cada
línea, y GH-1331 (parte 1 de GH-1329) lo publicó. Este ADR deja asentada la regla para que el código, los docs y
los tests hablen de lo mismo. Si la redacción vieja de ADR-0034 quedara sola, alguien podría tomar el
comportamiento actual por un error y "arreglarlo" de vuelta a la regla por línea, y eso cobraría de más a clientes
que se ganaron el precio por volumen.

## Decisión

1. **La Bulk basis es la suma exacta, en centésimos, de las cantidades** de las líneas de la Sale que cumplen las
   cuatro condiciones a la vez: no son un regalo, no tienen Special price, su Product tiene un Bulk price en la
   fecha de la Sale y su cantidad está por encima de 0. Nunca se redondea.
2. **Las líneas del mismo Product suman juntas**, y una línea cotizada por su Customer type también suma.
3. **Cada línea toma el Bulk price de su propio Product cuando la Bulk basis llega al Bulk minimum de su propio
   Product.** El total de la línea y su Special price siguen usando su propia cantidad.
4. **La precedencia no cambia**: primero el regalo, después el Special price, y después el más bajo entre el
   precio del Customer type, el Bulk price y el precio de lista. Un empate entre tipo y bulk se guarda como el
   tipo. Con el interruptor Bulk price apagado, la línea recibe lista.

## Consecuencias

- **No hay migración.** Las Sales registradas nunca se vuelven a cotizar: conservan su regla, su precio y su
  total, aunque hayan sido cotizadas con el mínimo por línea. Nada recalcula una Sale ya guardada.
- **Enmienda ADR-0034**, no la reemplaza: se cambia solo la cláusula "the line reaches the bulk minimum". El resto
  de ADR-0034 (los interruptores en su tabla y la regla aplicable más baja) sigue vigente.
- La suma se calcula una sola vez por Sale, al registrarla, sobre las líneas tal como llegan y antes de cotizar.

## Resuelto en GH-1393

La suma es por Unit y nunca se convierte: sumar gramos con unidades no tiene sentido, así que la Bulk basis de una línea cuenta solo las líneas de su misma Unit.

- `bulk_basis` (dominio, `app/sales/domain/pricing.py`) devuelve un `QuantityByUnit`.
- `bulkBasis` (front, `web/src/sales/pricing.ts`) devuelve un mapa por Unit, con claves que salen solo del resultado no nulo de `productUnitOf`, y toda lectura pasa por `basisOf`, que da 0 para una Unit nula o sin líneas.
- `rowPrices`, de la lista de productos dentro de New sale que ninguna ruta monta, suma su paso fijo solo a la Unit de su propio Product, y solo cuando la cotización tiene Bulk price y la Unit es válida.
- Una línea sin Unit válida nunca toma Bulk y no suma a ninguna Unit.
