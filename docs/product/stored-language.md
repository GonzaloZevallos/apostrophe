# Stored language

## Jobs

- Cuando mi negocio trabaja en un idioma que no es el inglés, quiero configurar ese idioma una sola vez para todo el negocio, para que cada pantalla lo siga. Así llevo el negocio sin traducir mentalmente.
- Cuando abro mi negocio en un idioma que no es el inglés, quiero que arranque con su **Catalog header and footer** y sus **Expense categories** ya en ese idioma, para no tener que traducirlos ni volver a tipearlos. Mientras mi negocio está en inglés, no cambia absolutamente nada de lo que vemos yo o mis clientes.
- Cuando el idioma en que mi negocio usa la app no es el que leen mis clientes, o lo cambio, quiero que el **Catalog** siga en el idioma elegido para ellos, para que lo que mando y lo que queda fijado nunca cambie por una configuración que es solo sobre cómo trabajamos en la app. (Se define en [Catalog language](catalog-language.md): acá lo sirve que el Stored language no decida el texto del Catalog.)

## Qué es

Todo **Business** tiene exactamente un **Stored language**, una etiqueta de **Language**. Las palabras en otros idiomas llegan con #317. Hasta entonces el inglés es el único **Selectable language**, el control de idioma no se muestra y no cambia nada visible para nadie.

El Stored language cubre solo las pantallas de la app y los valores por defecto con que se abre un Business. No decide el idioma del Catalog que leen los clientes, que es una elección aparte ([Catalog language](catalog-language.md)). Nunca toca los datos propios de quien vende: los nombres de los Products, el Aroma, las notas, las Expense categories y el Catalog header and footer quedan exactamente como se guardaron. Los formatos de números y fechas siguen siendo argentinos, y los formatos de dinero y gramos del Catalog (`$11.000`, `2,5 g`) son los mismos en todos los idiomas.

## Stored language y Shown language

- Un Business que existía antes de esta capacidad tiene inglés, guardado de forma explícita.
- Solo la elección de un **User** cambia el Stored language. Nada más lo hace, ni siquiera un cambio en la lista de Selectable languages.
- **Shown language:** una pantalla se muestra en el **Forced language** del **Operator** cuando hay uno puesto, y en el Stored language si no. El front dibuja según el Shown language.
- El control de idioma lee y muestra el Stored language, nunca el forzado.
- Un Business cuyo Stored language salió de la lista de Selectable languages lo conserva, y sus pantallas siguen la regla de arriba. El Operator mantiene la lista coherente con los textos que existen, así que ninguna regla reemplaza ni cambia nunca un Stored language.
- **Los textos faltantes se muestran en inglés.** Cualquier texto que falte en el Shown language, hasta el archivo de textos completo de ese idioma, muestra su texto en inglés (el respaldo de gettext, language.md). Esto nunca cambia el Stored language ni hace fallar una salida.

## Cambiar el Stored language

- Cualquier User del Business puede cambiarlo; no hay roles.
- El control está en **Settings** → Business, y solo cuando hay más de un Selectable language.
- Cada idioma se nombra en su propio idioma ("English", "Deutsch"), igual sea cual sea el Shown language.
- El control marca el Stored language como actual, incluso cuando está fuera de la lista de Selectable languages, y ofrece para cambiar solo Selectable languages.
- Los idiomas del control son un Fixed set declarado en `fixedSets.ts` a partir de la lista de idiomas de la propia app, acotado por lo que el servidor dice que es seleccionable (selector.md, "La guarda"). Su motivo dice que agregar un idioma es un cambio de código en el Copy module.
  - Un Stored language que ya no es seleccionable pero que la app sabe nombrar aparece en su lugar dentro del orden de la lista, marcado como actual y sin poder tocarse. No hace falta que vaya primero.
  - Un Stored language que la app no sabe nombrar nunca desaparece: se muestra su etiqueta tal cual, marcada como actual, como texto plano fuera del grupo de chips (sin rol, sin `aria-pressed` y sin clase de chip), con su redacción tomada del Copy module. Nunca se puede tocar ni se ofrece como opción. El control nunca queda sin un actual mientras el Business tiene un Stored language.
- Una elección se guarda al instante, sin paso de guardar. El siguiente dibujado sigue al idioma nuevo.
- Después de cambiar desde un idioma que ya no es seleccionable, el User no puede volver a él hasta que vuelva a ser seleccionable.

## Rechazo

- Un valor que no es seleccionable se rechaza con `business.language_not_selectable`.
- El **Test locale** `en-XA` nunca es seleccionable, y ninguna solicitud puede seleccionarlo. Solo lo muestra el Forced language del Operator, y eso reemplaza lo que se muestra, nunca lo que está guardado.
- El rechazo solo puede venir de una pantalla desactualizada.
- El User ve una oración simple del **Copy module**, elegida por el código y nunca tomada del detalle de la respuesta: "That language isn't available for your business." Nunca nombra el Test locale ni da un motivo.
- El Stored language queda como estaba. El control vuelve a marcarlo como actual y ofrece solo los idiomas seleccionables en ese momento.

## Catalog y Pinned catalog

