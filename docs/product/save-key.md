## Jobs

- Cuando guardo una venta y se corta la conexión, la respuesta nunca llega o toco Collect dos veces, y no sé si se guardó, quiero guardarla de nuevo y recibir la misma única Sale, para que mis ventas, mi Stock, mi Profit y lo que me debe cada Customer sigan bien sin revisar antes la lista de Sales. Sirve al primer job del BRIEF: registrar una Sale desde el teléfono en menos de un minuto.
- Cuando toco Collect para una venta que ya mandé una vez (un guardado lento o dudoso, o una línea cambiada y vuelta a intentar), quiero que la app me frene y me diga que ya se guardó, para no registrarla dos veces y saber que la tengo que buscar en Sales. (Parte 2 de GH-1720: la sirve el aviso de la Collect Sheet ante un 409 `sale.key_already_used`. Es el mismo primer job del BRIEF visto desde la confianza: una Sale registrada dos veces infla las ventas, el Profit, el Balance del Customer y los Draws de Stock. No es un trabajo nuevo).

## Qué es

La Save key es una clave opcional de 1 a 128 caracteres ASCII visibles. Identifica una Sale in progress, para que repetir su guardado registre una sola Sale. Solo una Sale registrada la toma, por Business. Queda usada mientras exista el Business, aunque la Sale se elimine.

## Comportamiento de `POST /api/sales`

- **Sin clave.** `save_key` es opcional en `SaleIn`. Sin ella, el pedido se comporta exactamente como antes: el puerto del Spreadsheet import y todo llamador que no la manda. `record_sale` conserva su firma y su tipo de retorno.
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

## En New sale (front)

