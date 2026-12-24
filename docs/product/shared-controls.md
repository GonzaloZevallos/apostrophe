# Controles compartidos

## Jobs

- Cuando abro un formulario o un detalle en una Sheet, quiero encontrar "Close" siempre en el mismo lugar, para salir sin buscarlo.
- Cuando leo una Sheet o un formulario de Settings, quiero que el título y el contenido empiecen en la misma línea, para recorrerlo de un vistazo.
- Cuando cargo un dato en cualquier formulario, quiero que cada control se vea y se lea igual en todas las pantallas, para completarlo rápido desde el teléfono sin dudar qué es cada cosa.
- Cuando uso el texto agrandado, quiero que los controles sigan completos y con aire, para leerlos y tocarlos sin equivocarme.
- When I look at a screen, I want a link to look the same everywhere and an action never to look like one, so I know what will happen before I tap.

## Alcance

Esta definición dice cómo se ven los controles compartidos de los formularios. No cambia qué hace, valida ni guarda ninguno. Cada regla vale en todas las pantallas que usan el control, en claro y en oscuro, en el teléfono y en la computadora.

## Reglas

- **Un solo lugar:** cada regla se cumple en el componente compartido o en la regla de CSS compartida, nunca con una excepción por pantalla.
- **Grupo de opciones:** no lleva marco. Su título se ve como la etiqueta de un campo y sigue siendo el nombre accesible del grupo.
- **Áreas de texto:** un área de texto tiene el mismo espacio interior que un campo de texto. El texto nunca toca el borde superior ni queda cortado por una esquina redondeada.
- **Botones con ícono y palabra:** el espacio interior es igual a la izquierda y a la derecha, también con el texto al 130 %. Los botones de solo ícono y el ancho de los botones de ancho completo no cambian por esta regla.
- **Monto grande:** tiene el mismo espacio interior que los demás campos. El símbolo de la moneda nunca toca el borde, con foco o sin él.
- **Cantidad y Unit:** hay un espacio chico entre la cifra y la abreviatura de la Unit. Es el mismo para todas las Units y para cualquier largo de cifra.
- **Ayuda de un campo:** la ayuda debajo de un campo empieza donde empieza el campo. Nunca va centrada ni con sangría. Un epígrafe de una figura no es la ayuda de un campo y conserva su propio estilo.
- **Espacio mínimo:** entre un control y cualquier borde, divisor u otro control a su lado hay como mínimo 8 px.
  - Se mide sobre lo que se ve del control, no sobre su área táctil, que puede ser más grande.
  - Las partes de un mismo control no cuentan como controles separados: la cifra, la abreviatura de la Unit y los botones − y + de un Quantity field son un solo control.
  - Es un mínimo: nunca achica un espacio que ya es mayor.
- **Accesibilidad:** cada control conserva su rol y su nombre accesible.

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
