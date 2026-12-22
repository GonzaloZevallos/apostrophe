## Jobs

**Cuando** un Customer se lleva una cantidad más grande de un Product que vendo más barato cuanto más se lleva, **quiero** que la app ya sepa cada cantidad y su precio, **para** cobrar el total correcto en pocos toques sin sacarlo de memoria. (GH-1762. La parte 1 de GH-1767 solo prepara la Price entry para guardar la lista: quien vende recibe el beneficio cuando partes posteriores dejen registrar un segundo escalón y aplicarlo a una Sale).

# Bulk steps

Los escalones de precio por cantidad de una Price entry. Un Bulk step es un Bulk price con su Bulk minimum. Cómo se arma la cantidad que se compara con un Bulk minimum está en bulk-basis.md; este archivo define qué escalones puede tener una Price entry y dónde se ven.

## Comportamiento

- **Cuántos.** Una Price entry tiene de 0 a 5 Bulk steps, en orden.
- **Cada escalón.** Su Bulk price es mayor que 0 y menor que el List price de esa Price entry, y su Bulk minimum es mayor que 0.
- **Entre un escalón y el siguiente.** El Bulk minimum siempre sube y el Bulk price siempre baja; dos iguales se rechazan.
- **Nunca se corrige sola.** Una lista mal armada se rechaza. La app nunca la ordena, la filtra ni le saca repetidos.
- **Orden de los chequeos.** Primero la cantidad de escalones, después cada escalón por separado y al final cada par de vecinos, los mínimos antes que los precios.
- **Rechazos.** Todos usan el código `variety.price_entry_invalid`, con un mensaje fijo que nunca repite un valor. Es un diagnóstico en inglés que no se muestra en pantalla.
- **Cambio de Unit.** Se rechaza, con el campo `bulk_minimum`, si el Bulk minimum de algún escalón de alguna Price entry del Product, las pasadas incluidas, no entra en la Unit nueva.

## Qué responde la API

- Toda respuesta con un precio lleva `steps`: una lista de `{price, minimum}` en el orden guardado, y `[]` cuando no hay ninguno.
- `bulk_price` y `bulk_minimum` siguen estando y muestran el primer escalón, o null.

## Límites de hoy

- **Un solo escalón se puede registrar.** Los pedidos aceptan solo `bulk_price` y `bulk_minimum`, y ninguna pantalla lee `steps`.
- **Solo el primero cotiza.** La cotización de una Sale y el costo y los márgenes usan únicamente el primer escalón.
- **Dos o más no se pueden guardar todavía.** Si el código intentara guardarlos, el guardado falla entero: un Product nuevo no se crea, y uno existente conserva su nombre y sus Price entries. Es un resguardo interno y temporal, al que ningún pedido llega, hasta la parte de GH-1762 que agrega dónde guardarlos.

## Métricas

1. **Quien vende no nota nada.** Con un escalón o ninguno, los totales de las Sales, el costo y los márgenes, el Spreadsheet import y el texto del Catalog dan lo mismo que antes. No cambia ningún valor guardado, ninguna pantalla ni ningún rechazo existente.
2. **Una base firme para lo que sigue.** Toda respuesta con un precio lista sus escalones en orden, y se rechaza toda lista con más de 5, con mínimos que no suben o con precios que no bajan.
3. **Nada se pierde en silencio.** Guardar dos o más escalones falla entero, y nunca deja guardado solo el primero.
4. **El trabajo completo, para GH-1762 entero.** Quien vende registra cada escalón una sola vez, y una venta más grande toma el precio correcto sin tipear nada a mano. Esta métrica todavía no se cumple.
