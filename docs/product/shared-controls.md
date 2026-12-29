## Jobs

- Cuando abro un formulario o un detalle en una Sheet, quiero encontrar "Close" siempre en el mismo lugar, para salir sin buscarlo.
- Cuando paso de una pestaña a otra, muchas veces con una sola mano y un cliente esperando, quiero que lo que se repite en todas quede siempre en el mismo lugar, para tocarlo sin volver a buscarlo.
- Cuando leo una Sheet o un formulario de Settings, quiero que el título y el contenido empiecen en la misma línea, para recorrerlo de un vistazo.
- Cuando cargo un dato en cualquier formulario, quiero que cada control se vea y se lea igual en todas las pantallas, para completarlo rápido desde el teléfono sin dudar qué es cada cosa.
- Cuando uso el texto agrandado, quiero que los controles sigan completos y con aire, para leerlos y tocarlos sin equivocarme.
- Cuando cambio algo en un formulario desde el celular, quiero tener su botón principal siempre abajo, al alcance del pulgar, para guardar sin buscarlo ni bajar hasta el final.
- Cuando configuro o cambio el mensaje de mi Catalog o mis Integrations de Telegram desde el celular, con poco tiempo, quiero tener siempre al alcance el botón que termina la tarea y, si algo falla, ver por qué sin buscarlo, para terminar en la primera visita y saber si funcionó.
- Cuando miro una pantalla, quiero que un enlace se vea igual en todas partes y que una acción nunca parezca un enlace, para saber qué va a pasar antes de tocar.
- Cuando necesito achicar una lista con poco tiempo, quiero reconocer el campo de búsqueda de un vistazo en cualquier pantalla, para empezar a tipear sin buscar dónde.
- Cuando ya tipeé una búsqueda y necesito otra, muchas veces con un cliente esperando, quiero borrar el texto con un toque sin perder el teclado, para tipear la siguiente enseguida.
- Cuando estoy eligiendo de una lista larga mientras registro algo, y lo que tipeé no encuentra lo que quiero, quiero borrar la búsqueda con un toque y tipear de nuevo, para elegir la opción correcta sin perder mi lugar ni nada de lo que ya cargué. (Definida en selector.md.)
- Cuando estoy eligiendo el Customer al que pertenece una Sale y lo que tipeé está mal o no encuentra a nadie, quiero vaciar la búsqueda con un toque y seguir tipeando, para encontrar a la persona correcta sin borrar letra por letra ni perder lo que estaba haciendo.
- Cuando busco un Customer en la lista, o un Product mientras armo una venta en el teléfono, quiero tipear parte de lo que busco y borrarlo con un toque, para volver a buscar sin perder mi lugar ni el teclado.
- Cuando registro algo que quizá no pasó hoy, como una Expense que pagué antes o Stock que entró hace unos días, quiero ver de un vistazo en qué día va a quedar, para guardarlo sin archivarlo en el día o el año equivocado.

## Alcance

Esta definición dice cómo se ven los controles compartidos de los formularios y en qué lugar queda lo que se repite entre las pestañas. No cambia qué hace, valida ni guarda ninguno. Cada regla vale en todas las pantallas que usan el control, en claro y en oscuro, en el teléfono y en la computadora.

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
- **Botón principal no disponible:** cómo se ve el botón principal mientras no se puede usar lo define [unavailable-button.md](unavailable-button.md).

## Lo que se repite entre pestañas no se mueve

Un elemento que se repite entre pantallas ocupa el mismo lugar y mide lo mismo en todas, también mientras cargan. La regla vale para los Tab roots: Home, Analysis, Sales, Customers y Products, y en la computadora también Expenses. Las tarjetas, los detalles y las Sheets siguen las reglas de sus propios encabezados.

- **Cómo se compara:** en el mismo dispositivo y al mismo ancho, con la página arriba de todo, sin un teclado de texto abierto y con los mismos avisos generales de la app a la vista. Una diferencia de más de 0,5 px es un defecto.
- **Qué no se mueve en el teléfono:**
  - el avatar "Settings": su caja completa;
  - el título, o la fecha en Home y Analysis: su borde izquierdo y su centro vertical. El tamaño y el largo del texto pueden ser distintos;
  - la barra de abajo con su +.
