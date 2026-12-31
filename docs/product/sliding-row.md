## Jobs

- Cuando voy bajando por una lista en el celular y una fila necesita que haga algo, quiero deslizarla hacia la izquierda y encontrar ahí sus acciones, como ya hago en WhatsApp o Telegram, para resolverlo en el momento mientras las demás filas siguen siendo fáciles de leer.
- Cuando deslizo una fila en el celular para hacer algo con ella, quiero que cada acción se destaque con su ícono y su palabra completa, para tocar la correcta sin adivinar.
- Cuando deslizo una fila en el celular, quiero seguir leyendo sus datos sobre el fondo de la página, sin un bloque de color encima ni un hueco antes de la acción, para saber sobre quién estoy por actuar.
- Cuando dejé una fila abierta en el celular y sigo con otra cosa (toco otra fila, muevo la lista o cambio de idea), quiero que la fila abierta se cierre sin que ese toque abra ni dispare nada en una fila, para seguir recorriendo la lista sin terminar en una pantalla que no pedí.
- Cuando voy bajando por una lista en el celular con un teclado o un lector de pantalla y una fila necesita que haga algo, quiero llegar a sus acciones y usarlas sin deslizar, sabiendo siempre en cuál estoy, para resolverlo en el momento, como lo hace quien desliza.
- Cuando abro Customers en el celular, entre pedidos o en medio de un chat, quiero ver a tantos de los que me deben como entren en una pantalla, cada uno con su monto y desde cuándo, y cobrarle a cualquiera ahí mismo, para decidir a quién reclamarle o cobrarle sin desplazarme por filas altas. (GH-2455. Afina el job de Customers de ver quién debe y cobrarle; no es un trabajo nuevo.)
- Cuando recorro Customers en el celular y presiono una fila, quiero que se vea un relleno suave y redondeado alrededor de toda la fila, con aire alrededor de las cifras, para saber sobre qué Customer tengo el dedo y seguir leyendo lo que debe. (Parte 3 de GH-2497. Afina el job de saber quién debe y cuánto; no es un trabajo nuevo.)
- Cuando recorro en el celular a los que me deben, entre pedidos o en medio de un chat, y ya sé a quién le voy a cobrar, quiero que un solo deslizamiento hasta el fondo abra el Record payment de esa persona, para empezar a cobrar en un solo movimiento sin tener que apuntarle a un botón. (GH-2499. Afina el job de GH-2455; no es un trabajo nuevo.)

# Sliding row

## Qué es

La fila compartida de las listas del celular que se desliza hacia la izquierda para mostrar sus acciones. Resuelve un problema de lectura: los botones siempre visibles ocupan ancho en cada fila y compiten con lo que quien vende lee ahí, aunque la mayoría de las filas no necesite ninguna acción en ese momento.

Es neutral: no sabe qué contiene la fila ni qué hacen sus acciones, y no tiene ningún texto propio.

La usan las filas de deudor de Customers en el celular, con una sola acción, "Collect", y con el deslizamiento entero prendido ("Dónde se usa", abajo). Ninguna otra pantalla la monta todavía.

Es solo para el celular: una pantalla que la monte mantiene sus acciones visibles en la computadora.

## Dónde se usa

### Customers, en el celular (GH-2455)

![Customers en el teléfono](../assets/screens/Clientes.webp)

Solo por debajo de 900 px. En la computadora, la fila de deudor conserva su botón "Collect" a la vista, con la disposición que define [debtor-row.md](debtor-row.md).

