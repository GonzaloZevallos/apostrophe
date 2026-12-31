## Jobs

**Cuando** vuelvo a Customers en el teléfono después de registrar un pago o de cerrar Record payment, **quiero** quedar en la fila de ese Customer, con la página donde la dejé, **para** seguir recorriendo la lista desde donde estaba. (Parte 2 de GH-1834. Afina el job de BRIEF de registrar lo que paga un cliente y ver bajar su Balance; no es un trabajo nuevo.)

**Cuando** abro Customers en el celular, entre pedidos o en medio de un chat, **quiero** ver a tantos de los que me deben como entren en una pantalla, cada uno con su monto y desde cuándo, y cobrarle a cualquiera ahí mismo, **para** decidir a quién reclamarle o cobrarle sin desplazarme por filas altas. (GH-2455. Esta capacidad cubre la vuelta: la lista queda en su lugar y con todas las filas cerradas.)

**Cuando** recorro Customers en el celular y presiono una fila, **quiero** que se vea un relleno suave y redondeado alrededor de toda la fila, con aire alrededor de las cifras, **para** saber sobre qué Customer tengo el dedo y seguir leyendo lo que debe. (Parte 3 de GH-2497. Afina el job de saber quién debe y cuánto; no es un trabajo nuevo. Esta capacidad cubre cómo convive ese relleno con el de la fila con foco.)

# Volver de Record payment

La regla sobre qué elemento recibe el foco al volver de **Record payment** a la pantalla desde la que se abrió, y cómo se ve en el teléfono la fila de Customers que lo tiene. La posición de la página no es parte de esta regla: la define navigation.md, "Scroll al cambiar de pantalla (GH-480)", y su excepción es el **Payment reveal** (payment-reveal.md).

Antes, en Customers el foco volvía siempre al "Collect" de la fila. En el teléfono ahora va a la fila. Desde GH-2455 esa fila es una **Sliding row** ([sliding-row.md](sliding-row.md)): "Collect" aparece solo al deslizarla o al darle el foco, así que volver a la fila es lo que la deja cerrada.

## Criterios de éxito

1. **En la fila.** En el teléfono, cuando la vuelta a Customers pone el foco ("Cuándo pasa", abajo), queda en el link de la fila del Customer, el que abre su ficha, siempre que la fila esté en la lista.
2. **Nunca en "Collect".** En el teléfono, ninguna vuelta a Customers lleva el foco a un "Collect".
3. **Sin fila, como siempre.** Si la fila ya no está, el foco va al mismo lugar que antes de esta regla.
4. **Lo demás, igual.** La computadora, Home y la ficha del Customer no cambian.
5. **Se ve en qué Customer estaba.** En el teléfono, la fila cerrada de Customers que tiene el foco se distingue de un vistazo por un relleno verde suave, en claro y en oscuro.
6. **Todas cerradas.** En el teléfono, al volver a Customers no queda ninguna fila abierta.
7. **Presionada, la misma forma.** En el teléfono, la fila presionada muestra su relleno gris con la forma del relleno de foco y con aire alrededor de las cifras, y nunca los dos rellenos a la vez.

## Comportamiento

### A dónde va el foco

| Se vuelve a | Destino | Si el destino no está |
| --- | --- | --- |
| Customers, en el teléfono | el link de la fila del Customer | el orden de Customers, abajo |
| Customers, en la computadora | el "Collect" del Customer | el orden de Customers, abajo |
| Home, en cualquier ancho | el "Collect" del Customer | "Owed to you" o "Nobody owes you" |
| La ficha del Customer, en cualquier ancho | "Record payment" | el nombre del Customer |

### En Customers, en el teléfono

- Vale en "Owed to you", en "All", con una búsqueda tipeada y en la lista plana que se ve cuando falla la lectura de deudores.
- **Todas las filas están cerradas al volver**, también la del Customer desde la que se abrió Record payment, y también cuando "Close" se activa con el teclado.
- **Si el Customer pagó todo y sigue en la lista** (por ejemplo, en "All"), su fila ya no se desliza ni tiene "Collect", pero el foco va igual a la fila.
- **Si la fila ya no está** (por ejemplo, pagó todo y salió de "Owed to you"), vale el orden de abajo.

