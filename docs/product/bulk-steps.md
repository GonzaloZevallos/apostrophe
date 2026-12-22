## Jobs

**Cuando** un Customer se lleva cantidades más grandes, **quiero** que el precio de un Product baje un poco más en cada cantidad que fijé, **para** cobrar el precio por volumen que ofrezco sin sacarlo de memoria ni tipear un Special price. (GH-1762. La parte 1 solo lo prepara: quien vende todavía no recibe nada nuevo).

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

## Métricas

1. **Nada cambia para quien vende.** Las pantallas, lo que se puede registrar, la cotización de una Sale, Cost and margins, el texto del Catalog de un Product con un solo Bulk step y cada valor guardado quedan como antes. No hay migración.
2. **Toda respuesta con un precio lista sus Bulk steps.** Las cuatro lecturas y escrituras de arriba devuelven los `steps` correctos para una Price entry con uno y con ninguno, y el cambio de contrato es solo aditivo.
3. **Ninguna Price entry guarda Bulk steps inválidos.** Una tabla de casos cubre 0, 1, 5 y 6 Bulk steps, mínimos iguales y que bajan, precios iguales y que suben, un precio igual al List price, valores en cero y centésimos.
4. **Nada se pierde en silencio.** Guardar una Price entry con más de un Bulk step falla, y un cambio de Unit se rechaza aunque solo el tercer Bulk step de una Price entry pasada no entre en la Unit nueva.

## Planned in GH-1762 (todavía no está en el código)

- Registrar y guardar más de un Bulk step.
- Elegir entre varios Bulk steps al cotizar una Sale, en el servidor y en la vista previa de New sale.
- Mostrar varios Bulk steps en las pantallas y en el Catalog.
- Decir en un rechazo la posición del Bulk step que lo causó.