- **Qué filas se deslizan**: las de todo Customer que debe, en "Owed to you", en "All", en los resultados de búsqueda y en la lista plana que se ve cuando falla la lectura de deudores.
- **Cerrada**, muestra quién debe, cuánto y "owes you since dd/mm", con el monto y la fecha en el borde derecho. No tiene botón, chevron ni ninguna señal de que se desliza. Tocarla abre la ficha del Customer.
- **Abierta**, muestra una sola acción, "Collect", con su ícono y su palabra. Su nombre accesible es "Collect from <name>", y cada deudor tiene exactamente un link con ese nombre.
- **"Collect"** abre Record payment con ese Customer ya elegido, como un paso más en el historial de la app. Se llega de dos formas:
  - con un deslizamiento corto, que muestra "Collect" y no abre nada, y un toque ahí;
  - con un solo deslizamiento entero, soltado más allá del punto, que hace exactamente lo mismo que ese toque: el mismo link y el mismo paso en el historial. Vale en los cuatro estados de la lista y también desde una fila que ya estaba abierta. Sus reglas están en "El deslizamiento entero", abajo.
- **Ningún deslizamiento registra un Payment.** Quien vende siempre confirma en el formulario.
- **Las filas de quien no debe** conservan su chevron y no se deslizan. Son filas marcadas: con otra fila abierta, tocarlas solo la cierra.
- **Al volver de Record payment**, la lista está en el mismo lugar y todas las filas están cerradas, también cuando se llegó con un deslizamiento entero. El foco queda en el link de la fila, como lo define [payment-return.md](payment-return.md).
- **Detrás del formulario de un Customer nuevo**, las filas siguen inertes: no se deslizan ni responden.
- **Nada se guarda en el dispositivo**: ni qué fila estaba abierta ni si la persona ya deslizó alguna vez.

Costos aceptados:

- cobrar desde Customers en el celular pide un deslizamiento entero, o uno corto y un toque, en lugar del único toque que pedía el botón a la vista;
- una fila cerrada no avisa que se puede deslizar, ni que deslizarla entera abre Record payment.

Home no cambia: su bloque "Owed to you" conserva "Collect" a la vista.

#### La fila presionada (parte 3 de GH-2497)

Vale para toda fila de la lista de Customers en el celular, se deslice (la de un deudor) o no, cuando está cerrada y el dedo la presiona sin moverla.

- Muestra el relleno gris de siempre para lo presionado (`--superficie`) y se achica apenas, como antes.
- El relleno tiene la misma forma que el de la fila con foco: esquinas redondeadas (`--radio-campo`) y `--espacio-sm` (8 px) más allá de cada lado de la fila, medidos antes de que se achique.
- Aun achicada, el borde pintado queda separado de las cifras y de lo demás que la fila muestre en sus bordes: nunca lo toca ni lo corta.
- Una fila presionada que además tiene el foco muestra solo el relleno de presionada.
- La forma no cambia el tamaño de la fila ni agranda el ancho que se puede deslizar.
- La fila cerrada en reposo, la fila cerrada con foco, el relleno del avatar en reposo, los contornos y todo lo que se ve desde 900 px se ven como antes.

La forma se define en `web/src/styles/app.css`, no en la pieza; el gris y el achique salen del bloque compartido de lo presionado. Su especificidad es de (0,4,0) como máximo, para que la regla de la pieza se la quite a una fila en movimiento. Qué pasa con el relleno una vez que la fila se mueve lo dice "El aspecto del contenido mientras la fila se mueve", abajo.

## La pieza

Vive en `web/src/components/SlidingRow.tsx`, con su geometría y su aspecto en `web/src/components/SlidingRow.css`.

Recibe:

- `children`: el contenido de la fila, que lleva su propio link.
- `actions`: una o más acciones ya armadas, en orden; la última queda en el extremo derecho.
- `fullSlide`: opcional y apagada por defecto. Prende "El deslizamiento entero" (abajo) y solo se acepta cuando hay exactamente una acción. La prende `ClienteFila` en la fila de deudor del celular.

Exporta:

- `SLIDING_ROW_ACTION_CLASS`: el nombre de la clase que lleva cada acción, `sliding-row__action`. `ClienteFila` escribe esa clase como texto literal en lugar de importar la constante, porque el control que revisa las clases de los botones lee solo literales; sus tests de pantalla la comparan con la constante;
- `LIST_ROW_ATTRIBUTE`: el atributo marcador, `data-list-row`, que la fila lleva siempre y que también se puede poner en filas de una lista que no se deslizan. Una fila que lo lleva es una fila marcada: con una fila abierta, tocarla solo cierra la abierta.

