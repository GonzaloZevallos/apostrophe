## Jobs

**Cuando** un cliente me pregunta por un Product, o quiero ofrecer uno que acaba de entrar, **quiero** el bloque de ese Product en el Catalog con los precios que rigen en este momento, **para** mandarlo con su foto sin volver a tipearlo, sin pasar un precio desactualizado y sin ofrecer algo que no puedo vender. (GH-2303. La parte 10 entrega solo el texto que da el servidor: el job se completa cuando las partes siguientes muestren cómo compartirlo.)

# El texto de un solo Product

El bloque de un **Product** tal como sale en el **Catalog** (catalog.md), pedido por separado. Lo da el servidor y **todavía ninguna pantalla lo usa**. Lo ve solo su **Business** (ADR-0004).

Criterios de éxito:

1. **Igual que el Catalog**: el texto coincide con el bloque de ese Product en el Catalog, sin los marcadores `**` que agrega la app.
2. **Al día**: un cambio de precio o de Stock posterior a una respuesta se ve en la siguiente.
3. **Nunca una oferta equivocada**: sin Current price hoy o sin Stock mayor que cero no hay texto, y la respuesta dice por qué.
4. **Nada más se mueve**: el Catalog y el Pinned catalog siguen idénticos byte a byte.

## Comportamiento

### La respuesta

`GET /api/catalog/products/{product_id}/text` exige una Session, como el resto del Catalog, y responde `state` y `text`:

| Caso | Respuesta |
|---|---|
| Current price hoy y Stock mayor que cero, Stock bajo incluido | `state` es `in`, con el texto |
| Sin Current price hoy, con o sin Stock | `state` es `no_price`, `text` es `null` |
| Con Current price y Stock agotado | `state` es `sold_out`, `text` es `null` |
| Con Current price y sin movimientos de Stock | `state` es `no_entries`, `text` es `null` |
| Hidden product | Se trata como si se mostrara: sigue las filas de arriba, nunca responde `hidden` y sigue oculto |
| Archived product | 404 `variety.archived` |
| Product desconocido o de otro Business, archivado o no | 404 `variety.not_found` |

- **Un solo criterio**: el precio, el Stock y el día de hoy se juzgan con la misma regla que usa el Catalog, así que las dos respuestas no pueden contradecirse.
- **El Hidden product es la única diferencia deliberada con el Catalog**: pedirlo por separado da su texto, el mismo bloque que tendría si se mostrara, y no cambia su marca.
- **Frescura**: se calcula en cada pedido y no se guarda nada.

### El texto

- Es exactamente el bloque de ese Product, sin el Catalog header and footer. Si el Product tiene una Product description guardada, el texto termina con ella, igual que el bloque (product-description.md).
- No lleva los `**` que la app pone alrededor del nombre. La línea se arma sin ellos, no se quitan del texto terminado: un `*` o un `**` que tipeó el vendedor, en el nombre o en el Aroma, o que esté en la Product description, queda como está escrito.
- Sigue el Shown language del Business, la Unit del Product y el Money format, igual que el Catalog.
- Nunca lleva el VIP price.
- Lleva la línea de Bulk price solo mientras Bulk price está activado.
- En la Spanish layout usa las líneas propias de esa disposición: el Indica share al lado del nombre, en mayúsculas un nombre sin Indica share, los dos precios en una sola línea y sin Aroma ni Product description. El encabezado del grupo queda afuera, porque nombra al grupo y no al Product. Todavía ningún Business puede recibir esa disposición (catalog.md).

### Restricciones

- El texto se arma solo en `app/catalog/domain/text.py`, la única entrada al texto del Catalog (ADR-0022), con el mismo código que escribe los bloques del Catalog y no con una copia.
- La ruta entra en el barrido de aislamiento y en la prueba de rutas protegidas.

## Métricas

- **Igual que el Catalog (criterio 1)**: 0 diferencias entre este texto y el bloque del mismo Product en el Catalog sin los marcadores de la app, con todos los atributos, sin ninguno, con Product description y sin ella, con Bulk price y sin él, y en cada idioma y disposición que admiten los textos del Catalog. La Spanish layout se prueba solo en la función pública de `text.py`.
- **Marcadores del vendedor (criterio 1)**: un nombre con `*` o `**` y un Aroma con `**` salen como se tipearon.
- **Sin VIP price (criterio 1)**: el texto de un Product con VIP price no lo lleva.
- **Al día (criterio 2)**: un cambio de precio y uno de Stock, hechos después de una primera respuesta, se ven en la siguiente.
- **Nunca una oferta equivocada (criterio 3)**: cada fila de la tabla tiene su test, incluidos el Stock bajo y el caso sin precio ni Stock, que responde `no_price`; un Hidden product sigue oculto después de leer su texto.
- **Aislamiento**: `tests/test_business_isolation.py` y `tests/test_gated_routes.py` cubren la ruta.
- **Nada más se mueve (criterio 4)**: `GET /catalog`, el Pinned catalog y sus textos dan 0 diferencias de bytes, y ninguna pantalla llama a la ruta.

## Fuera de alcance

- Mostrar, compartir o copiar este texto en una pantalla, y la foto del Product: otras partes de GH-2303.
- Aplicar la Catalog language guardada del Business: el texto del Catalog todavía no la usa (catalog-language.md, GH-2301).