- **Una sola fila de encabezado en el teléfono:** la comparten todos los Tab roots. Lleva el título o la fecha, las acciones de la pestaña si las tiene y, al final, el avatar.
  - Tiene un único alto mínimo de 44 px, un único espacio de arriba y un único borde derecho, tenga o no un botón redondo. El avatar queda donde lo dejan Customers y Products, que llevan ese botón.
  - Ninguna pestaña tiene reglas de CSS propias para su encabezado.
  - Qué muestra cada pestaña en la fila lo decide `docs/product/navigation.md` y la definición de cada capacidad.
  - La fila de Customers que se ve detrás de la Sheet de Customer nuevo, sin avatar, conserva el mismo alto.
- **Mientras carga, falla o está vacía:** la fila tiene el mismo alto, y el avatar y el título o la fecha están en el mismo lugar que con datos, también sin conexión.
- **En la computadora:** no se mueven la barra lateral ni el título de la página, que conserva su borde de arriba y su borde izquierdo.
  - La única excepción permanente es el borde de arriba del título de Home, porque el nombre del Business va arriba de él (navigation.md, criterio 37). Su borde izquierdo sí coincide.
  - Otra diferencia del título que no salga del mismo encabezado compartido se mide, se escribe en el pull request y se nombra como excepción en el test. Nunca se saltea en silencio.
- **Una pestaña nueva** cumple la regla desde el primer día, porque el control toma las pestañas del registro de pantallas.
- Si un dibujo muestra otra cosa, gana este texto.

### Métricas

1. **Nada compartido se mueve:** un test e2e recorre todos los Tab roots a 320, 390 y 1280 px, en claro, y falla cuando un elemento de esta sección cambia más de 0,5 px entre dos pestañas. La falla nombra el elemento, las dos pestañas y la diferencia. `DESIGN_STANDARDS.md`, "Visual bar", nombra ese test.
2. **Tampoco al cargar:** diferencias de más de 0,5 px en el alto de la fila o en el lugar del avatar entre los estados de carga, error, vacío y con datos de una misma pestaña del teléfono: 0.
3. **Ninguna lista a mano:** agregar un Tab root lo suma al control sin editar el test.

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
  - la Customer search, la Sheet "Choose a customer" de New sale (customer-search.md);
  - "Pick a customer", la Sheet que le asigna un Customer a una Sale without a customer ya registrada (customer-search.md, "Campo de búsqueda");
  - la lista de Customers, en el teléfono y en la computadora (customers.md);
  - la lista de Products de New sale, en el teléfono (sale-in-progress.md);
  - la lista de todo Selector con más de 8 opciones, en el teléfono y en la computadora (selector.md).
- Mide 44 px de alto y su texto, 16 px. Su ícono de búsqueda es decorativo, y el botón de borrar propio del navegador nunca se ve.
- Con texto, aunque sean solo espacios, muestra su propio botón de borrar (×); sin texto no hay ninguno. El área táctil del botón es de al menos 44 × 44 px y puede llegar hasta el borde del campo. Lo que se ve de él, incluido el relleno al presionarlo, queda a 8 px o más del borde.
- Mientras se mantiene presionado el botón, se ve un disco detrás de la ×, en claro y en oscuro, y la × queda siempre visible por completo.
- El texto tipeado nunca pasa por debajo del botón ni del ícono.
- Borrar vacía el texto y deja el foco en el campo. Nunca cierra la búsqueda, la lista ni la Sheet, no elige nada y no envía nada. Vale igual para un toque y para Enter sobre la ×: la pantalla que contiene el campo nunca recibe ese Enter. Las demás teclas, Escape incluida, sí le llegan.
- Un Enter repetido en el campo (la tecla mantenida) se descarta en toda pantalla: no llega a quien contiene el campo ni envía un formulario. Así, mantener Enter sobre la × solo borra. El primer Enter tipeado en el campo sí llega.
- Tiene el rol `searchbox` y un nombre accesible propio de cada pantalla, y su botón de borrar tiene su propio nombre.
- El campo nunca manda el texto tipeado a la consola, al almacenamiento ni a la URL.
- Ninguna pantalla agrega otra forma de borrar ni un manejador propio para la ×: tipear y borrar le llegan por el mismo `onChange`.
- Qué busca cada campo, cuándo se abre o se cierra, dónde va, qué se ve al borrar y qué hace Enter es de cada capacidad.
- El espacio alrededor del campo es de la pantalla, la Sheet o la lista que lo contiene.
- Un control con `role="combobox"`, que elige un valor mientras se tipea, no es un campo de búsqueda: el buscador de Products del New sale register en la computadora y el de Customers con sugerencias conservan sus propias definiciones.
- Si un dibujo muestra otra cosa, gana este texto.