No importa nada de `screens/`, `api/` ni `copy/`.

## El gesto

- Cerrada, la fila muestra solo su contenido y nada de las acciones asoma por el borde derecho.
- Al deslizarla hacia la izquierda aparecen todas sus acciones, en el orden dado.
- El movimiento es el scroll propio del navegador, que se detiene en la fila cerrada o en la fila abierta. No hay código que siga el dedo.
- Un celular como el iPhone deja estirar la fila un poco más allá de su final mientras el dedo tira. Al soltarla, vuelve al mismo lugar de siempre. Qué se ve en ese espacio de más lo dice "El aspecto de una acción".
- Deslizar no abre el link de la fila ni dispara una acción. La única excepción es una fila con la opción de "El deslizamiento entero", soltada más allá del punto.
- Una franja transparente en el borde izquierdo, del ancho del margen de la página, queda fuera del deslizamiento para el gesto de volver del celular. No ocupa lugar en la fila.
- El movimiento es suave solo si la persona no pidió reducir el movimiento.
- Las acciones siguen disponibles para las tecnologías de asistencia con la fila cerrada.

### El deslizamiento entero (GH-2499)

Una opción de la pieza, `fullSlide`, para que deslizar la fila casi hasta el fondo alcance para ejecutar su única acción, sin tocarla después. **La prenden las filas de deudor de Customers en el celular**, donde ejecutar "Collect" abre Record payment y no registra nada. Ninguna otra pantalla la prende. Una acción que borra o cambia algo sin un formulario propio nunca la usa. La opción reemplaza una sola decisión de #1834: que un deslizamiento entero no hiciera nada más que uno corto. El resto de #1834 sigue igual.

Sin la opción, la estructura de la fila, el ancho que se puede recorrer y su comportamiento son los del resto de este documento. Con la opción, deslizar solo una parte y tocar la acción sigue funcionando igual.

**Cuándo se ejecuta**

- El punto está al 60 % del ancho de la fila, medido desde la fila cerrada, también cuando el deslizamiento empieza con la fila abierta.
- Un toque puede ejecutar la acción solo si ese mismo toque deslizó la fila más hacia la izquierda en algún momento. Un toque va desde que se apoya el primer dedo en la fila hasta que la dejan todos. El movimiento propio de la fila al cerrarse no cuenta como deslizarla.
- En ese toque, cuenta solo dónde está la fila cuando la deja el último dedo, nunca la velocidad ni el movimiento posterior. Con dos dedos sobre la fila, levantar uno no ejecuta nada.
- Soltada más allá del punto, la acción se ejecuta una sola vez, exactamente como con un toque, y la fila termina cerrada.
- Soltada antes del punto, con la señal apagada, no se ejecuta nada y la fila descansa abierta o cerrada, como siempre.

**Qué se ve antes de soltar**

- El color de la acción llena todo el espacio que deja la fila, antes y después del punto. El color no cambia al llegar al punto.
- Hasta el punto, el ícono y la palabra se quedan en el borde de la pantalla. Más allá del punto, pasan juntos a quedar pegados al contenido, enteros y sin taparlo nunca. Esa es la señal de que soltar ejecuta la acción (decisión del dueño).
- La señal se prende al 60 % y se apaga recién cuando la fila vuelve por debajo del 55 %, así que no titila con el dedo apoyado en el punto. Al apagarse, el ícono y la palabra vuelven al borde.
- Lo que se ve y lo que hace soltar coinciden siempre: entre el 55 % y el 60 %, soltar ejecuta la acción si la señal está prendida y no hace nada si está apagada.
- El cambio es una animación corta, o ninguna si la persona pidió reducir el movimiento.
- La señal existe solo mientras hay un dedo sobre la fila, y solo en un toque que la deslizó hacia la izquierda.

**Qué nunca ejecuta nada**

