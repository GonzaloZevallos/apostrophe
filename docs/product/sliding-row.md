# Sliding row

## Jobs

- Cuando voy bajando por una lista en el celular y una fila necesita que haga algo, quiero deslizarla hacia la izquierda y encontrar ahí sus acciones, como ya hago en WhatsApp o Telegram, para resolverlo en el momento mientras las demás filas siguen siendo fáciles de leer.
- Cuando deslizo una fila en el celular para hacer algo con ella, quiero que cada acción se destaque con su ícono y su palabra completa, para tocar la correcta sin adivinar.
- Cuando dejé una fila abierta en el celular y sigo con otra cosa (toco otra fila, muevo la lista o cambio de idea), quiero que la fila abierta se cierre sin que ese toque abra ni dispare nada en una fila, para seguir recorriendo la lista sin terminar en una pantalla que no pedí.

## Qué es

La fila compartida de las listas del celular que se desliza hacia la izquierda para mostrar sus acciones. Resuelve un problema de lectura: los botones siempre visibles ocupan ancho en cada fila y compiten con lo que quien vende lee ahí, aunque la mayoría de las filas no necesite ninguna acción en ese momento.

Es neutral: no sabe qué contiene la fila ni qué hacen sus acciones, y no tiene ningún texto propio.

**Todavía ninguna pantalla la monta**, así que nada de lo que ve quien vende cambia.

Es solo para el celular: una pantalla que la monte mantiene sus acciones visibles en la computadora.

## La pieza

Vive en `web/src/components/SlidingRow.tsx`, con su geometría y su aspecto en `web/src/components/SlidingRow.css`.

Recibe:

- `children`: el contenido de la fila, que lleva su propio link.
- `actions`: una o más acciones ya armadas, en orden; la última queda en el extremo derecho.

Exporta:

- `SLIDING_ROW_ACTION_CLASS`: el nombre de la clase que lleva cada acción, `sliding-row__action`;
- `LIST_ROW_ATTRIBUTE`: el atributo marcador, `data-list-row`, que la fila lleva siempre y que también se puede poner en filas de una lista que no se deslizan. Una fila que lo lleva es una fila marcada: con una fila abierta, tocarla solo cierra la abierta.

No importa nada de `screens/`, `api/` ni `copy/`.

## El gesto

- Cerrada, la fila muestra solo su contenido y nada de las acciones asoma por el borde derecho.
- Al deslizarla hacia la izquierda aparecen todas sus acciones, en el orden dado.
- El movimiento es el scroll propio del navegador, que se detiene en la fila cerrada o en la fila abierta. No hay código que siga el dedo.
- Deslizar no abre el link de la fila ni dispara una acción.
- Una franja transparente en el borde izquierdo, del ancho del margen de la página, queda fuera del deslizamiento para el gesto de volver del celular. No ocupa lugar en la fila.
- El movimiento es suave solo si la persona no pidió reducir el movimiento.
- Las acciones siguen disponibles para las tecnologías de asistencia con la fila cerrada.

### El aspecto de una acción

Decisión del dueño (Design 1: A):

- Un bloque verde, plano y de esquinas rectas, tan alto como la fila, con el ícono arriba de la palabra. No toca la fila siguiente.
- Mide como mínimo 44 x 44 px. Todas las acciones tienen el mismo ancho, de unos 80 px, con un ícono de 20 px y la palabra a 13 px con peso 600.
- La palabra nunca se corta ni se acorta: pasa a otra línea dentro del bloque, aunque sea una sola palabra larga, y la fila crece si hace falta. Tiene esa misma altura cerrada y abierta, así que deslizar no mueve nada en vertical.
- Presionada, muestra un anillo interior de color `--papel` y no se achica, para que no se abra un hueco alrededor del bloque.
- No disponible, usa los mismos valores que cualquier botón no disponible de la app.

Este aspecto está definido solo en `SlidingRow.css`, con tokens de diseño, y es la segunda excepción a la regla de que una clase pasada a un botón no le da un aspecto propio.

## Una sola fila abierta

Una fila deslizada hacia la izquierda queda abierta, y en toda la página queda abierta una sola a la vez. Mientras una se abre, la anterior todavía puede verse cerrándose.

Una fila que se está cerrando nunca vuelve a contarse como abierta por su propio movimiento. Si la persona la agarra a mitad de camino, la puede volver a abrir.

### Cómo se cierra

La fila abierta se cierra cuando:

- se desliza otra fila;
- se toca en otro lugar;
- se mueve la página, el panel o la Sheet que la contiene; el movimiento de otra fila no cuenta;
- se la desliza de vuelta;
- se toca una de sus acciones.

### Qué hace un toque con una fila abierta

| Se toca | Qué pasa |
|---|---|
| Otra fila que se desliza | Se cierra la abierta. En la fila tocada no se abre ni se dispara nada. |
| El contenido de la propia fila abierta | Se cierra. Su link no se abre. |
| Una fila marcada que no se desliza | Se cierra la abierta. En la fila marcada no se abre ni se dispara nada. |
| Una acción de la fila abierta | La acción se ejecuta y la fila se cierra. |
| Una acción no disponible de la fila abierta | No pasa nada y la fila sigue abierta. |
| Un control fuera de las filas | El control funciona con ese mismo toque y la fila se cierra. |

El toque siguiente al que cerró la fila funciona como siempre.

### Casos límite

- Un toque que se convierte en scroll, o que el celular cancela, no cierra nada por sí mismo ni anula ningún toque. La fila se cierra solo si de verdad se mueve lo que la contiene.
- Un toque que no produce un click, como en las zonas sin controles en Safari de iOS, igual cierra la fila, y lo que se toque o se active con el teclado después funciona como siempre.
- Un click hecho con el teclado o con un lector de pantalla nunca se anula y nunca cierra la fila por sí mismo: sobre una acción de la fila abierta, la ejecuta y la fila sigue abierta.
- Un click en un diálogo que la fila dibuja fuera de ella (un portal) no cuenta como un click dentro de la fila.
- Si el navegador ya devolvió la fila abierta a su posición cerrada, el toque siguiente en otra fila funciona como siempre.
- Si la fila abierta desaparece de la pantalla, deja de contar como abierta. Un toque que en ese momento ya había empezado en otra fila marcada sigue sin abrir ni disparar nada, y el toque siguiente funciona como siempre.

## Cómo se mide

Los tests de la pieza comprueban el orden de las acciones, que estén accesibles con la fila cerrada, que deslizar no active nada y que la hoja de estilos declare la geometría y el aspecto de arriba. También comprueban que quede una sola fila abierta, cada forma de cerrarla, qué hace cada toque de la tabla y los casos límite. No pueden probar un toque real, dónde se detiene el scroll ni qué regla de estilo gana.

Los criterios de éxito para quien vende se comprueban cuando una pantalla monte la fila, en un navegador, y los del toque en un celular:

1. Cerrada, muestra solo su contenido, y un deslizamiento hacia la izquierda muestra todas las acciones, en orden.
2. Deslizar nunca abre el link ni dispara una acción, y tanto el scroll de la lista como el gesto de volver del celular funcionan como antes.
3. Una acción a la vista es fácil de leer y de tocar, mide al menos 44 x 44 px y se ve distinta cuando está presionada o no disponible.
4. Nunca queda más de una fila abierta en la página.
5. Con una fila abierta, tocar cualquier fila que se desliza o marcada solo la cierra, salvo las acciones de la propia fila abierta.
6. Cerrar no suma ningún paso: las acciones y los controles fuera de las filas funcionan con el primer toque, y el toque siguiente funciona como siempre.