![Products en el teléfono, con texto en el campo de búsqueda](../assets/screens/ProductosBusqueda.webp)

![Customers en el teléfono, con texto en el campo de búsqueda](../assets/screens/ClientesBusquedaResultado.webp)

### Métricas

- **Un toque para volver a buscar**: un test comprueba que borrar con el puntero vacía el texto y que el foco nunca sale del campo.
- **Borrar no hace nada más**: un test comprueba que Enter sobre la × borra y no llega al `onKeyDown` de quien contiene el campo. Otro comprueba que Enter mantenido sobre la × no llega a ningún manejador ni envía un formulario. Dentro de la lista de un Selector lo mide el criterio 19 de selector.md.
- **Borrar no cierra la Sheet**: en la Customer search (`CustomerSearchSheet.test.tsx`) y en "Pick a customer" (`VentaDetalle.test.tsx`), un test comprueba que borrar deja la Sheet abierta, el foco en el campo y a nadie elegido.
- **El botón presionado se ve y queda adentro**: un test del CSS comprueba que el botón presionado no pinta fondo propio, que el disco está a 9 px o más de los bordes del botón y que queda detrás de la ×. El spec e2e `web/e2e/pressed.spec.ts` lo mantiene presionado en el teléfono, en claro y en oscuro.
- **Listo para otras pantallas**: hay un test por cada prop opcional de `SearchField` y uno que lo usa sin placeholder.
- **Customers vuelve a su vista**: un test comprueba que borrar con la × devuelve la vista elegida antes de tipear, con el foco en el campo. Otro comprueba que, al volver a la lista con una búsqueda tipeada, el foco cae en el campo con su texto intacto.
- **New sale conserva el foco y la venta**: un test comprueba que borrar después de agregar un Product deja el foco en el campo y no cambia la venta. Otro comprueba que, sin conexión, el aviso aparece exactamente una vez, en el bloque de la búsqueda.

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