- Una fila soltada a la mitad de su ancho o menos, medido desde la fila cerrada.
- Una fila llevada más allá del punto y devuelta hasta que la señal se apaga, antes de soltarla.
- Un deslizamiento corto y rápido, tampoco cuando la fila termina de moverse sola.
- Un toque que no deslizó la fila hacia la izquierda, aunque la fila esté más allá del punto. Pasa cuando la fila todavía está volviendo después de ejecutar su acción y se la toca, se la arrastra hacia la derecha o se empieza a mover la lista desde ella: no se ve la señal, no se ejecuta nada y la fila descansa abierta o cerrada, como siempre. Si en cambio ese toque la desliza otra vez hacia la izquierda, valen las reglas de arriba.
- Un toque que el celular cancela. Después de uno, la señal no vuelve hasta que todos los dedos dejaron la fila y empieza un toque nuevo.
- Un scroll vertical, el gesto de volver, la rueda del mouse, un trackpad o el foco.
- Una acción no disponible: tampoco muestra la señal, y la fila se ve y se mueve como sin la opción. Vale cómo está la acción en el momento de soltar.

El uso con teclado y con lector de pantalla no cambia: una acción que recibe el foco abre la fila solo hasta el ancho de la propia acción.

La señal se marca en la fila con el atributo `data-full-slide`, que `slidingRowFullSlide.ts` escribe directamente en el DOM, como `SlidingRow.tsx` escribe `data-slid`.

### El aspecto del contenido mientras la fila se mueve

- Mientras la fila se desliza, está abierta o está volviendo, su contenido no tiene ningún relleno: el fondo de la página llega desde el contenido hasta la acción, sin un bloque que toque las cifras y sin un hueco antes de la acción.
- Apenas la fila se mueve, se van el relleno de presionada, el achique y el aspecto de presionado del avatar. No vuelven durante ese gesto, aunque el dedo se detenga o regrese al punto de partida.
- También se va el relleno del foco, con sus sombras laterales. Vuelve cuando no queda ningún dedo sobre la fila, la fila está cerrada del todo y su link todavía tiene el foco. La fila no pierde el foco en ningún momento.
- Este estado termina solo cuando se cumplen las dos cosas, en cualquier orden: la fila está cerrada del todo y no hay ningún dedo sobre ella. Con dos dedos sobre la fila, levantar uno no alcanza. Un dedo fuera de la fila no cuenta, y un toque que el celular cancela cuenta como un dedo levantado.
- Los contornos de foco no cambian, y tampoco el ancho que se puede recorrer ni el lugar donde se detiene la fila abierta.
- La fila cerrada (en reposo, presionada sin haberse movido o con foco), la fila abierta en reposo sin foco y el círculo del avatar en reposo se ven como siempre.

El estado se marca en la fila con el atributo `data-slid`, que `SlidingRow.tsx` escribe directamente en el DOM.

Costo aceptado: una fila que queda abierta con el foco en su link no muestra el relleno del foco hasta que se cierra.

### El aspecto de una acción

Decisión del dueño (Design 1: A):

- Un bloque verde, plano y de esquinas rectas, tan alto como la fila, con el ícono arriba de la palabra. No toca la fila siguiente.
- Mide como mínimo 44 x 44 px. Todas las acciones tienen el mismo ancho, de unos 80 px, con un ícono de 20 px y la palabra a 13 px con peso 600.
- La palabra nunca se corta ni se acorta: pasa a otra línea dentro del bloque, aunque sea una sola palabra larga, y la fila crece si hace falta. Tiene esa misma altura cerrada y abierta, así que deslizar no mueve nada en vertical.
- Presionada, muestra un anillo interior de color `--papel` y no se achica, para que no se abra un hueco alrededor del bloque.
- No disponible, usa los mismos valores que cualquier botón no disponible de la app.

**El color de la última acción llega siempre al borde de la pantalla**, también cuando la fila se estira más allá de su final (GH-2497):

