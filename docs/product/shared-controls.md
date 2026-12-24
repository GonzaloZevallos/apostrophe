# Controles compartidos

## Jobs

- Cuando abro un formulario o un detalle en una Sheet, quiero encontrar "Close" siempre en el mismo lugar, para salir sin buscarlo.
- Cuando leo una Sheet o un formulario de Settings, quiero que el título y el contenido empiecen en la misma línea, para recorrerlo de un vistazo.
- Cuando miro una pantalla, quiero que un enlace se vea igual en todas partes y que una acción nunca parezca un enlace, para saber qué va a pasar antes de tocar.
- Cuando necesito achicar una lista con poco tiempo, quiero reconocer el campo de búsqueda de un vistazo en cualquier pantalla, para empezar a tipear sin buscar dónde.
- Cuando ya tipeé una búsqueda y necesito otra, muchas veces con un cliente esperando, quiero borrar el texto con un toque sin perder el teclado, para tipear la siguiente enseguida.
- Cuando busco un Customer en la lista, o un Product mientras armo una venta en el teléfono, quiero tipear parte de lo que busco y borrarlo con un toque, para volver a buscar sin perder mi lugar ni el teclado.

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

- Hay un solo campo de búsqueda, el componente `SearchField`, y ninguna pantalla cambia su aspecto con reglas propias. Hoy lo usan:
  - la Products search, en la pestaña Products del celular (products-search.md);
  - la Settings search, en la pantalla de inicio de Settings del celular (settings.md);
  - la lista de Customers, en el teléfono y en la computadora (customers.md);
  - la lista de Products de New sale, en el teléfono (sale-in-progress.md).
- Mide 44 px de alto y su texto, 16 px. Su ícono de búsqueda es decorativo, y el botón de borrar propio del navegador nunca se ve.
- Con texto, aunque sean solo espacios, muestra su propio botón de borrar (×); sin texto no hay ninguno. El área táctil del botón es de al menos 44 × 44 px y puede llegar hasta el borde del campo. Lo que se ve de él, incluido el relleno al presionarlo, queda a 8 px o más del borde.
- Mientras se mantiene presionado el botón, se ve un disco detrás de la ×, en claro y en oscuro, y la × queda siempre visible por completo.
- El texto tipeado nunca pasa por debajo del botón ni del ícono.
- Borrar vacía el texto y deja el foco en el campo. Nunca cierra la búsqueda, la lista ni la Sheet, no elige nada y no envía nada. Vale igual para un toque y para Enter sobre la ×: la pantalla que contiene el campo nunca recibe ese Enter. Las demás teclas, Escape incluida, sí le llegan.
- Un Enter repetido en el campo (la tecla mantenida) se descarta en toda pantalla: no llega a quien contiene el campo ni envía un formulario. Así, mantener Enter sobre la × solo borra. El primer Enter tipeado en el campo sí llega.
- Tiene el rol `searchbox` y un nombre accesible propio de cada pantalla, y su botón de borrar tiene su propio nombre.
- El campo nunca manda el texto tipeado a la consola, al almacenamiento ni a la URL.
- Ninguna pantalla agrega otra forma de borrar ni un manejador propio para la ×: tipear y borrar le llegan por el mismo `onChange`.
- Qué busca cada campo, cuándo se abre o se cierra, qué se ve al borrar y qué hace Enter es de cada capacidad.
- Un control con `role="combobox"`, que elige un valor mientras se tipea, no es un campo de búsqueda: el buscador de Products del New sale register en la computadora y el de Customers con sugerencias conservan sus propias definiciones.
- Si un dibujo muestra otra cosa, gana este texto.

![Products en el teléfono, con texto en el campo de búsqueda](../assets/screens/ProductosBusqueda.webp)

![Customers en el teléfono, con texto en el campo de búsqueda](../assets/screens/ClientesBusquedaResultado.webp)

### Métricas

- **Un toque para volver a buscar**: un test comprueba que borrar con el puntero vacía el texto y que el foco nunca sale del campo.
- **Borrar no hace nada más**: un test comprueba que Enter sobre la × borra y no llega al `onKeyDown` de quien contiene el campo. Otro comprueba que Enter mantenido sobre la × no llega a ningún manejador ni envía un formulario.
- **El botón presionado se ve y queda adentro**: un test del CSS comprueba que el botón presionado no pinta fondo propio, que el disco está a 9 px o más de los bordes del botón y que queda detrás de la ×. El spec e2e `web/e2e/pressed.spec.ts` lo mantiene presionado en el teléfono, en claro y en oscuro.
- **Listo para otras pantallas**: hay un test por cada prop opcional de `SearchField` y uno que lo usa sin placeholder.
- **Customers vuelve a su vista**: un test comprueba que borrar con la × devuelve la vista elegida antes de tipear, con el foco en el campo. Otro comprueba que, al volver a la lista con una búsqueda tipeada, el foco cae en el campo con su texto intacto.
- **New sale conserva el foco y la venta**: un test comprueba que borrar después de agregar un Product deja el foco en el campo y no cambia la venta. Otro comprueba que, sin conexión, el aviso aparece exactamente una vez, en el bloque de la búsqueda.
