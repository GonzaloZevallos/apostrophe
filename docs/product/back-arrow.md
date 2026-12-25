## Jobs

- **Cuando** estoy en la cuenta de un Customer y una de sus Sales necesita una mirada más de cerca (qué se llevó, cómo la pagó, qué se debe todavía), **quiero** abrir esa Sale y volver a ese mismo Customer, **para** contestarle o seguir con su cuenta sin tener que buscarlo de nuevo. (GH-2061. La parte 1 prepara el detalle de la Sale y la flecha de volver; el trabajo se completa recién con la parte 2, que agrega el link en las filas de la cuenta).
- **Cuando** me muevo entre pantallas entre pedidos o en medio de un chat con un cliente, **quiero** que cada pantalla me dé la misma forma de salir y volver, **para poder** volver con el cliente sin buscar ni perder mi lugar. (Es el trabajo de navigation.md; acá lo sirve que la flecha diga entero, y sin tapar nada, el nombre de la pantalla a la que vuelve).

# Flecha de volver

La flecha de volver es el "‹ {pantalla o registro}" que muestra cada tarjeta o detalle. Este archivo define qué palabra lleva la del detalle de una Sale y cómo se dibuja un nombre largo. Qué pantallas la llevan y adónde va cada una lo define navigation.md ("Marco y camino de vuelta: una sola regla").

![VentaDetalle](../assets/screens/VentaDetalle.webp)

## Qué se alcanza hoy

Desde la parte 1 de GH-2061, lo único que quien vende puede ver es que un nombre largo pasa entero a otra línea. Nada en la app abre todavía una Sale con la marca de la cuenta, así que el nombre del Customer en la flecha de una Sale y el descarte de los datos guardados de su ficha están construidos, pero no se alcanzan hasta la parte 2.

## Un nombre largo

Rige para toda flecha de texto; la flecha redonda no cambia.

- El nombre pasa entero a otra línea, sin cortes ni puntos suspensivos, y no se superpone con nada de lo que lo rodea. Las líneas de más hacen crecer la flecha hacia abajo y corren el contenido.
- Un nombre de varias palabras pasa de línea entre palabras. Una palabra muy larga se parte, sin scroll horizontal a 320 px.
- El "‹" queda siempre en la primera línea, junto a la primera letra del nombre, también con una palabra muy larga. Las líneas siguientes empiezan debajo de esa primera letra, no debajo del "‹".
- El objetivo táctil mide al menos 44 px de ancho y de alto, también con un nombre de dos letras.
- Una flecha de una sola línea conserva su tamaño y su lugar.
- El nombre accesible sigue siendo el texto completo, "‹ {nombre}".

## La flecha del detalle de una Sale

Es la misma flecha de texto de las demás pantallas (decisión del dueño, Design 1: A).

**Abierta desde la cuenta de un Customer:**

| Estado de la Sale | La flecha dice |
|---|---|
| Una Sale cargada da el nombre del Customer | `‹ {nombre del Customer}`, tal como está guardado |
| Cargando, con error o sin conexión, sin ninguna Sale cargada | `‹ Sales` |
| Cargada, y después falla una lectura (red o servidor) | `‹ {nombre del Customer}`, sin cambios |
| Ya no existe, en la primera lectura o en una posterior | `‹ Sales` |
| Cargada sin nombre de Customer, o con uno en blanco | `‹ Sales` |

**Abierta desde cualquier otro lado:** dice `‹ Sales` en todo momento.

- En todos los casos vuelve por el historial. Sin una pantalla anterior de la app, va a Sales.
- Nunca muestra un "‹" sin palabra ni un nombre en blanco.
- Las palabras y los destinos de las demás flechas no cambian.

## Una Sale que ya no existe

- Se ve la pantalla de siempre, con "Back to Sales".
- Si se abrió desde la cuenta, se descartan los datos guardados de la ficha de ese Customer y de su cuenta, así que volver nunca muestra la lista vieja.
- Si se abrió desde otro lado, o si la lectura falló por otro motivo, esos datos quedan como están.
- Cuando Void o Assign customer encuentran que la Sale ya no existe, siguen llevando a Sales.

## Reglas

- **La marca.** El estado de la navegación lleva `enteredFrom: 'customer'`, y solo `web/src/sales/accountEntry.ts` la interpreta. Vale únicamente cuando la pantalla de origen (`from`) es la ficha de un Customer. Un estado mal formado o desconocido cuenta como "desde cualquier otro lado" y nunca produce un error.
- **Sin datos personales.** El estado de la navegación nunca lleva el nombre: sale solo de la Sale cargada.
- **El registro de pantallas.** `sale` no lleva `backLabel: 'record'`, porque entonces no tendría flecha antes de conocer el nombre, ni figura en `ENTRY_PARENTS`.
- **Quién puede declarar una palabra.** Solo las pantallas de `BackTitledScreen` (`web/src/shell/useBackParent.ts`): las que llevan `backLabel: 'record'` y `sale`. `sale` muestra `‹ Sales` mientras no declara ninguna.
- **Las pantallas con `backLabel: 'record'`** (la página de un Product, sus precios y sus Stock entries) siguen igual: no muestran flecha hasta que se carga su registro.
- **Nada nuevo en el Copy module.** El "‹" y la palabra se dibujan como dos piezas del mismo texto `common:backArrow`.

## Fuera de esta capacidad

- El link en las filas de la cuenta de un Customer (parte 2 de GH-2061).
- Dónde queda el scroll al volver (navigation.md).

## Métricas

- **Se lee entero:** a 320 px, el 100 % de los nombres largos y de las palabras muy largas se lee completo en una flecha de texto, con 0 superposiciones, 0 scroll horizontal y un objetivo táctil de al menos 44 px de ancho y de alto. Se juzga en el teléfono, y lo mide en un navegador real `web/e2e/sharedControls.spec.ts`.
- **Sabe adónde vuelve:** la flecha del detalle de una Sale dice lo que indica la tabla en cada estado, con 0 casos de "‹" sin palabra o de nombre en blanco. Hasta la parte 2 se juzga con tests que escriben el estado de entrada.
- **Nunca vuelve a datos viejos:** solo una Sale que ya no existe y que se abrió desde la cuenta descarta los datos guardados de la ficha. Con una falla de red o del servidor, o abierta desde otro lado, se descartan 0. Hasta la parte 2 se juzga con los mismos tests.