- El espacio de más toma el color propio de la última acción, disponible, no disponible o presionada, como un solo bloque sin costura. Nunca se ve ahí el fondo de la página.
- Presionada, el anillo interior se queda dentro del botón y el espacio de más conserva el color del bloque. Ese anillo no cuenta como una costura.
- El ícono y la palabra conservan su tamaño y su lugar en el botón, y se mueven con la fila. Con "El deslizamiento entero" prendido, el botón entero sigue en cambio las reglas de esa sección.
- Ese color no le suma ancho a la fila, no cambia el lugar donde se detiene, no tapa ninguna acción anterior y no asoma en una fila cerrada. Con "El deslizamiento entero" prendido y la acción disponible, el espacio pintado sí es tan ancho como la fila y se puede recorrer, pero la fila abierta se detiene igual en el ancho de la acción.

Límite aceptado: con los colores forzados del sistema, el espacio de más no lleva el color de la acción.

Este aspecto está definido solo en `SlidingRow.css`, con tokens de diseño, y es la segunda excepción a la regla de que una clase pasada a un botón no le da un aspecto propio.

## Uso sin el gesto

Quien usa un teclado o un lector de pantalla llega a todas las acciones sin deslizar y sin un paso previo para abrir la fila: alcanza con llevar el foco a la acción.

- Cuando una acción recibe el foco, su fila se abre y se cierra cualquier otra que estuviera abierta.
- Mientras el foco pasa de una acción a otra de la misma fila, la fila sigue abierta.
- Cuando el foco sale de sus acciones, aunque pase al link de la misma fila, se cierra.
- Activar con el teclado la acción que tiene el foco la ejecuta una sola vez y la fila sigue abierta. Se cierra cuando el foco sale de sus acciones o de cualquiera de las otras formas de cerrarla.
- Si la página se mueve mientras una acción tiene el foco, la fila no se cierra. Después de un toque o de un click del mouse, el foco ya no la sostiene y mover la página la cierra.
- Un diálogo que toma el foco cuenta como una salida: la fila se cierra detrás y los controles del diálogo funcionan. Si el diálogo devuelve el foco a la acción, la fila se vuelve a abrir.
- Pasar a otra app o a otra ventana y volver no cuenta como una salida del foco.
- Si la acción que tiene el foco se reemplaza por otra, o se deshabilita y pierde el foco, eso no cierra la fila por sí mismo. La cierra el siguiente movimiento de la página, o que el foco llegue a un lugar fuera de sus acciones.
- El contorno de foco del contenido y el de las acciones se ven enteros, dentro de la fila. En Customers, el link de la fila con foco muestra en cambio, con la fila cerrada, el relleno suave de [payment-return.md](payment-return.md), sin contorno visible.

Límites aceptados:

- Un lector de pantalla del celular que activa una acción con un toque cierra la fila como cualquier toque. La fila no intenta detectar si hay un lector de pantalla.
- La rueda del mouse no cierra una fila sostenida por el foco del teclado.

## Una sola fila abierta

Una fila deslizada hacia la izquierda, o con el foco en una de sus acciones, queda abierta, y en toda la página queda abierta una sola a la vez. Mientras una se abre, la anterior todavía puede verse cerrándose.

Una fila que se está cerrando nunca vuelve a contarse como abierta por su propio movimiento. Si la persona la agarra a mitad de camino, o si una de sus acciones recibe el foco, se puede volver a abrir.

### Cómo se cierra

La fila abierta se cierra cuando:

- se desliza otra fila, o una acción de otra fila recibe el foco;
- se toca en otro lugar;
- se mueve la página, el panel o la Sheet que la contiene, salvo mientras la sostiene el foco ("Uso sin el gesto"); el movimiento de otra fila no cuenta;
- se la desliza de vuelta;
- se toca una de sus acciones;
- un deslizamiento entero ejecuta su acción, en una fila con esa opción;
- el foco sale de sus acciones.

### Qué hace un toque con una fila abierta