### Cómo se ve la fila con foco, en el teléfono

Decisión del humano en GH-2344 (Design 1: B).

- Vale para toda fila de un Customer en Customers cuyo link tiene el foco, no solo al volver de Record payment, y dura lo que dura el foco, salvo mientras la fila se mueve o está abierta.
- La fila muestra un relleno verde suave de la paleta Yerba, en claro y en oscuro. Es solo un relleno: sin contorno visible y sin un bloque fuerte.
- El relleno tiene las esquinas redondeadas (`--radio-campo`) y pasa 8 px a cada lado del contenido. Cubre el link de la fila, que con la fila cerrada es todo lo que se ve de ella, y se ve entero.
- **Al deslizar la fila, el relleno se va.** Mientras la fila se desliza, está abierta o está volviendo, no hay relleno, aunque el dedo se detenga o regrese al punto de partida. Vuelve cuando no queda ningún dedo sobre la fila, la fila está cerrada del todo y su link todavía tiene el foco. La fila conserva el foco todo el tiempo y los contornos no cambian. La regla completa está en [sliding-row.md](sliding-row.md), "El aspecto del contenido mientras la fila se mueve".
- El tamaño y el lugar de la fila no cambian.
- El relleno sale de un único token compartido, `--fondo-foco`, que toma el valor de `--acento-suave` en cada tema. Es el mismo que #2246 va a usar en las demás listas, así el resaltado es igual en todas.
- La fila cerrada que se presiona sin moverla muestra un relleno gris (`--superficie`) con esta misma forma: esquinas redondeadas y `--espacio-sm` (8 px) a cada lado, medidos antes de que se achique. Vale para toda fila de la lista, se deslice o no, y el borde pintado nunca toca las cifras (parte 3 de GH-2497; la regla completa está en [sliding-row.md](sliding-row.md), "La fila presionada").
- Mientras se presiona una fila con foco sin moverla, se ve solo el relleno de presionada: nada del relleno de foco asoma detrás ni alrededor. Apenas la fila se mueve, se va también ese relleno, con el achique y el aspecto de presionado del avatar, y no vuelve en ese gesto.
- "Collect" con su propio foco abre su fila y muestra el contorno que define [sliding-row.md](sliding-row.md), "Uso sin el gesto", nunca este relleno.
- Con los colores forzados del sistema, el foco se marca con un contorno, que en los demás casos es transparente.
- En la computadora, la fila con foco se ve como antes, con el contorno del navegador.

### El orden de Customers cuando el destino no está

1. la lista de "Owed to you", o "Nobody owes you" cuando ya nadie debe;
2. el aviso de falla de la lectura de deudores;
3. la opción elegida del control de vistas;
4. el campo de búsqueda, con su texto tal cual.

### Cuándo pasa

- Al volver después de guardar un Payment, o de cerrar Record payment con "Close" (en la computadora, también con Escape o tocando el fondo) sin que haga falta la pregunta de descarte.
- Una sola vez por vuelta. Una visita posterior no lo repite.
- Recién cuando la pantalla terminó de cargar sus datos. En Customers, cuando terminaron la lectura de la lista y la de deudores.
- Dar el foco nunca mueve la página.

En estos casos no hay ninguna vuelta pendiente, así que el foco no se toca:

- el gesto de volver del teléfono, o el volver del navegador, desde Record payment;
- descartar lo tipeado con "Yes, discard it";
- abrir la ficha de un Customer y volver atrás.

Si en la pregunta de descarte se elige seguir en el formulario, todavía no hay vuelta: la deja recién un guardado o un cierre posterior.

## Restricciones

- `useReturnToPlace` recibe el destino en un parámetro opcional, `targetPath`, una función estable que da el path a buscar según el id del Customer. Quien no lo pasa se comporta como antes.
- El hook no lee el ancho de la pantalla: lo decide Customers, con `useViewport`.
- `ScrollSync` sigue siendo el único dueño del scroll de la página (ADR-0069).
- El relleno de la fila con foco nunca se escribe como valor hex fuera de los archivos de tokens. Los textos y los íconos con significado de la fila llegan a 4.5:1 sobre él, en los dos temas (theme-choice.md, "Contraste").
- Si un test e2e esperaba el foco en "Collect" al volver a Customers en el teléfono, se migra en el mismo cambio, sin volver a poner ningún elemento (D-69509906).
- Qué fila estaba abierta no se guarda en ningún lado.