- **Una clave por Sale in progress.** `NewSaleSheetHost` manda una Save key con cada guardado de la Collect Sheet (#1733, parte 1 de GH-1720). La clave es la misma en todos los intentos de una misma Sale in progress, y la Collect Sheet nunca la cambia ni la regenera, tampoco después de un 409.
- **En la ruta desde la parte 1 de GH-1750.** `sale-new` (`/sales/new`) monta `NewSaleSheetHost` en el teléfono y en la computadora, así que toda Sale guardada desde New sale lleva su clave. El formulario viejo (`NuevaVenta`), que no la mandaba y podía registrar una Sale dos veces, queda en el repo sin forma de llegar a él.
- **Límite.** Solo está protegida la Sale in progress que está en pantalla. Cerrar New sale o recargar empieza una clave nueva, así que un guardado repetido desde otra apertura de New sale no queda protegido.
- **Montaje.** El anfitrión se tiene que montar de nuevo en cada entrada a New sale. Así cada apertura empieza con su propia clave y nunca hereda la de una Sale ya guardada; si se reusara, una venta nueva recibiría el aviso de ya guardada sin haber guardado nada. Después de guardar, New sale se cierra y lleva al Starting place (starting-place.md), y la próxima apertura es otra.
- **Doble toque.** Con un guardado en curso, la Collect Sheet ignora los toques que siguen: sale un solo POST. La clave protege el caso que ese freno no cubre, un reintento después de una respuesta que nunca llegó.
- **Aviso de ya guardada (parte 2 de GH-1720).**
  - **Disparo.** Solo el par exacto 409 `sale.key_already_used` lo muestra. Lo decide una sola regla pura, `isKeyAlreadyUsed(error)` en `web/src/sales/saleRefusal.ts`, que es verdadera solo para un `ApiError` con ese estado y ese código.
  - **Orden.** En el `send()` de la Collect Sheet, un 401 sigue quedando en manos de la sesión; después se chequea `isKeyAlreadyUsed`, después `isMethodUnavailable` y después las ramas que ya existían (Offline notice ante un `NetworkError`, texto de no guardada ante cualquier otra cosa).
  - **422.** Un 422, `sale.save_key_invalid` incluido, sigue mostrando el texto de no guardada (`saleNotSaved`), igual que un 409 con otro código.
  - **Texto.** Exactamente "This sale was already saved. Check it in Sales." (`SALES_TEXT.saleKeyAlreadyUsed`), uno solo para las dos causas: una clave usada con otro contenido o una clave de una Sale eliminada. En el caso de la eliminada, la vendedora ve en Sales que la Sale no está y empieza una nueva. Nunca se acorta: tiene 47 caracteres, debajo de `REFUSAL_AIM`, así que no está en `LONG_REFUSALS`; si algún día lo pasara, iría ahí.
  - **Lugar.** Va en el mismo lugar y con el mismo componente que el texto de no guardada (`FieldRefusal`): el Attention icon y `role="alert"`, al final del cuerpo que scrollea, justo arriba del pie fijo de Collect. Nunca es el Offline notice, y como `failure` guarda un solo valor, nunca se apila con otro aviso.
  - **Sin acciones.** No tiene link ni acción de "guardar como nueva". Las líneas, el Customer y el pago quedan, Collect sigue habilitado, y Close y el volver conservan la confirmación de descartar la venta.
  - **Se borra en el próximo intento.** El próximo intento de Collect lo saca (`setFailure(null)` al empezar), y vuelve solo si el servidor responde otra vez 409 `sale.key_already_used`. Un reintento, aun con líneas cambiadas, manda la misma clave.
  - **Estado.** El `failure` de la Collect Sheet es `'offline' | 'notSaved' | 'alreadySaved' | null`.
- **Pendiente después del flip.**
  - Los avisos de no guardada y de ya guardada de la Collect Sheet todavía no tienen un `WalkState` en `web/src/mobile-standard/statesSales.ts`, así que el Mobile check no los recorre: quedan sin verificar, no fallados. El Offline notice de Collect y el medio de pago que ya no está sí se recorren. Los dos que faltan se agregan cada uno con su stub (un guardado que falla, y un 409 `sale.key_already_used`), sin entrada de infractor.
  - Los dos avisos no tienen fila en `scripts/design/screens.json` ni Screen image, y el chequeo contra el dibujo queda sin verificar, no fallado.
  - Ningún dibujo aprobado muestra la Collect Sheet con un aviso de falla. Por la regla del dueño del 2026-12-03, el estado de ya guardada necesita su aprobación. Desde la parte 1 de GH-1750 quien vende ya puede verlo, y esa aprobación no está registrada: queda pendiente del dueño.

## Privacidad y aislamiento

- Cada búsqueda y cada inserción se acotan al `business_id` de `CurrentBusinessId`.
- Una clave usada en otro Business es indistinguible de una nunca vista.
- Ningún log ni detalle de error lleva la clave, la huella ni el cuerpo.
- Una repetición no escribe ninguna línea de log ni deja ningún Error record. `UnreconciledReporter.report` corre solo al armar la primera respuesta, y un pedido que pierde la carrera puede repetir la línea y dejar un registro también. Una primera respuesta guardada con `payment_state`, `still_owed` y `paid` en `null` se repite tal como está.
- `content_fingerprint` y `first_answer` nunca llegan al Business export.
- `sale_save_key.sale_id` es ON DELETE SET NULL: eliminar una Sale nunca libera su clave.

## Fuera de esta capacidad

- Un link o una acción de "guardar como nueva" en el aviso de ya guardada.
- Un texto aparte para el caso de la Sale eliminada.
- Proteger una Sale entre aperturas de New sale o después de recargar.
- No hay vencimiento ni liberación de una clave usada.
- No hay clave en otros endpoints.

## Métricas

- **Sales duplicadas por reintento:** 0. Dos POST con la misma clave y el mismo contenido dejan una sola Sale y un solo Sale number. Se mide con los tests de comportamiento.
- **Corrida concurrente a mano (2026-12-19):** N = 20 POST en paralelo con una misma clave contra una base en archivo, en dos corridas. En cada una hubo 20 respuestas 201, 0 respuestas 500, un solo cuerpo distinto entre las 20, una sola Sale y una sola fila de clave. Por tanto hubo 1 Sale registrada y 19 repeticiones (una repetición responde igual que el primer éxito, así que se cuentan por diferencia). No apareció ningún 500 por contención de bloqueo, que el ADR acepta.
- **Repeticiones que difieren del primer éxito:** 0. Toda repetición devuelve el cuerpo byte por byte igual, también después de un cambio de día.
- **Claves tomadas por un guardado rechazado:** 0. Ninguna fila de `sale_save_key` queda sin una Sale registrada en su misma transacción.
- **Fugas entre Businesses:** 0. Ninguna respuesta difiere entre una clave usada en otro Business y una nunca vista.
- **Avisos falsos de no guardada ante un 409 `sale.key_already_used`:** 0. Un 409 con ese código muestra solo el aviso de ya guardada, nunca el texto de no guardada ni el Offline notice. Se mide con `CollectSheet.alreadySaved.test.tsx`, con la API falseada a nivel de fetch.
- **Avisos de ya guardada fuera del par exacto:** 0. `isKeyAlreadyUsed` es verdadera solo para 409 con `sale.key_already_used`, y un 422 muestra el texto de no guardada. Se mide con `saleRefusal.test.ts` y el test del 422.
- **Líneas perdidas al mostrar el aviso:** 0. Después del 409 las líneas siguen, y Close y el volver preguntan antes de descartar.
- **Avisos que quedan de un intento anterior:** 0. El próximo intento borra el aviso, y el mismo 409 lo vuelve a traer; los dos POST llevan la misma `save_key`.
- **Desde el flip (parte 1 de GH-1750):** las Sales registradas dos veces desde una misma Sale in progress son 0. Que los dos avisos de la Collect Sheet pasen el Mobile check sin entrada de infractor se mide cuando tengan su `WalkState`.