| Se toca | Qué pasa |
|---|---|
| Otra fila que se desliza | Se cierra la abierta. En la fila tocada no se abre ni se dispara nada. |
| El contenido de la propia fila abierta | Se cierra. Su link no se abre. |
| Una fila marcada que no se desliza | Se cierra la abierta. En la fila marcada no se abre ni se dispara nada. |
| Una acción de la fila abierta | La acción se ejecuta y la fila se cierra. |
| Una acción no disponible de la fila abierta | No pasa nada y la fila sigue abierta. |
| Un control fuera de las filas | El control funciona con ese mismo toque y la fila se cierra. |

La tabla vale igual para una fila abierta por el foco, aunque todavía no se haya movido o el propio toque se lleve el foco antes de terminar.

El toque siguiente al que cerró la fila funciona como siempre.

### Casos límite

- Un toque que se convierte en scroll, o que el celular cancela, no cierra nada por sí mismo ni anula ningún toque. La fila se cierra solo si de verdad se mueve lo que la contiene.
- Un toque que no produce un click, como en las zonas sin controles en Safari de iOS, igual cierra la fila, y lo que se toque o se active con el teclado después funciona como siempre.
- Un click que no viene de un toque (`event.detail === 0`), como el del teclado, nunca se anula y nunca cierra la fila por sí mismo: sobre una acción de la fila abierta, la ejecuta y la fila sigue abierta. El deslizamiento entero ejecuta la acción con un click así, y por eso cierra la fila en un paso aparte.
- Un click en un diálogo que la fila dibuja fuera de ella (un portal) no cuenta como un click dentro de la fila.
- Si el navegador ya devolvió la fila abierta a su posición cerrada y el foco no la sostiene, el toque siguiente en otra fila funciona como siempre.
- Si la fila abierta desaparece de la pantalla, deja de contar como abierta, aunque tuviera el foco. Un toque que en ese momento ya había empezado en otra fila marcada sigue sin abrir ni disparar nada, y el toque siguiente funciona como siempre.

## Cómo se mide

Los tests de la pieza comprueban el orden de las acciones, que estén accesibles con la fila cerrada, que deslizar sin la opción no active nada y que la hoja de estilos declare la geometría y el aspecto de arriba. También comprueban que quede una sola fila abierta, cada forma de cerrarla, qué hace cada toque de la tabla, los casos límite, cuándo empieza y cuándo termina el estado de "El aspecto del contenido mientras la fila se mueve" y cada regla de "Uso sin el gesto", incluidas las tres reglas de contorno de foco en la hoja de estilos: la del contenido, la de las acciones y la de una acción no disponible. No pueden probar un toque real, dónde se detiene el scroll, qué regla de estilo gana, que los contornos se vean enteros ni qué hace un lector de pantalla del celular.

De "El deslizamiento entero", esos tests comprueban las marcas del 60 % y del 55 %, el último de dos dedos, un toque cancelado, el movimiento sin ningún dedo sobre la fila, un toque sobre la fila que está volviendo, con y sin un nuevo deslizamiento hacia la izquierda, una acción no disponible, la fila sin la opción, una fila de ancho cero, la ejecución con su cierre y hasta dónde abre el foco.

Con toque real, el deslizamiento entero lo comprueba en el navegador `web/e2e/slidingRowFull.spec.ts`, sobre una fila de deudor de Customers:

- soltada más allá del punto, desde cerrada y desde abierta, abre Record payment con ese Customer y registra 0 Payments;
- no abre nada al ir más allá del punto y volver, con un deslizamiento corto y rápido (tampoco cuando la fila se detiene), con un toque cancelado más allá del punto, con un scroll vertical ni al arrastrar hacia la derecha desde la franja izquierda de una fila abierta, donde empieza el gesto de volver (Chromium no tiene el gesto del sistema);
- al cerrar el formulario, la lista está en el mismo lugar, la fila está cerrada y el foco está en su link, como después de un toque;
- más allá del punto, el ícono y la palabra están junto al contenido, enteros y sin tocar las cifras, y de vuelta por debajo están en el borde, en claro y en oscuro, a 320 y a 390 px;
- con el dedo apoyado en el punto, no alternan;
- con el movimiento reducido, nada se anima.

