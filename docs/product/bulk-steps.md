## Jobs

**Cuando** un Customer se lleva cantidades más grandes, **quiero** que el precio de un Product baje un poco más en cada cantidad que fijé, **para** cobrar el precio por volumen que ofrezco sin sacarlo de memoria ni tipear un Special price. (GH-1762. La parte 1 solo lo prepara: quien vende todavía no recibe nada nuevo).

**Cuando** defino el precio de un Product y cobro menos por unidad cuanto más se llevan, **quiero** que la app revise mis Bulk steps y me diga cuál está mal y por qué, **para** corregirlo en el momento y guardar precios que cobren lo que quise. (Parte 6 de GH-1762. Esta parte entrega solo las reglas y los textos: quien vende no ve ningún cambio hasta que un issue posterior los conecte al formulario de precio).

# Bulk steps

Los **Bulk step**s de una **Price entry**: cada uno es un **Bulk price** con su **Bulk minimum**, y juntos dicen cómo baja el precio de un **Product** a medida que crece la cantidad. "Cantidades más grandes" es la **Bulk basis** de la Unit del Product en la Sale entera, nunca la cantidad de una sola Sale line. Cómo se arma esa suma está en bulk-basis.md y no cambia.

Hoy una Price entry se registra con un solo Bulk step como máximo. Supuesto, no confirmado con quienes venden: quien ofrece más de un precio por volumen tipea un Special price de memoria, y esas líneas no cuentan para la Bulk basis.

## Comportamiento

### Reglas de los Bulk steps

- Una Price entry tiene de 0 a 5 Bulk steps, ordenados del Bulk minimum más bajo al más alto.
- Cada Bulk price y cada Bulk minimum es mayor que 0.
- Los Bulk minimums suben estrictamente y los Bulk prices bajan estrictamente: dos iguales se rechazan.
- Cada Bulk price es menor que el List price de la misma Price entry.
- La app nunca reordena: los Bulk steps en el orden equivocado se rechazan.
- Una regla rota se rechaza con `variety.price_entry_invalid` y un mensaje fijo que nunca repite un valor. El rechazo todavía no dice la posición del Bulk step.
- Las Price entries que ya existían cumplen estas reglas, así que ninguna queda inválida.

### Qué se puede registrar

- Un pedido acepta solo `bulk_price` y `bulk_minimum`, que van juntos o no van. Con ellos la Price entry tiene un Bulk step; sin ellos, ninguno.
- El Spreadsheet import también registra un Bulk step como máximo.
- Lo guardado no cambia: hay lugar para un solo Bulk step. Si una Price entry con más de uno llega al guardado, falla a la vista y nunca pierde un Bulk step en silencio.

### Qué muestran las respuestas

- Cada precio de una respuesta lleva `steps`, una lista de `{price, minimum}` con el Bulk minimum más bajo primero. Vale para `GET /api/products`, `GET /api/products/{id}` y `GET` y `POST /api/products/{id}/prices`, con el Current price de un Product incluido.
- Una Price entry sin Bulk price responde una lista vacía, nunca un campo ausente.
- `bulk_price` y `bulk_minimum` siguen estando, con el primer Bulk step o null.
- Hoy `steps` trae cero o un elemento, y ninguna pantalla lo lee.

### Quién usa solo el primer Bulk step

- La cotización de una Sale.
- El margen mayorista de **Cost and margins** (cost-and-margins.md).
- El texto del **Catalog**, que para un Product con un solo Bulk step queda byte por byte como antes.

### Cambio de Unit

El cambio de Unit de un Product se rechaza cuando la Unit nueva no admite el Bulk minimum de cualquier Bulk step de cualquiera de sus Price entries, las pasadas incluidas. El rechazo es `quantity.too_many_decimals` con el `field` `bulk_minimum`, y nunca repite el valor (quantity.md).

### Reglas del formulario de precio (todavía sin pantalla)

Cómo se leen y se revisan las filas de Bulk steps del formulario de precio, desde la parte 6 de GH-1762.

- Las reglas viven en `web/src/screens/varieties/bulkStepRules.ts`, un módulo puro, sin React.
- **Ninguna pantalla lo usa todavía.** Tiene su propio archivo en `web/scripts/docs/front-exclude/` hasta que el formulario lo importe; la parte que lo conecta borra el archivo (D-62e6dc23).
- El formulario de precio de hoy sigue con un solo Bulk price y un solo Bulk minimum, con sus propios mensajes.

