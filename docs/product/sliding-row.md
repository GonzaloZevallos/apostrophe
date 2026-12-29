# Sliding row

## Jobs

- Cuando voy bajando por una lista en el celular y una fila necesita que haga algo, quiero deslizarla hacia la izquierda y encontrar ahí sus acciones, como ya hago en WhatsApp o Telegram, para resolverlo en el momento mientras las demás filas siguen siendo fáciles de leer.

## Qué es

La fila compartida de las listas del celular que se desliza hacia la izquierda para mostrar sus acciones. Resuelve un problema de lectura: los botones siempre visibles ocupan ancho en cada fila y compiten con lo que quien vende lee ahí, aunque la mayoría de las filas no necesite ninguna acción en ese momento.

Es neutral: no sabe qué contiene la fila ni qué hacen sus acciones, y no tiene ningún texto propio.

**Todavía ninguna pantalla la monta**, así que nada de lo que ve quien vende cambia.

Es solo para el celular: una pantalla que la monte mantiene sus acciones visibles en la computadora.

## La pieza

Vive en `web/src/components/SlidingRow.tsx`, con su geometría en `web/src/components/SlidingRow.css`.

Recibe:

- `children`: el contenido de la fila, que lleva su propio link.
- `actions`: una o más acciones ya armadas, en orden; la última queda en el extremo derecho.

Exporta:

- `SLIDING_ROW_ACTION_CLASS`: el nombre de la clase que lleva cada acción, `sliding-row__action`;
- `LIST_ROW_ATTRIBUTE`: el atributo marcador, `data-list-row`, que la fila lleva siempre y que también se puede poner en filas de una lista que no se deslizan.

No importa nada de `screens/`, `api/` ni `copy/`.

## El gesto

- Cerrada, la fila muestra solo su contenido y nada de las acciones asoma por el borde derecho.
- Al deslizarla hacia la izquierda aparecen todas sus acciones, en el orden dado.
- El movimiento es el scroll propio del navegador, que se detiene en la fila cerrada o en la fila abierta. No hay código que siga el dedo.
- Deslizar no abre el link de la fila ni dispara una acción.
- Una franja transparente en el borde izquierdo, del ancho del margen de la página, queda fuera del deslizamiento para el gesto de volver del celular. No ocupa lugar en la fila.
- El movimiento es suave solo si la persona no pidió reducir el movimiento.
- Las acciones siguen disponibles para las tecnologías de asistencia con la fila cerrada.

## Cómo se mide

Los tests de la pieza comprueban el orden de las acciones, que estén accesibles con la fila cerrada, que deslizar no active nada y que la hoja de estilos declare la geometría de arriba. No pueden probar el toque, dónde se detiene el scroll ni qué regla de estilo gana.

Los criterios de éxito para quien vende se comprueban en un navegador cuando una pantalla monte la fila:

1. Cerrada, muestra solo su contenido, y un deslizamiento hacia la izquierda muestra todas las acciones, en orden.
2. Deslizar nunca abre el link ni dispara una acción, y tanto el scroll de la lista como el gesto de volver del celular funcionan como antes.