Lo que solo muestra un iPhone real (dónde se detiene la fila, su inercia, su estiramiento y cómo se siente el cambio de lugar bajo el dedo) está listado en `docs/evidence/GH-2499/e2e-full-slide.md`, junto a las capturas.

El aspecto del contenido en movimiento lo comprueba en el navegador `web/e2e/slidingRowLook.spec.ts`, sobre una fila de deudor de Customers, en claro y en oscuro y a 320, 390 y 430 px:

- con foco real y un toque real continuo: a mitad de camino, abierta y de vuelta en el inicio con el dedo apoyado no hay relleno; al levantar el dedo, con la fila cerrada, vuelve el relleno del foco;
- con el aspecto de presionada, a mitad de camino y abierta: no hay relleno, sombra, achique ni aspecto de presionado en el avatar. El estado `:active` se fuerza, porque Chromium lo suelta cuando empieza el scroll; así que esta prueba demuestra los estilos, no lo que hace iOS, que se mira en un celular;
- el ancho que se puede recorrer y el lugar donde se detiene la fila abierta, que es el ancho de la acción y se mide después de levantar el dedo, no cambian.

`web/e2e/slidingRowEdge.spec.ts` comprueba en un navegador, a 320, 390 y 430 px y en claro y oscuro, que el color de la última acción, disponible, no disponible y presionada, llegue desde el contenido hasta el borde de la pantalla con la fila más allá de su posición abierta, y que la acción presionada conserve su anillo interior. También comprueba que la fila abierta se detenga en el ancho de la acción, y que una fila cerrada no muestre nada de la acción. Con una acción disponible, la prueba desplaza la fila más allá, por el espacio que agrega el deslizamiento entero. Con una no disponible ese espacio no existe y el navegador de los tests no estira una fila, así que el estiramiento se simula corriendo el contenido y las acciones dentro del test. Ninguno de los dos casos prueba el estiramiento real de un iPhone.

### Para quien vende, en cualquier pantalla que la monte

Estos criterios se comprueban en un navegador, y los del toque y el lector de pantalla en un celular. Customers es la primera pantalla donde se pueden comprobar.

1. Cerrada, muestra solo su contenido, y un deslizamiento hacia la izquierda muestra todas las acciones, en orden.
2. Deslizar nunca abre el link ni dispara una acción, salvo un deslizamiento entero en una fila con esa opción, y tanto el scroll de la lista como el gesto de volver del celular funcionan como antes.
3. Una acción a la vista es fácil de leer y de tocar, mide al menos 44 x 44 px y se ve distinta cuando está presionada o no disponible.
4. Nunca queda más de una fila abierta en la página.
5. Con una fila abierta, tocar cualquier fila que se desliza o marcada solo la cierra, salvo las acciones de la propia fila abierta.
6. Cerrar no suma ningún paso: las acciones y los controles fuera de las filas funcionan con el primer toque, y el toque siguiente funciona como siempre.
7. Se llega a todas las acciones de todas las filas y se las ejecuta sin deslizar y sin un paso previo. La acción con el foco se ve en su fila abierta, y su contorno y el del contenido (en Customers, su relleno, con la fila cerrada) se ven enteros, dentro de la fila.
8. Una acción activada con el teclado se ejecuta exactamente una vez, y la fila sigue abierta mientras el foco está en sus acciones, así que la persona no pierde su lugar. Valen los límites aceptados de "Uso sin el gesto".
9. Para quien desliza y toca, nada cambia por el uso sin el gesto.
10. Con la fila estirada más allá de su final, entre la última acción y el borde de la pantalla no se ve ningún hueco ni costura, y la fila se detiene en el mismo lugar que antes.
11. Mientras la fila se desliza, está abierta o está volviendo, su contenido muestra 0 rellenos y no queda ningún hueco entre el fondo del contenido y la acción.