## Fuera de esta capacidad

- Cómo se desliza la fila, el aspecto de su contenido mientras se mueve y el aspecto de "Collect" ([sliding-row.md](sliding-row.md)).
- Llevar el resaltado de la fila con foco a las demás listas (#2246), o a la computadora.
- El lugar de la página al volver (navigation.md) y el Payment reveal (payment-reveal.md).
- Qué muestra cada vista de Customers (customers.md) y cómo se registra un Payment (payments.md).

## Métricas

El destino del foco se mide en los tests de pantalla de `Clientes` y en `CobroReturn.test.tsx`, que corren en el Gate. Los tests de componente no ven los rellenos. En el navegador, con la fila cerrada, el de foco lo comprueba `web/e2e/cobroHoja.spec.ts`, sobre una fila de deudor, y el de presionada `web/e2e/customerRowPress.spec.ts`, con un toque real y el estado presionado forzado, porque el navegador de pruebas no lo activa con un toque sostenido. Al deslizar la fila lo comprueba `web/e2e/slidingRowLook.spec.ts`. También se miran a ojo en la app en marcha.

- **Teléfono (criterios 1 y 2)**: en los cuatro estados de la lista ("Owed to you", "All", búsqueda tipeada y lectura de deudores fallida), el foco queda en el link de la fila en 4 de 4 y en "Collect" en 0.
- **Pagó todo y sigue en la lista (criterio 1)**: el foco queda en el link de su fila.
- **La fila ya no está (criterio 3)**: el foco sigue el orden de Customers.
- **Sin vuelta pendiente**: abrir Record payment y volver atrás no deja el foco ni en la fila ni en "Collect".
- **Computadora (criterio 4)**: en los mismos cuatro estados, el foco queda en "Collect". Cambios en el aspecto de la fila con foco: 0.
- **Home y la ficha (criterio 4)**: sus destinos esperados en los tests de vuelta no cambian.
- **Fila con foco en el teléfono (criterio 5)**: cerrada, en claro y en oscuro, muestra el relleno del token compartido y 0 contornos visibles. Diferencias de ancho o de alto entre la fila con foco y sin foco: 0 px. Que la fila no cambie de lugar y que el relleno no se corte con la fila cerrada, tampoco en pantallas angostas, se mira a ojo.
- **Fila con foco que se desliza**: en claro y en oscuro, a 320, 390 y 430 px, rellenos a mitad de camino, abierta y de vuelta en el inicio con el dedo apoyado: 0. Al levantar el dedo, con la fila cerrada, el relleno del foco está de vuelta (`web/e2e/slidingRowLook.spec.ts`).
- **Fila presionada en el teléfono (criterio 7)**: en claro y en oscuro, a 320, 390 y 430 px, la fila de un deudor y la de quien no debe nada muestran el relleno gris, las esquinas redondeadas y la extensión a cada lado en 6 de 6 combinaciones; veces en que el borde pintado toca o corta las cifras: 0. Lo comprueba `web/e2e/customerRowPress.spec.ts`.
- **Todas cerradas (criterio 6)**: filas abiertas en Customers en el teléfono al volver de Record payment: 0. `web/e2e/cobroHoja.spec.ts` lo comprueba también con "Close" activado desde el teclado.
- **Contraste (criterio 5)**: pares de texto o de ícono con significado de la fila por debajo de 4.5:1 sobre el relleno, en los dos temas: 0. El e2e mide el nombre, el monto y la línea "owes you since"; `tests/test_design_contrast.py` mide los tokens de texto sobre `--acento-suave`.
- **Un solo token (criterio 5)**: tokens que definen el relleno de la fila con foco: 1.
- **Scroll**: movimientos de la página causados por el foco: 0.
- **e2e**: usos que todavía esperan el foco en "Collect" al volver a Customers en el teléfono: 0.
- No hay medición de uso en la app.
