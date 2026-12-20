# Save key

## Jobs

- Cuando guardo una venta y se corta la conexión, la respuesta nunca llega o toco Collect dos veces, y no sé si se guardó, quiero guardarla de nuevo y recibir la misma única Sale, para que mis ventas, mi Stock, mi Profit y lo que me debe cada Customer sigan bien sin revisar antes la lista de Sales. Sirve al primer job del BRIEF: registrar una Sale desde el teléfono en menos de un minuto.

## Qué es

La Save key es una clave opcional de 1 a 128 caracteres ASCII visibles. Identifica una Sale in progress, para que repetir su guardado registre una sola Sale. Solo una Sale registrada la toma, por Business. Queda usada mientras exista el Business, aunque la Sale se elimine.

## Comportamiento de `POST /api/sales`

- **Sin clave.** `save_key` es opcional en `SaleIn`. Sin ella, el pedido se comporta exactamente como antes: New sale, el puerto del Spreadsheet import y todo llamador existente. `record_sale` conserva su firma y su tipo de retorno.
- **Con clave.** El router arma `SaveKey` y llama a `record_sale_once`, el único camino de un pedido con clave.
- **Clave inválida.** Una clave vacía, solo de espacios, de más de 128 caracteres o con caracteres que no son ASCII visibles responde 422 `sale.save_key_invalid`. No registra nada.
- **Primer éxito.**
  - Registra la Sale y arma la respuesta con el mismo `_sale_out` del router.
  - Guarda en `sale_save_key` la huella del contenido y esa respuesta exacta (`first_answer`). Todo pasa en una sola transacción con un solo commit.
  - Responde 201 con ese cuerpo.
- **Repetición con el mismo contenido.**
  - Devuelve el `first_answer` guardado tal cual: el mismo 201 y el mismo cuerpo byte por byte.
  - No vuelve a chequear Products, Customer, precios, Money format ni fecha, y no recalcula el estado de pago ni el Balance.
  - Lee solo la fila de la clave y no escribe nada, así que no consume ningún Sale number.
  - No hay ninguna marca de repetición.
- **Mismo contenido.** Lo decide solo `fingerprint_of`, sobre el pedido tal como se mandó:
  - el orden de las líneas y la grafía de los números (10 contra 10.00) no cambian la huella;
  - la fecha se compara como se mandó, y una fecha ausente nunca se resuelve a hoy.
- **Conflicto.** La misma clave con otro contenido, o con su Sale eliminada (Undo incluido), responde 409 `sale.key_already_used` y no registra nada. Un conflicto nunca sale como `ReferenceRefused` ni `UnknownVariety`.
- **Guardado rechazado.** Un guardado rechazado o fallido (un Product desconocido, una deuda sin Customer) no deja ninguna fila de clave. La clave queda libre, y un guardado corregido con la misma clave registra.
- **Carrera.** Si dos pedidos con la misma clave compiten, gana uno. El que pierde en `hold`:
  1. hace rollback;
  2. vuelve a buscar la clave;
  3. repite la respuesta del ganador, o recibe 409 si su contenido difiere.

## Privacidad y aislamiento

- Cada búsqueda y cada inserción se acotan al `business_id` de `CurrentBusinessId`.
- Una clave usada en otro Business es indistinguible de una nunca vista.
- Ningún log ni detalle de error lleva la clave, la huella ni el cuerpo.
- Una repetición no escribe ninguna línea de log. `log_unreconciled` corre solo al armar la primera respuesta, y un pedido que pierde la carrera puede repetirla. Una primera respuesta guardada con `payment: null` se repite tal como está.
- `content_fingerprint` y `first_answer` nunca llegan al Business export.
- `sale_save_key.sale_id` es ON DELETE SET NULL: eliminar una Sale nunca libera su clave.

## Fuera de esta parte

- Ninguna pantalla manda todavía la clave. La parte que la ata a la Sale in progress (fijada una vez por `initialDraft`, nunca cambiada por el reducer) decide también el texto en pantalla de un 409. Esa parte da una clave nueva a la Sale in progress que sigue a un Undo.
- No hay vencimiento ni liberación de una clave usada.
- No hay clave en otros endpoints.

## Métricas

- **Sales duplicadas por reintento:** 0. Dos POST con la misma clave y el mismo contenido dejan una sola Sale y un solo Sale number. Se mide con los tests de comportamiento.
- **Corrida concurrente a mano (2026-12-19):** N = 20 POST en paralelo con una misma clave contra una base en archivo, dos corridas. En cada una: 20 respuestas 201, 0 respuestas 500, un solo cuerpo distinto entre las 20, una sola Sale y una sola fila de clave. Por tanto 1 Sale registrada y 19 repeticiones (una repetición responde igual que el primer éxito, así que se cuentan por diferencia). No apareció ningún 500 por contención de bloqueo, que el ADR acepta.
- **Repeticiones que difieren del primer éxito:** 0. Toda repetición devuelve el cuerpo byte por byte igual, también después de un cambio de día.
- **Claves tomadas por un guardado rechazado:** 0. Ninguna fila de `sale_save_key` queda sin una Sale registrada en su misma transacción.
- **Fugas entre Businesses:** 0. Ninguna respuesta difiere entre una clave usada en otro Business y una nunca vista.