### El deslizamiento entero, en una fila con la opción (GH-2499)

1. **Un solo movimiento**: desde la fila cerrada o abierta, un deslizamiento soltado más allá del punto ejecuta la acción exactamente 1 vez, como un toque, y la fila termina cerrada.
2. **Sin accidentes**: la acción se ejecuta 0 veces al soltar antes del punto con la señal apagada y en cada caso de "Qué nunca ejecuta nada", incluido un toque sobre la fila que todavía está volviendo.
3. **Se sabe antes de soltar**: lo que se ve antes de soltar coincide siempre con lo que pasa al soltar.
4. **Sin la opción, nada cambia**: la fila se ve y se comporta como siempre, también con teclado y con lector de pantalla.

### En Customers, en el celular (GH-2455 y GH-2499)

1. **Más deudores a la vista**: a 390 px y con los mismos datos, la fila de deudor es más baja que antes y entra al menos una fila entera más. El PR lleva el alto de la fila y la cantidad de filas enteras, antes y después.
2. **Cobrar ahí mismo**: un solo deslizamiento entero, o uno corto y un toque, abren Record payment con el Customer elegido en 4 de 4 estados de la lista ("Owed to you", "All", búsqueda y lista plana). Un deslizamiento corto abre algo en 0, y cualquier deslizamiento registra un Payment en 0. Los tests de pantalla comprueban en los cuatro estados que cada fila de deudor se deslice, que tenga prendido el deslizamiento entero y que su único "Collect" apunte a ese Record payment. Con toque real, `web/e2e/clientesCobrar.spec.ts` lo abre con un deslizamiento corto y un toque en "Owed to you" y en "All", y comprueba que el deslizamiento corto solo no abra nada; `web/e2e/slidingRowFull.spec.ts` lo abre con un deslizamiento entero en "Owed to you". Todavía no tienen una prueba con toque real el deslizamiento entero en "All" ni ningún deslizamiento en la búsqueda y en la lista plana. `tapBudget` cuenta los deslizamientos aparte de los toques.
3. **De vuelta en su lugar**: al volver de Record payment, la lista está donde estaba y hay 0 filas abiertas, también cuando "Close" se activa con el teclado (`web/e2e/cobroHoja.spec.ts`) y cuando se llegó con un deslizamiento entero (`web/e2e/slidingRowFull.spec.ts`).
4. **Fácil de leer**: cerrada, a 320 y a 390 px, la fila muestra quién, cuánto y desde cuándo, y nada de la acción asoma.
5. **Un solo link**: cada deudor tiene exactamente un link "Collect from <name>".
6. **Sin infractores**: el Mobile check pasa con 0 entradas nuevas en las listas de infractores.
7. **Fila presionada (parte 3 de GH-2497)**: con un toque real quieto sobre la fila de un deudor y sobre la de quien no debe nada, en claro y en oscuro, a 320, 390 y 430 px, las dos muestran el relleno gris, las esquinas redondeadas y la extensión a cada lado en 6 de 6 combinaciones, y el borde pintado toca o corta las cifras en 0, aun con la fila achicada. Lo comprueba `web/e2e/customerRowPress.spec.ts`, que termina cada toque cancelándolo, así que no abre nada. El estado presionado lo fuerza la prueba mientras el dedo está apoyado, porque el navegador de pruebas no lo activa con un toque sostenido: comprueba los estilos de la fila presionada, no que el toque la presione. También se mira a ojo en la app en marcha, y lo que muestra un iPhone real lo comprueba el dueño.

No hay medición de uso en la app.

## Fuera de alcance

- Una acción "Remind" en la fila de deudor (#1374).
- Deslizar las filas de Home o de otras listas, o deslizar en la computadora.
- Una señal, un aviso o una explicación de que la fila se desliza, o de que deslizarla entera ejecuta su acción.
- El deslizamiento entero en una fila con más de una acción.
- Recordar qué fila estaba abierta.
- La forma del relleno de presionada en las filas de otras listas.
