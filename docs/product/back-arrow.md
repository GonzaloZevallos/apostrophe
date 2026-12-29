## Jobs

- **Cuando** estoy en la cuenta de un Customer y una de sus Sales necesita una mirada más de cerca (qué se llevó, cómo la pagó, qué se debe todavía), **quiero** abrir esa Sale y volver a ese mismo Customer, **para** contestarle o seguir con su cuenta sin tener que buscarlo de nuevo. (GH-2061. La parte 1 preparó el detalle de la Sale y la flecha de volver; la parte 2 completó el trabajo con el link en las filas de Sale de la cuenta, definido en [customers.md](customers.md)).
- **Cuando** me muevo entre pantallas entre pedidos o en medio de un chat con un cliente, **quiero** que cada pantalla me dé la misma forma de salir y volver, **para poder** volver con el cliente sin buscar ni perder mi lugar. (Es el trabajo de navigation.md; acá lo sirve que la flecha diga entero, y sin tapar nada, el nombre de la pantalla a la que vuelve).
- **Cuando** anulo una Sale que abrí desde la cuenta de un Customer, porque la cargué por error o porque se cayó, **quiero** volver a la ficha de ese mismo Customer con la Sale ya borrada, **para** ver en el momento qué me debe ahora y seguir con él. (Parte 2 de GH-2062. Acá lo sirve que los datos viejos de la ficha se descarten; adónde lleva anular se define en [sale-detail.md](sale-detail.md)).

# Flecha de volver

La flecha de volver es el "‹ {pantalla o registro}" que muestra cada tarjeta o detalle. Este archivo define qué palabra lleva la del detalle de una Sale y cómo se dibuja un nombre largo. Qué pantallas la llevan y adónde va cada una lo define navigation.md ("Marco y camino de vuelta: una sola regla").

![VentaDetalle](../assets/screens/VentaDetalle.webp)

## Un nombre largo

Rige para toda flecha de texto; la flecha redonda no cambia.

- El nombre pasa entero a otra línea, sin cortes ni puntos suspensivos, y no se superpone con nada de lo que lo rodea. Las líneas de más hacen crecer la flecha hacia abajo y corren el contenido.
- Un nombre de varias palabras pasa de línea entre palabras. Una palabra muy larga se parte, sin scroll horizontal a 320 px.
- El "‹" queda siempre en la primera línea, junto a la primera letra del nombre, también con una palabra muy larga. Las líneas siguientes empiezan debajo de esa primera letra, no debajo del "‹".
- El objetivo táctil mide al menos 44 px de ancho y de alto, también con un nombre de dos letras.
- Una flecha de una sola línea conserva su tamaño y su lugar.
- El nombre accesible sigue siendo el texto completo, "‹ {nombre}".
- D-8ecb8c1d no se aplica: cubre acciones con palabra, y esta es la vuelta.

## La flecha del detalle de una Sale

Es la misma flecha de texto de las demás pantallas (decisión del dueño, Design 1: A).

**Abierta desde la cuenta de un Customer** (desde una fila de Sale de su ficha, [customers.md](customers.md)):

| Estado de la Sale | La flecha dice |
|---|---|
| Una Sale cargada da el nombre del Customer | `‹ {nombre del Customer}`, tal como está guardado |
| Cargando, con error o sin conexión, sin ninguna Sale cargada | `‹ Sales` |
| Cargada, y después falla una lectura (red o servidor) | `‹ {nombre del Customer}`, sin cambios |
| Ya no existe, en la primera lectura o en una posterior, o porque quien vende la anuló | `‹ Sales` |
| Cargada sin nombre de Customer, o con uno en blanco | `‹ Sales` |

También cuando dice `‹ Sales`, la flecha vuelve a la ficha de ese Customer.

**Abierta desde cualquier otro lado:** dice `‹ Sales` en todo momento.

- En todos los casos vuelve por el historial, igual que el gesto de volver del teléfono. Sin una pantalla anterior de la app, la flecha va a Sales.
- Nunca muestra un "‹" sin palabra ni un nombre en blanco.
- Las flechas de las demás pantallas conservan sus palabras y su destino.

## Una Sale que ya no existe

- Se ve la pantalla de siempre, con "Back to Sales".
- Si se abrió desde la cuenta, se descartan los datos guardados de la ficha de ese Customer y de su cuenta, así que volver nunca muestra la lista vieja.
- Si se abrió desde otro lado, o si la lectura falló por otro motivo, esos datos quedan como están. La excepción es una Sale abierta desde la cuenta que quien vende ya borró: se descartan aunque la lectura haya fallado por otro motivo (parte 2 de GH-2062).
- Cuando Void encuentra que la Sale ya no existe, lleva a Sales, o un paso atrás a la ficha del Customer si la Sale se abrió desde su cuenta (parte 2 de GH-2062, [sale-detail.md](sale-detail.md), "Anular una Sale abierta desde la cuenta").
- Cuando lo encuentra Assign customer, sigue llevando a Sales.

## Reglas

- **La marca.** El estado de la navegación lleva `enteredFrom: 'customer'`, y solo `web/src/sales/accountEntry.ts` la interpreta. Vale únicamente cuando la pantalla de origen (`from`) es la ficha de un Customer. Un estado mal formado o desconocido cuenta como "desde cualquier otro lado" y nunca produce un error. La misma marca decide adónde lleva anular la Sale.
- **Sin datos personales.** El estado de la navegación nunca lleva el nombre: sale solo de la Sale cargada.
- **El registro de pantallas.** `sale` no lleva `backLabel: 'record'`, porque entonces no tendría flecha antes de conocer el nombre, ni figura en `ENTRY_PARENTS`.
- **Quién puede declarar una palabra.** Solo las pantallas de `BackTitledScreen` (`web/src/shell/useBackParent.ts`): las que llevan `backLabel: 'record'` y `sale`. `sale` muestra `‹ Sales` mientras no declara ninguna.
- **Las pantallas con `backLabel: 'record'`** (la página de un Product, sus precios y sus Stock entries) siguen igual: no muestran flecha hasta que se carga su registro.
- **Nada nuevo en el Copy module.** El "‹" y la palabra se dibujan como dos piezas del mismo texto `common:backArrow`.

## Fuera de esta capacidad

- Dónde queda el scroll al volver (navigation.md).
- Adónde lleva anular una Sale y qué aviso se ve ([sale-detail.md](sale-detail.md)).

## Métricas

- **Se lee entero:** a 320 px, el 100 % de los nombres largos y de las palabras muy largas se lee completo en una flecha de texto, con 0 superposiciones, 0 scroll horizontal y un objetivo táctil de al menos 44 px de ancho y de alto. Se juzga en el teléfono, y lo mide en un navegador real `web/e2e/sharedControls.spec.ts`.
- **Sabe adónde vuelve:** la flecha del detalle de una Sale dice lo que indica la tabla en cada estado, con 0 casos de "‹" sin palabra o de nombre en blanco.
- **Nunca vuelve a datos viejos:** solo una Sale que ya no existe, o que quien vende borró, y que se abrió desde la cuenta descarta los datos guardados de la ficha. Con una falla de red o del servidor sobre una Sale que no se borró, o abierta desde otro lado, se descartan 0.
