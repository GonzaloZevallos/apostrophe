# Controles compartidos

## Jobs

- Cuando abro un formulario o un detalle en una Sheet, quiero encontrar "Close" siempre en el mismo lugar, para salir sin buscarlo.
- Cuando leo una Sheet o un formulario de Settings, quiero que el título y el contenido empiecen en la misma línea, para recorrerlo de un vistazo.
- Cuando cambio algo en un formulario desde el celular, quiero tener su botón principal siempre abajo, al alcance del pulgar, para guardar sin buscarlo ni bajar hasta el final.
- Cuando configuro o cambio el mensaje de mi Catalog o mis Integrations de Telegram desde el celular, con poco tiempo, quiero tener siempre al alcance el botón que termina la tarea y, si algo falla, ver por qué sin buscarlo, para terminar en la primera visita y saber si funcionó.
- Cuando miro una pantalla, quiero que un enlace se vea igual en todas partes y que una acción nunca parezca un enlace, para saber qué va a pasar antes de tocar.
- Cuando necesito achicar una lista con poco tiempo, quiero reconocer el campo de búsqueda de un vistazo en cualquier pantalla, para empezar a tipear sin buscar dónde.
- Cuando ya tipeé una búsqueda y necesito otra, muchas veces con un cliente esperando, quiero borrar el texto con un toque sin perder el teclado, para tipear la siguiente enseguida.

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

- Hay un solo campo de búsqueda, el componente `SearchField`, y ninguna pantalla cambia su aspecto con reglas propias. Hoy lo usan la Products search, en la pestaña Products del celular (products-search.md), y la Settings search, en la pantalla de inicio de Settings del celular (settings.md).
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

## Botón principal de un formulario

- En el teléfono (menos de 900 px), el botón principal de un formulario está fijo abajo de la pantalla, sea el formulario corto o largo. Vale para los formularios en una Sheet y para los de Settings que se guardan con un botón principal: hoy Business, Prices, Currency and decimals, Catalog message e Integrations ("Test it").
- El botón nunca tapa contenido: al final del scroll se ven enteros el último campo y todo lo que la pantalla muestra después del formulario, como "Go to the catalog" en Integrations o el idioma en Business.
- Un toast nunca tapa el botón: se ubica arriba de él.
- El botón respeta el área segura de abajo y conserva al menos 8 px entre lo que se ve de él y cualquier borde u otro control.
- Con el teclado abierto, el campo con foco queda a la vista y el botón se puede alcanzar, aunque haya que scrollear (ADR-0028).
- Los errores del formulario y el Offline notice se muestran junto al botón, arriba de él. Un error que pertenece a un campo y se muestra al lado de ese campo sigue ahí.
- Una pantalla que guarda con cada toque y no tiene botón principal no recibe uno, como Appearance. Tampoco lo recibe un control que guarda solo dentro de un formulario, como el idioma en Business.
- Las únicas excepciones son las que nombra [navigation.md](navigation.md), "Disposición en el celular (GH-319)", "Excepción conocida": Change password, el editor de Expense categories y la ventana superpuesta vieja de Customer nuevo de New sale.
- Los pasos del Onboarding todavía no están alcanzados por esta regla y tienen su propio issue. Un formulario de Settings que también es un paso del Onboarding, como Catalog message e Integrations, conserva ahí el botón donde está hoy.
- En la computadora nada cambia: el botón queda en su lugar dentro del formulario.
- La regla se cumple en un control compartido, nunca con un ajuste propio de una pantalla.
- Si un dibujo muestra otra cosa, gana este texto.

## Cómo se cumple hoy en Settings

![Business en el celular](../assets/screens/ConfiguracionNegocio.webp)

