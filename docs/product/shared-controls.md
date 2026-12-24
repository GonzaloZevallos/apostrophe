# Controles compartidos

## Jobs

- Cuando abro un formulario o un detalle en una Sheet, quiero encontrar "Close" siempre en el mismo lugar, para salir sin buscarlo.
- Cuando leo una Sheet o un formulario de Settings, quiero que el título y el contenido empiecen en la misma línea, para recorrerlo de un vistazo.
- Cuando cargo un dato en cualquier formulario, quiero que cada control se vea y se lea igual en todas las pantallas, para completarlo rápido desde el teléfono sin dudar qué es cada cosa.
- Cuando uso el texto agrandado, quiero que los controles sigan completos y con aire, para leerlos y tocarlos sin equivocarme.
- Cuando miro una pantalla, quiero que un enlace se vea igual en todas partes y que una acción nunca parezca un enlace, para saber qué va a pasar antes de tocar.
- Cuando necesito achicar una lista con poco tiempo, quiero reconocer el campo de búsqueda de un vistazo en cualquier pantalla, para empezar a tipear sin buscar dónde.
- Cuando ya tipeé una búsqueda y necesito otra, muchas veces con un cliente esperando, quiero borrar el texto con un toque sin perder el teclado, para tipear la siguiente enseguida.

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

## Campo de búsqueda

- Hay un solo campo de búsqueda, el componente `SearchField`, y ninguna pantalla cambia su aspecto con reglas propias. Hoy lo usa solo la Products search, en la pestaña Products del celular (products-search.md).
- Mide 44 px de alto y su texto, 16 px. Su ícono de búsqueda es decorativo, y el botón de borrar propio del navegador nunca se ve.
- Con texto muestra su propio botón de borrar (×); sin texto no hay ninguno. El área táctil del botón es de al menos 44 × 44 px y puede llegar hasta el borde del campo. Lo que se ve de él, incluido el relleno al presionarlo, queda a 8 px o más del borde.
- Mientras se mantiene presionado el botón, se ve un disco detrás de la ×, en claro y en oscuro, y la × queda siempre visible por completo.
- El texto tipeado nunca pasa por debajo del botón ni del ícono.
- Borrar vacía el texto y deja el foco en el campo. Nunca cierra la búsqueda, la lista ni la Sheet, no elige nada y no envía nada. Vale igual para un toque y para Enter sobre la ×: la pantalla que contiene el campo nunca recibe ese Enter. Las demás teclas, Escape incluida, sí le llegan.
- Un Enter repetido en el campo (la tecla mantenida) se descarta en toda pantalla: no llega a quien contiene el campo ni envía un formulario. Así, mantener Enter sobre la × solo borra. El primer Enter tipeado en el campo sí llega.
- Tiene el rol `searchbox` y un nombre accesible propio de cada pantalla, y su botón de borrar tiene su propio nombre.
- El campo nunca manda el texto tipeado a la consola, al almacenamiento ni a la URL.
- Qué busca cada campo, cuándo se abre o se cierra y qué hace Enter es de cada capacidad.
- Un control con `role="combobox"`, que elige un valor mientras se tipea, no es un campo de búsqueda: el buscador de Products del New sale register en la computadora y el de Customers con sugerencias conservan sus propias definiciones.
- Si un dibujo muestra otra cosa, gana este texto.

![Products en el teléfono, con texto en el campo de búsqueda](../assets/screens/ProductosBusqueda.webp)

### Métricas

- **Un toque para volver a buscar**: un test comprueba que borrar con el puntero vacía el texto y que el foco nunca sale del campo.
- **Borrar no hace nada más**: un test comprueba que Enter sobre la × borra y no llega al `onKeyDown` de quien contiene el campo. Otro comprueba que Enter mantenido sobre la × no llega a ningún manejador ni envía un formulario.
- **El botón presionado se ve y queda adentro**: un test del CSS comprueba que el botón presionado no pinta fondo propio, que el disco está a 9 px o más de los bordes del botón y que queda detrás de la ×. El spec e2e `web/e2e/pressed.spec.ts` lo mantiene presionado en el teléfono, en claro y en oscuro.
- **Listo para otras pantallas**: hay un test por cada prop opcional de `SearchField` y uno que lo usa sin placeholder.