#### Las filas

- **Filas.** Una fila es un mínimo y un precio, tal como se tipearon. La lista tiene de 1 a 5 filas.
- **Agregar.** Con 5 filas, agregar no hace nada.
- **Quitar.** Las filas siguientes suben un lugar. Quitar la única fila deja una fila en blanco.
- **Cambios.** La lista cambió cuando es distinta de una sola fila en blanco.
- **Filas en blanco.** Un campo con solo espacios está en blanco. Una fila completamente en blanco se saltea, pero cuenta en la numeración de la pantalla.
- **Sin Bulk price.** Todas las filas en blanco es válido: el precio no tiene Bulk price. No es un rechazo.

#### Qué se manda

- **Todo o nada.** Si alguna fila se rechaza, no se manda ningún Bulk step. Si no, se mandan exactamente las filas completas, en el orden de la pantalla, como `{ price, minimum }`.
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

#### Cómo se leen los números

- Los decimales se cuentan como se tipearon, ceros finales incluidos: "1,0" tiene decimales de más en `unit`.
- Un cero es cero con cualquier cantidad de decimales: "0,000" muestra "check the minimum" o "check the price".
- En un mínimo, el punto es decimal: "1.000" tiene decimales de más.
- En un precio, el punto vale lo mismo que en los demás campos de dinero: "1.500" es mil quinientos. Con 0 decimales, un punto mal agrupado ("1500.500") muestra "check the price".
- Un mínimo es demasiado grande con más de 13 dígitos enteros, sin contar los ceros a la izquierda: el mismo tope que los demás campos de cantidad (quantity.md). "10000000000000" muestra "check the minimum".
- Los decimales de más ganan sobre el tamaño, en el mínimo y en el precio: un número mayor que cero, demasiado grande y con decimales de más muestra "too many decimals".
- Los lectores compartidos de dinero y de gramos no cambian en ningún otro lugar.

#### Rechazos del servidor

El mismo error se muestra en la misma fila y con las mismas palabras, lo rechace la app o el servidor. El `step` del servidor cuenta desde 1 sobre los Bulk steps enviados, y se traduce a la fila de la pantalla.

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
- Un código o un `step` desconocidos no dan fila ni mensaje. Tampoco un código que necesita un Bulk step anterior cuando llega para el primero. Nunca se adivina una fila.
- El servidor todavía no manda los códigos `variety.bulk_step*`: se buscan como texto simple, porque no están en `contract.json`.

## Métricas

1. **Nada cambia para quien vende.** Las pantallas, lo que se puede registrar, la cotización de una Sale, Cost and margins, el texto del Catalog de un Product con un solo Bulk step y cada valor guardado quedan como antes. No hay migración.
2. **Toda respuesta con un precio lista sus Bulk steps.** Las cuatro lecturas y escrituras de arriba devuelven los `steps` correctos para una Price entry con uno y con ninguno, y el cambio de contrato es solo aditivo.
3. **Ninguna Price entry guarda Bulk steps inválidos.** Una tabla de casos cubre 0, 1, 5 y 6 Bulk steps, mínimos iguales y que bajan, precios iguales y que suben, un precio igual al List price, valores en cero y centésimos.
4. **Nada se pierde en silencio.** Guardar una Price entry con más de un Bulk step falla, y un cambio de Unit se rechaza aunque solo el tercer Bulk step de una Price entry pasada no entre en la Unit nueva.
5. **La fila correcta.** Todo rechazo de un Bulk step nombra la fila que se ve en pantalla, también con filas en blanco en el medio, y nunca repite lo tipeado.
6. **Las mismas palabras.** Cada código del servidor de la tabla da la misma fila y el mismo texto que el rechazo local del mismo error.
7. **Se manda lo que se tipeó, o nada.** Una lista válida manda todas las filas completas en el orden de la pantalla; una con algún rechazo no manda ninguna.
8. **Las reglas del formulario no cambian nada visible.** Ninguna pantalla importa el módulo, y los campos de precio de hoy conservan sus mensajes.

## Planned in GH-1762 (todavía no está en el código)

- Registrar y guardar más de un Bulk step.
- Elegir entre varios Bulk steps al cotizar una Sale, en el servidor y en la vista previa de New sale.
- Mostrar varios Bulk steps en las pantallas y en el Catalog.
- Decir en un rechazo la posición del Bulk step que lo causó.
- Conectar las reglas del formulario de precio a la pantalla.
