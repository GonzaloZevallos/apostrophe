---
status: accepted
date: 2026-12-19
summary: "Una Save key la toma solo una Sale registrada y queda usada mientras exista el Business; su unicidad, en la transacción de la propia Sale, es la garantía de una sola Sale, y el puerto SaveKeys con su adaptador SqlSaveKeys tienen un contrato fijo"
---

# Una Save key la toma solo una Sale registrada y su unicidad es la garantía de una sola Sale

Extends docs/adr/0004-businesses-never-mix.md and docs/adr/0073-a-sale-number-is-a-counter-on-the-business-raised-only-by-the-sale-insert.md without amending them.

GH-1718. La Save key (CONTEXT.md: Save key) hace que repetir el guardado de una Sale in progress registre una
sola Sale. Esta parte agrega el puerto `SaveKeys` (con `HeldSaveKey`) en `app/sales/application/ports.py` y su
adaptador `SqlSaveKeys` en `app/sales/adapters/sql_save_keys.py`, sobre la tabla `sale_save_key`. Ninguna ruta lo
llama todavía. Este ADR deja las decisiones para que la parte del endpoint no las rediscuta.

## Decisión

1. **Solo una Sale registrada toma una Save key, y queda usada mientras exista el Business.** La fila de
   `sale_save_key` se escribe en la misma transacción que la Sale, con su `sale_id`. Si la Sale se elimina, el
   `sale_id` pasa a `NULL` y la clave sigue tomada: no se puede volver a usar. Lo prueba
   `test_deleting_the_sale_nulls_its_id_and_the_key_stays_held` en `tests/sales/adapters/test_sql_save_keys.py`.
   Cada Business tiene sus propias claves: la misma clave puede estar tomada en dos Businesses y ninguno ve la
   del otro (ADR-0004).
2. **La primera respuesta se repite tal cual se escribió.** `first_answer` guarda el texto de la respuesta
   exacto, y `find` lo devuelve igual, byte por byte: con acentos, emoji, salto de línea, espacios al final, con
   y sin `ensure_ascii`, y con más de 64 KB. El cliente trata una repetición igual que un primer éxito. Lo
   prueba `test_the_first_answer_comes_back_byte_for_byte` en
   `tests/sales/adapters/test_sql_save_keys_drivers.py`.
3. **La restricción única, dentro de la transacción de la propia Sale, es lo que garantiza una sola Sale.** Si dos
   pedidos con la misma clave corren a la vez, uno toma la clave y el otro pierde. Bajo contención de bloqueo, el
   que pierde puede responder 500; su reintento ya encuentra la clave y repite la primera respuesta. La primera
   escritura de ADR-0073 (el UPDATE del Sale number) suele convertir ese caso en una repetición. Que ese 500 sea
   raro y se arregle con el reintento es una decisión, no algo que pruebe un test de esta parte: el endpoint lo
   mide cuando exista.
4. **El contrato del adaptador.** `SqlSaveKeys(session, business_id)` filtra por su `business_id` cada
   sentencia (`find`, la re-verificación y el insert) y ningún método recibe un Business por argumento.
   `hold(key, fingerprint, sale_id, answer)` hace, en este orden:
   1. `session.flush()`, fuera de todo `try`, de modo que el error de otra fila pendiente (por ejemplo un
      NOT NULL) sale como él mismo y nunca como un error de clave; un `ValueError` de ahí sigue tal cual,
      cualquiera sea su mensaje.
   2. `find(key)`; si la clave está tomada, lanza `SaveKeyTaken`.
   3. Dentro de un `try`, `begin_nested()`, agrega la fila y hace `flush`.
   4. Ante un `IntegrityError`, o ante un `ValueError` cuyo texto contiene `constraint failed` (el driver
      libsql, como `flush_or_refuse` en `app/db.py`), solo levanta una marca; cualquier otro `ValueError`
      sigue como estaba.
   5. Fuera del `except`, un SELECT de re-verificación sobre `(business_id, save_key)`: si la fila existe,
      `SaveKeyTaken` (`from None`); si no, `SaveKeyNotHeld` (`from None`).

   Nunca hace commit ni rollback: el rollback es del que llama, y después de un `SaveKeyTaken` la sesión sigue
   sirviendo para `find`. `sale_id` es una precondición del que llama: la Sale que acaba de insertar para el
   Business de esa sesión, nunca un id sacado del pedido; el adaptador no hace otro SELECT sobre `sale`.
   `hold` se llama solo después del UPDATE del Sale number y del INSERT de la Sale (ADR-0073), y la razón es
   el driver pysqlite: emite `BEGIN` solo antes de un DML y `app/db.py` no instala ningún listener de `BEGIN`;
   un SAVEPOINT fuera de una transacción abriría una por su cuenta y su RELEASE haría commit. Con la Sale ya
   escrita, la transacción está abierta y el RELEASE no confirma nada. Lo prueban, en los dos drivers,
   `test_rolling_back_the_production_shape_leaves_no_key_and_no_sale`,
   `test_the_second_session_loses_to_the_first_and_its_rollback_leaves_only_the_winner` y
   `test_a_second_hold_in_one_session_is_taken_and_the_session_goes_on`, además de
   `test_hold_never_commits_or_rolls_back` y
   `test_a_pending_row_that_breaks_not_null_raises_its_own_error_and_leaves_no_key_row` en
   `tests/sales/adapters/test_sql_save_keys.py`.
5. **`SaveKeyTaken` no tiene código y solo el caso de uso lo traduce.** El caso de uso lo mapea a
   `sale.key_already_used` (409); el adaptador no sabe de códigos. `SaveKeyNotHeld` (500) quiere decir que la
   fila de la clave no se pudo insertar y que ningún otro la tiene; no es una carrera. Ninguno lleva datos: ni
   la clave, ni la huella, ni la respuesta, ni el mensaje del driver, y se lanzan sin `__cause__` ni
   `__context__`. Lo prueba `test_a_nonexistent_sale_id_is_not_held_and_says_nothing_of_the_key` en
   `tests/sales/adapters/test_sql_save_keys_drivers.py`.
6. **El export del Business etiqueta cada registro por su `save_key` y escribe `sale_id` como la etiqueta de la
   Sale** (`{id, name: sold_on}`), o `null` cuando la Sale ya no existe. Nunca lleva `content_fingerprint` ni
   `first_answer`, que están en las exclusiones de `app/business_removal/domain/exclusions.py`. Lo prueban
   los tests de `tests/business_removal/test_sale_save_key_removal.py`.
7. **Probado en archivos locales, no sobre Hrana.** Los casos del adaptador corren sobre dos engines de
   archivo en `tmp_path`, pysqlite y `sqlite+libsql:///`, ambos migrados a head
   (`tests/sales/adapters/test_sql_save_keys_drivers.py`). El comportamiento sobre el protocolo Hrana de Turso
   (docs/adr/0016) no se probó; si el endpoint lo necesita, se prueba entonces.

## Consecuencias

- El endpoint llama `hold` en la transacción de la Sale, atrapa `SaveKeyTaken`, lee la clave con `find` y
  decide entre repetir la primera respuesta y rechazar con `sale.key_already_used`.
- Nada cambia para el producto hasta que esa parte conecte el puerto.
- ADR-0004 y ADR-0073 no se editan.