- **Qué formularios la cumplen.** Business (parte 1 de GH-1830), Prices y Currency and decimals (parte 2), y Catalog message e Integrations (parte 3).
- **El control compartido.** Es `PinnedActions` (`web/src/components/PinnedActions.tsx`), dentro del mismo `<form>`. En el teléfono fija la fila del botón, mide su alto y lo reserva al final del scroll, también cuando un aviso la hace más alta. Ese espacio forma parte de `--bottom-chrome-height`, el único valor de espacio de abajo (navigation.md, "Espacio de abajo"). En la computadora no agrega nada. Los formularios en una Sheet siguen con su propia fila (ADR-0062).
- **Con el teclado abierto.** La fila vuelve a su lugar en el formulario y no reserva espacio. Un toast pasa arriba de la pantalla, así que no puede tapar el botón.
- **El rechazo de un campo.** En el teléfono, `useRevealRefusal` trae a la vista el mensaje que está junto al campo, sin mover el foco, también cuando un rechazo reemplaza a otro. En la computadora no scrollea nada.
- **Business.** El rechazo del nombre va junto a su campo. El error genérico y el Offline notice de un guardado fallido van arriba de Save, cada uno una sola vez. Lo tipeado se conserva, y tipear o volver a guardar borra el aviso anterior. El idioma, cuando hay dos o más para elegir, sigue después del formulario, con sus propios mensajes.
- **Business en la computadora.** El error genérico va junto al nombre y el Offline notice debajo de Save, como antes. Cruzar los 900 px conserva el nombre tipeado y no deja espacio reservado.
- **Prices.** El error genérico y el Offline notice de un guardado fallido van arriba de "Save the prices". En la computadora el orden es el de antes: interruptores, líneas de ayuda, aviso y botón.
- **Currency and decimals.** El rechazo del símbolo sigue junto a su campo y en el teléfono se trae a la vista. Los rechazos de bajar y de subir los decimales, el error genérico y el Offline notice van arriba de Save. En la computadora el orden es el de antes: símbolo, decimales, Example, aviso y Save.
- **Integrations.** La fila lleva, en este orden, el error, el Offline notice, el aviso sobre el mensaje fijado anterior y "Test it". "Find my chat" usa el mismo error y el mismo Offline notice, así que sus motivos también se ven ahí. El campo del token sigue atado al error para la tecnología de asistencia, y Enter desde un campo corre la prueba una sola vez. En el teléfono, el toast "Test sent" flota arriba de la fila. "Go to the catalog" sigue después del formulario.
- **Límite conocido de Integrations.** Con el teclado abierto, Enter corre la prueba pero nada scrollea hasta el resultado: el motivo de una falla o el aviso sobre el mensaje fijado anterior pueden quedar fuera de la vista hasta scrollear o cerrar el teclado.
- **Catalog message.** La fila lleva, en este orden, el error genérico, el Offline notice y "Save the message". El rechazo del header o del footer queda junto a su campo y se trae a la vista, también cuando uno del footer sigue a uno del header.
- **El mismo formulario en el Onboarding.** Quien muestra `CatalogMessageForm` o `IntegrationsForm` elige con la prop obligatoria `actions`: Settings pasa `pinned` y los pasos 3 y 4 del Onboarding pasan `inline`. Con `inline` no hay fila fija ni se trae nada a la vista: el orden y el comportamiento son los de siempre, en todo ancho.
- **Catalog message e Integrations en la computadora.** El orden de campos, errores, avisos, botón y toast es el de siempre, y nada scrollea solo.

![Integrations en el celular](../assets/screens/ConfiguracionIntegraciones.webp)

![Catalog message en el celular](../assets/screens/ConfiguracionMensaje.webp)

## Métricas

### Business, Prices y Currency and decimals (partes 1 y 2 de GH-1830)

Botón principal de un formulario. Se miden en Settings → Business, Prices y Currency and decimals.

- **Siempre a la vista**: en el teléfono y con el teclado cerrado, Save está dentro del viewport al abrir y al final del scroll en el 100 % de los casos, en Business con el formulario corto (un idioma) y con el largo (dos idiomas en un viewport bajo), en Prices al abrir, y en Currency and decimals con un rechazo de subir los decimales en un viewport de 320×400 al final del scroll, según `web/e2e/settings.spec.ts`.
- **Nada tapado**: contenido que al final del scroll queda debajo del botón: 0; toasts "Saved" y "Prices saved" que se superponen con él: 0, según el mismo spec.
- **Con el teclado abierto**: el campo con foco se ve, el botón deja de estar fijo y un toque en Save guarda exactamente una vez, según el mismo spec.
- **El error, donde se lo busca**: el rechazo del nombre queda junto a su campo y se trae a la vista en el teléfono, también cuando el nombre se rechaza dos veces seguidas, y el error genérico y el Offline notice se ven arriba de Save, cada uno una sola vez, según `BusinessGroup.test.tsx`. En Prices el error genérico y el Offline notice se ven arriba del botón, según `PricingGroup.test.tsx`. En Currency and decimals el rechazo del símbolo se trae a la vista las dos veces cuando se rechaza dos veces seguidas, y los demás avisos se ven arriba de Save, según `CurrencyAndDecimals.test.tsx`.
- **La computadora no cambia**: cambios en el orden de campo, errores, Save y Offline notice a 900 px o más: 0, según `BusinessGroup.test.tsx`. Lo mismo en el orden de Prices y de Currency and decimals, según `PricingGroup.test.tsx` y `CurrencyAndDecimals.test.tsx`.
- **Ningún espacio de más**: espacio reservado para el botón con el teclado abierto, al salir de la pantalla o al cruzar a 900 px: 0.
- **Mobile check**: la lista de infractores de `touch-action` pierde solo las entradas de Save de ConfiguracionNegocio y de "Save the prices" de ConfiguracionPrecios, y ninguna lista crece.