- **El texto del Catalog no sigue al Stored language ni al Shown language.** Su idioma lo decide solo el Catalog language del Business, y [Catalog language](catalog-language.md) es el único documento que define la regla, incluido qué hace ahí el Forced language.
- **Un cambio de idioma no cambia el Catalog.** La pantalla del Catalog, Test it, Publish y el Upkeep dan el mismo texto antes y después.
- **Un idioma sin textos no afecta al Catalog.** Que al Stored language le falten textos no cambia el texto del Catalog, no hace fallar ninguna de sus salidas y no agrega ningún motivo de Out of date.
- **Un cambio de idioma igual dispara el Upkeep**, para reintentar una edición del Pinned catalog que había fallado. El Upkeep edita en el lugar solo cuando el texto del Catalog difiere del **Last published text** del bot y del chat del canal actuales, y nunca envía ni fija.
  - Con el Pinned catalog al día no se envía ninguna edición.
  - Una edición que había fallado se reintenta exactamente una vez por cambio, sin ningún mensaje nuevo.
  - Si el idioma elegido es el que ya está guardado, no se dispara nada. Si el Business no tiene Pinned catalog, no se envía nada.
- Si el reintento también falla, se muestra **Out of date** con el motivo que corresponda de la lista fija existente (ningún motivo nuevo), y el cambio de idioma sigue en pie.
- Un cambio de idioma no es un cambio de los **Bot settings**, así que no exige un nuevo **Test send**.
- **Forced language:** activarlo o desactivarlo no agrega ningún disparador propio. Donde cambia el texto del Catalog, el próximo Upkeep lo toma, a más tardar la corrida del comienzo del día.

## Business nuevo

- Un Business abierto con una **Invitation** de Business nuevo arranca en el idioma del teléfono que la acepta (`Accept-Language`), entre los Selectable languages, o en inglés cuando ninguno coincide.
- Esta es la única vez que se lee el idioma del teléfono. Después solo cuenta el Stored language.
- Un Business al que alguien se suma con una Invitation conserva su propio idioma.
- **Valores por defecto en el Stored language:** el Business nuevo se abre con el Catalog header and footer por defecto y las cuatro Expense categories por defecto en su Stored language, tomados a través del puerto `BusinessDefaults` (catalog.md, expenses.md).
  - Se guardan como datos propios del Business. Un cambio de idioma posterior nunca los reescribe, y quien vende los edita en Settings como antes.
  - Siguen al Stored language, nunca al Shown language, así que nunca se escriben en `en-XA`, ni siquiera mientras el Forced language está activado.
  - Cualquier valor por defecto que falte en ese idioma se escribe en inglés. La apertura nunca falla por falta de textos.
  - En inglés son idénticos byte a byte a la base.
  - Los Businesses que existían antes de que los valores por defecto siguieran al idioma conservan lo que guardaron, sin carga retroactiva.

## Aislamiento y export

- El Business siempre sale de la **Session**. Ninguna solicitud nombra un Business, y ninguna respuesta revela el idioma de otro Business ni que existe.
- La ruta que cambia el idioma está protegida por la Session y forma parte de los controles de aislamiento entre Businesses.
- El Stored language forma parte del **Business export**.

## Métricas

La instalación corre localmente sin telemetría. Cada métrica es una cifra que afirman los tests.

- **Inglés conservado:** Businesses existentes con `en` guardado de forma explícita después de la migración: 100%. Filas sin Stored language: 0.
- **Cambio en una acción:** acciones del User desde elegir un idioma en Settings → Business hasta que el cambio queda guardado: 1, sin paso de guardar.
- **Catalog en silencio:** envíos o fijaciones nuevos causados por un cambio de idioma: 0. Ediciones por cambio de idioma con el Pinned catalog al día: 0. Reintentos por cambio de idioma después de una edición fallida: exactamente 1. Cambios de idioma deshechos por una edición fallida: 0.
- **Teléfono leído una vez:** Businesses nuevos cuyo Stored language coincide con la mejor coincidencia seleccionable del teléfono que acepta, o inglés sin coincidencia: 100%. Lecturas del idioma del teléfono fuera de la aceptación de una Invitation de Business nuevo: 0.
- **Test locale inalcanzable:** solicitudes aceptadas que guardan `en-XA`: 0.
- **El Catalog no sigue al idioma de la app:** con un `de` de prueba (`selectable_languages=("en","de")`), un Business guardado como `de` y con Catalog language `english` recibe el texto en inglés, idéntico byte a byte a la referencia, desde `GET /catalog`, Test it, Publish y el Upkeep. Un cambio de `en` a `de` deja el texto sin cambios. 100% pasando.
- **Los textos faltantes caen al inglés:** un Business nuevo abierto en un idioma sin archivo de textos recibe los valores por defecto en inglés. Salidas fallidas, cambios de estado a Out of date o Stored languages cambiados por los textos faltantes: 0.
- **Los valores por defecto siguen al Stored language:** un Business abierto en `de` guarda el Catalog header and footer y las cuatro categorías de `de`; después de un cambio de idioma quedan sin cambios; Businesses abiertos bajo el `en-XA` forzado con valores por defecto en `en-XA`: 0; filas cambiadas en Businesses existentes: 0.
- **Ningún inglés sobrante:** bajo el `en-XA` forzado y con Catalog language `english`, el texto del Catalog, el texto vacío del Pinned catalog y los valores por defecto armados desde su fuente dejan 0 letras después de quitar los segmentos `⟦…⟧`, los datos guardados y los tokens de dinero y gramos; un literal plantado hace fallar el control.
- **El actual nunca desaparece:** con `de` de prueba guardado y quitado de los seleccionables, el control lo marca como actual, sin poder tocarlo, y ofrece solo los seleccionables; con una etiqueta que la app no sabe nombrar, el control muestra esa etiqueta como actual en texto plano, sin rol ni `aria-pressed`, y nunca la ofrece. Controles sin actual mientras hay un Stored language: 0.