- **Qué formularios la cumplen.** Business, desde la parte 1 de GH-1830, y Catalog message e Integrations, desde la parte 3. Prices y Currency and decimals son de la parte 2 (#1853).
- **El control compartido.** Es `PinnedActions` (`web/src/components/PinnedActions.tsx`), dentro del mismo `<form>`. En el teléfono fija la fila del botón, mide su alto y lo reserva al final del scroll, también cuando un aviso la hace más alta. Ese espacio forma parte de `--bottom-chrome-height`, el único valor de espacio de abajo (navigation.md, "Espacio de abajo"). En la computadora no agrega nada. Los formularios en una Sheet siguen con su propia fila (ADR-0062).
- **Con el teclado abierto.** La fila vuelve a su lugar en el formulario y no reserva espacio. Un toast pasa arriba de la pantalla, así que no puede tapar el botón.
- **El rechazo de un campo.** En el teléfono, `useRevealRefusal` trae a la vista el mensaje que está junto al campo, sin mover el foco, también cuando un rechazo reemplaza a otro. En la computadora no scrollea nada.
- **Business.** El rechazo del nombre va junto a su campo. El error genérico y el Offline notice de un guardado fallido van arriba de Save, cada uno una sola vez. Lo tipeado se conserva, y tipear o volver a guardar borra el aviso anterior. El idioma, cuando hay dos o más para elegir, sigue después del formulario, con sus propios mensajes.
- **Business en la computadora.** El error genérico va junto al nombre y el Offline notice debajo de Save, como antes. Cruzar los 900 px conserva el nombre tipeado y no deja espacio reservado.
- **Integrations.** La fila lleva, en este orden, el error, el Offline notice, el aviso sobre el mensaje fijado anterior y "Test it". "Find my chat" usa el mismo error y el mismo Offline notice, así que sus motivos también se ven ahí. El campo del token sigue atado al error para la tecnología de asistencia, y Enter desde un campo corre la prueba una sola vez. En el teléfono, el toast "Test sent" flota arriba de la fila. "Go to the catalog" sigue después del formulario.
- **Límite conocido de Integrations.** Con el teclado abierto, Enter corre la prueba pero nada scrollea hasta el resultado: el motivo de una falla o el aviso sobre el mensaje fijado anterior pueden quedar fuera de la vista hasta scrollear o cerrar el teclado.
- **Catalog message.** La fila lleva, en este orden, el error genérico, el Offline notice y "Save the message". El rechazo del header o del footer queda junto a su campo y se trae a la vista, también cuando uno del footer sigue a uno del header.
- **El mismo formulario en el Onboarding.** Quien muestra `CatalogMessageForm` o `IntegrationsForm` elige con la prop obligatoria `actions`: Settings pasa `pinned` y los pasos 3 y 4 del Onboarding pasan `inline`. Con `inline` no hay fila fija ni se trae nada a la vista: el orden y el comportamiento son los de siempre, en todo ancho.
- **Catalog message e Integrations en la computadora.** El orden de campos, errores, avisos, botón y toast es el de siempre, y nada scrollea solo.

![Integrations en el celular](../assets/screens/ConfiguracionIntegraciones.webp)

![Catalog message en el celular](../assets/screens/ConfiguracionMensaje.webp)

## Métricas

### Business (parte 1 de GH-1830)

Botón principal de un formulario, en Settings → Business, la primera pantalla de Settings que lo cumple. Prices y Currency and decimals se miden con la parte 2 (#1853).

- **Siempre a la vista**: en el teléfono y con el teclado cerrado, Save está dentro del viewport al abrir y al final del scroll en el 100 % de los casos, con el formulario corto (un idioma) y con el largo (dos idiomas en un viewport bajo), según `web/e2e/settings.spec.ts`.
- **Nada tapado**: contenido que al final del scroll queda debajo del botón: 0; toasts "Saved" que se superponen con él: 0, según el mismo spec.
- **Con el teclado abierto**: el campo con foco se ve, el botón deja de estar fijo y un toque en Save guarda exactamente una vez, según el mismo spec.
- **El error, donde se lo busca**: el rechazo del nombre queda junto a su campo y se trae a la vista en el teléfono, también cuando el nombre se rechaza dos veces seguidas, y el error genérico y el Offline notice se ven arriba de Save, cada uno una sola vez, según `BusinessGroup.test.tsx`.
- **La computadora no cambia**: cambios en el orden de campo, errores, Save y Offline notice a 900 px o más: 0, según `BusinessGroup.test.tsx`.
- **Ningún espacio de más**: espacio reservado para el botón con el teclado abierto, al salir de la pantalla o al cruzar a 900 px: 0.
- **Mobile check**: la lista de infractores de `touch-action` pierde solo la entrada de Save de ConfiguracionNegocio, y ninguna lista crece.

### Catalog message e Integrations (parte 3 de GH-1830)

- **Siempre a la vista**: en el teléfono y con el teclado cerrado, "Save the message" y "Test it" están en la fila fija, dentro del viewport desde que se abre la pantalla hasta el final del scroll, en el 100 % de los casos.
- **Nada tapado**: a 320 px, según `web/e2e/settings.spec.ts`, "Go to the catalog" y los rechazos del header y del footer terminan arriba de la fila. Después de una prueba exitosa, el aviso sobre el mensaje fijado anterior y "Test it" se ven enteros; toasts que se superponen con la fila: 0.
- **Con el teclado abierto**: en un campo de Catalog message, la fila deja de estar fija, el campo se ve y un toque en el botón guarda exactamente una vez, según el mismo spec.
- **El resultado, donde se lo busca**: en el teléfono, los errores y avisos del formulario están en la fila, y los rechazos del header y del footer se traen a la vista, también uno después del otro, según los tests de los dos formularios.
- **Una sola prueba por Enter**: Enter desde un campo de Integrations corre "Test it" exactamente una vez.
- **La computadora no cambia**: cambios en el orden de campos, errores, avisos y botón a 900 px o más: 0, con una comprobación por formulario.
- **El Onboarding no cambia**: filas fijas en los pasos 3 y 4 en el teléfono: 0, con el orden de campos, avisos y botón de siempre, según `Steps.test.tsx`.
- **Mobile check**: la lista de infractores de `touch-action` pierde solo "Save the message" de ConfiguracionMensaje y "Test it" de ConfiguracionIntegraciones, y ninguna lista crece.
