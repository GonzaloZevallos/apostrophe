## Jobs

**Cuando** defino el precio de un Product y cobro menos por unidad cuanto más se llevan, **quiero** que la app revise mis escalones por cantidad y me diga cuál está mal y por qué, **para** corregirlo en el momento y guardar precios que cobren lo que quise. (Parte 6 de GH-1762. Esta parte entrega solo las reglas y los textos: quien vende no ve ningún cambio hasta que un issue posterior los conecte al formulario de precio).

# Bulk steps

Un Bulk step es un par de mínimo y precio por unidad: desde esa cantidad, rige ese precio. Este archivo define cómo se leen y se revisan las filas de escalones del formulario de precio. Cómo se arma la cantidad que se compara con un mínimo está en bulk-basis.md.

## Estado

- Las reglas viven en `web/src/screens/varieties/bulkStepRules.ts`, un módulo puro, sin React.
- **Ninguna pantalla lo usa todavía.** Está en `web/scripts/docs/front-exclude.json` hasta que el formulario lo importe; la parte que lo conecta saca la entrada (D-62e6dc23).
- El formulario de precio de hoy sigue con un solo Bulk price y un solo Bulk minimum, con sus mensajes de siempre.
- Hoy, para cobrar un tercer precio por cantidad, quien vende tendría que tipear un Special price en la Sale line. Se infiere del glosario; no se observó.

## El formulario de precio

- **Filas.** Una fila es un mínimo y un precio, tal como se tipearon. La lista tiene de 1 a 5 filas.
- **Agregar.** Con 5 filas, agregar no hace nada.
- **Quitar.** Las filas siguientes suben un lugar. Quitar la única fila deja una fila en blanco.
- **Cambios.** La lista cambió cuando es distinta de una sola fila en blanco.
- **Filas en blanco.** Un campo con solo espacios está en blanco. Una fila completamente en blanco se saltea, pero cuenta en la numeración de la pantalla.
- **Sin Bulk price.** Todas las filas en blanco es válido: el precio no tiene Bulk price. No es un rechazo.

## Registrar los escalones

- **Todo o nada.** Si alguna fila se rechaza, no se manda ningún escalón. Si no, se mandan exactamente las filas completas, en el orden de la pantalla, como `{ price, minimum }`.
- **Nunca se ordena ni se corrige** lo que se tipeó. Los valores van en la forma que devuelven los lectores compartidos: "1,5" se manda como `1.5`.
- **Un rechazo por fila**, el primero que corresponda en este orden:

| Orden | Cuándo | Texto en pantalla |
|---|---|---|
| 1 | Solo está completo el mínimo o el precio | Step N: enter a minimum and a price |
| 2 | El mínimo no es un número, es cero o menos, o es demasiado grande con los decimales bien | Step N: check the minimum |
| 3 | El precio no es un número, es cero o menos, o es demasiado grande para guardarse exacto con los decimales bien | Step N: check the price |
| 4 | El mínimo es mayor que cero y tiene más decimales que los que admite la Unit del Product | Step N: the minimum has too many decimals |
| 5 | El precio es mayor que cero y tiene más decimales que los del Money format, también cuando son 0 | Step N: the price has too many decimals |
| 6 | El mínimo no es mayor que el de la fila anterior | Step N: the minimum must be higher than in step M |
| 7 | El precio no es menor que el List price | Step N: the price must be below the list price |
| 8 | El precio no es menor que el de la fila anterior | Step N: the price must be lower than in step M |

- **N** es el número de la fila en pantalla, con las filas en blanco contadas.
- **M** es la fila anterior más cercana que no está completamente en blanco, aunque esa fila esté mal. Nunca se busca más atrás.
- **Comparaciones.** Un valor se compara solo si pasa sus propios chequeos. Si falla uno de los dos lados, se saltea solo esa comparación y el resto de los chequeos de la fila sigue. Una fila anterior que solo está fuera de orden se compara igual.
- **List price.** Si no se puede leer, el chequeo 7 se saltea en todas las filas. Este módulo no dice nada sobre el List price: lo informa su propio campo.
- **Nunca se repite lo tipeado** en un mensaje.

### Cómo se leen los números

- Los decimales se cuentan como se tipearon, ceros finales incluidos: "1,0" tiene decimales de más en `unit`.
- Un cero es cero con cualquier cantidad de decimales: "0,000" muestra "check the minimum" o "check the price".
- En un mínimo, el punto es decimal: "1.000" tiene decimales de más.
- En un precio, el punto vale lo mismo que en los demás campos de dinero: "1.500" es mil quinientos. Con 0 decimales, un punto mal agrupado ("1500.500") muestra "check the price".
- Un mínimo es demasiado grande con más de 13 dígitos enteros, sin contar los ceros a la izquierda: el mismo tope que los demás campos de cantidad (quantity.md). "10000000000000" muestra "check the minimum".
- Los decimales de más ganan sobre el tamaño, en el mínimo y en el precio: un número mayor que cero, demasiado grande y con decimales de más muestra "too many decimals".
- Los lectores compartidos de dinero y de gramos no cambian en ningún otro lugar.

## Rechazos del servidor

El mismo error se muestra en la misma fila y con las mismas palabras, lo rechace la app o el servidor. El `step` del servidor cuenta desde 1 sobre los escalones enviados, y se traduce a la fila de la pantalla.

| Código | Texto en pantalla |
|---|---|
| `variety.bulk_step_incomplete` | Step N: enter a minimum and a price |
| `variety.bulk_step_minimum_invalid` | Step N: check the minimum |
| `variety.bulk_step_price_invalid` | Step N: check the price |
| `variety.bulk_step_minimum_not_higher` | Step N: the minimum must be higher than in step M |
| `variety.bulk_step_price_not_lower` | Step N: the price must be lower than in step M |
| `variety.bulk_step_price_not_below_list` | Step N: the price must be below the list price |
| `quantity.too_many_decimals`, solo con `step` | Step N: the minimum has too many decimals |
| `money.too_many_decimals`, solo con `step` | Step N: the price has too many decimals |
| `variety.bulk_steps_too_many`, con o sin `step` | A price can have up to 5 steps |

- El último es un error del formulario entero y no nombra ninguna fila.
- Un código o un `step` desconocidos no dan fila ni mensaje. Tampoco un código que necesita un escalón anterior cuando llega para el primero. Nunca se adivina una fila.
- Los códigos se buscan como texto simple, porque todavía no están en `contract.json`.

## Métricas

1. **La fila correcta.** Todo rechazo de un escalón nombra la fila que se ve en pantalla, también con filas en blanco en el medio, y nunca repite lo tipeado.
2. **Las mismas palabras.** Cada código del servidor de la tabla da la misma fila y el mismo texto que el rechazo local del mismo error.
3. **Se manda lo que se tipeó, o nada.** Una lista válida manda todas las filas completas en el orden de la pantalla; una con algún rechazo no manda ninguna.
4. **Nada visible cambia en esta parte.** Ninguna pantalla importa el módulo, y los campos de precio de hoy conservan sus mensajes.