### Catalog message e Integrations (parte 3 de GH-1830)

- **Siempre a la vista**: en el teléfono y con el teclado cerrado, "Save the message" y "Test it" están en la fila fija, dentro del viewport desde que se abre la pantalla hasta el final del scroll, en el 100 % de los casos.
- **Nada tapado**: a 320 px, según `web/e2e/settings.spec.ts`, "Go to the catalog" y los rechazos del header y del footer terminan arriba de la fila. Después de una prueba exitosa, el aviso sobre el mensaje fijado anterior y "Test it" se ven enteros; toasts que se superponen con la fila: 0.
- **Con el teclado abierto**: en un campo de Catalog message, la fila deja de estar fija, el campo se ve y un toque en el botón guarda exactamente una vez, según el mismo spec.
- **El resultado, donde se lo busca**: en el teléfono, los errores y avisos del formulario están en la fila, y los rechazos del header y del footer se traen a la vista, también uno después del otro, según los tests de los dos formularios.
- **Una sola prueba por Enter**: Enter desde un campo de Integrations corre "Test it" exactamente una vez.
- **La computadora no cambia**: cambios en el orden de campos, errores, avisos y botón a 900 px o más: 0, con una comprobación por formulario.
- **El Onboarding no cambia**: filas fijas en los pasos 3 y 4 en el teléfono: 0, con el orden de campos, avisos y botón de siempre, según `Steps.test.tsx`.
- **Mobile check**: la lista de infractores de `touch-action` pierde solo "Save the message" de ConfiguracionMensaje y "Test it" de ConfiguracionIntegraciones, y ninguna lista crece.

## Fechas

El campo de fecha compartido es `DateRow` (`web/src/components/DateRow.tsx`): una fila con la etiqueta y el día elegido. La fecha importa porque Profit y Cash cuentan cada registro en su propia fecha.

### Dónde se usa

- Lo usan el formulario de la Expense, la Collect Sheet de New sale (dentro de su fila "Date, shipping and note", en el teléfono y en la computadora) y el resumen de una Stock entry al editarla. Este último todavía no está montado en ninguna pantalla.
- Price y Record payment conservan su propio campo y comparten solo el texto de la fecha, con la misma regla del año. Ellos, Stock entry y Take from stock pasan al campo compartido en partes posteriores.
- El New sale register, en la computadora, no lo usa: su fila "Date, shipping and note" conserva el campo de fecha del navegador, así que ahí la fecha se ve distinta que en Collect. La pestaña Sales tampoco lo usa.

### Qué se lee

- Hoy se lee "Today dd/mm"; otro día del año en curso, `dd/mm`; un día de otro año, `dd/mm/aaaa`.
- "Hoy" y "el año en curso" salen del día del Business que recibe el formulario, nunca del reloj del dispositivo.
- Sin valor se ve solo la etiqueta.
- El calendario del dispositivo se puede abrir, pero la fecha escrita por el navegador nunca se ve en el campo, sea cual sea el idioma del dispositivo. La regla no abarca el aviso de validación propio del navegador.
- El texto sale de una sola función de `format/dates`; ningún componente lo arma.

### Qué días acepta

