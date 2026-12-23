# Controles compartidos

## Jobs

- Cuando abro un formulario o un detalle en una Sheet, quiero encontrar "Close" siempre en el mismo lugar, para salir sin buscarlo.
- Cuando leo una Sheet o un formulario de Settings, quiero que el título y el contenido empiecen en la misma línea, para recorrerlo de un vistazo.
- When I look at a screen, I want a link to look the same everywhere and an action never to look like one, so I know what will happen before I tap.

## Encabezado de una Sheet

- "Close" está siempre en el extremo derecho, sea cual sea el largo del título: su borde derecho coincide con el borde derecho del contenido de abajo.
- El título empieza en la misma línea vertical que el contenido de abajo. Esto vale también para los formularios de Settings.
- Un título largo pasa a otra línea o se corta, según la pantalla, y nunca empuja "Close" fuera de la pantalla, ni siquiera a 320 px de ancho.
- "Close" conserva un área táctil de 44 px como mínimo y al menos 8 px entre lo que se ve de él y cualquier borde, divisor u otro control.
- Las reglas valen en el teléfono y en la computadora, donde el mismo formulario conserva su propio marco.
- Se cumplen en el encabezado compartido, nunca con un ajuste propio de una pantalla.
- Si un dibujo muestra otra cosa, gana este texto.

## Enlaces de texto

Qué es un enlace y qué es una acción lo decide `docs/product/icon-and-text-rule.md`. Acá se define solo cómo se ve cada uno.

- Hay un solo estilo de enlace de texto: una línea recta, pegada a la palabra y del ancho de la palabra. Nunca ocupa el ancho de la tarjeta ni se curva en las puntas.
- Todo enlace de texto real lleva esa línea, en toda pantalla, como "Go to the catalog" y "Edit header and footer". Ninguna pantalla la quita ni la dibuja de otra forma.
- Una acción no lleva línea, aunque sea solo texto. "Change", en New sale, es una acción: se dibuja como acción y sin línea.
- Los botones de volver no llevan línea. "‹ Analysis", en Expenses, es el botón redondo de volver que define `expenses.md`: su contorno redondo se ve en todo ancho en que aparece el botón.
- La marca de coincidencia de Customer search conserva su subrayado por decisión del dueño. No es un enlace.
- La marca de la opción activa de unas pestañas es propia de las pestañas, no una línea de enlace.
- Con línea o sin ella, el control conserva su zona de toque de al menos 44 px, el foco visible, el contraste en claro y en oscuro, al menos 8 px hasta cualquier borde, divisor u otro control, y su rol y nombre accesible.