- Cada formulario fija sus límites. La Expense, la Collect Sheet y el resumen de la Stock entry aceptan hasta hoy, sin mínimo.
- Un día fuera de los límites, uno que no existe o un valor vacío donde no se permite nunca llega al formulario ni se manda. El texto visible es siempre el último día aceptado.
- **Expense**: un día posterior a hoy se ignora, sin ningún mensaje propio. Con ese día o con el campo vacío, Enter no manda nada; al salir del campo vuelve el último día aceptado, y un clic en Save manda ese día.
- **Collect Sheet**: un día posterior a hoy o el campo vacío se ignoran, sin ningún mensaje propio, y al salir del campo vuelve el último día aceptado. Cada día aceptado cambia la fecha de la Sale in progress y vuelve a leer sus precios (sale-in-progress.md).
- **Resumen de la Stock entry**: un día posterior a hoy se rechaza con su motivo debajo de la fila. Mientras ese día sigue en el campo, ni un clic en Save ni Enter mandan nada. Si quien vende vacía el campo y sale, vuelve el último día aceptado y el motivo se va.

### Escribir la fecha en una computadora

- Un año a medio escribir no borra lo tipeado ni muestra un error antes de tiempo.
- Un rechazo se muestra mientras se escribe solo cuando el año ya es 1000 o mayor; con un año menor se decide al salir del campo. Esto demora el rechazo y no cambia qué días se aceptan.
- Donde no hay mínimo, un año a medio escribir anterior a hoy cuenta como un día aceptado hasta que se termina de escribir. La fila muestra ese año, así que se ve antes de guardar.
- Si el año terminado se rechaza, el último día aceptado puede quedar con ese año a medio escribir (por ejemplo `15/10/0202`), y en la Expense un clic en Save lo guarda. Es un riesgo aceptado, porque los días que acepta cada formulario no cambian.
- **Límite conocido:** mientras se escribe, la fila muestra el último día aceptado, y en la Collect Sheet nada marca si se está editando el día, el mes o el año. Elegir en el calendario no tiene ese límite.

### Cómo se ve

- La fila mide al menos 44 px de alto, el texto del campo es de 16 px y quedan al menos 8 px entre el texto y los bordes de la fila. La frase de error va 6 px debajo de la fila, la misma separación que en los demás campos.
- La fecha no se parte ni se achica; la etiqueta puede pasar a otro renglón.
- El foco se ve con un contorno que sigue el borde redondeado. El error se ve con un anillo y su frase con ícono debajo de la fila. Deshabilitado, el campo se ve apagado y no responde al toque.
- Para la tecnología de asistencia, el nombre del campo es su etiqueta ("Date"), y su descripción incluye el día visible y, cuando hay, el motivo del error.
- Un defecto del campo se corrige en el campo o en su estilo compartido, nunca con un ajuste propio de una pantalla.
- **Excepción actual:** Chromium pinta la parte de la fecha que se está escribiendo (día, mes o año). Collect la oculta con una regla de CSS que vale solo para esa Sheet, para no cambiar otras pantallas en GH-2214. Los demás formularios que usan el campo no tienen esa regla.

### Métricas

1. En cada formulario que usa el campo, el día elegido se lee siempre en una de las tres formas, y el texto de fecha del navegador no aparece nunca, tampoco en un teléfono en en-US. En la Expense se controla en el navegador con el proyecto `dates-en-us`.
2. Ningún pedido lleva un día que el formulario no acepta, y los días aceptados de cada formulario son los mismos que antes de pasar al campo compartido.
3. Una fecha se puede terminar de escribir en una computadora sin que se borre lo tipeado ni aparezca un error a mitad de camino.
4. En la Collect Sheet, `web/e2e/collectStates.spec.ts` comprueba a 320 px, en claro y en oscuro, que la línea de foco de la fila la dibuja la app y que la fila se ve igual con cualquiera de sus partes enfocada.

El resumen de la Stock entry se controla solo con pruebas de componente mientras no esté montado en una pantalla.
