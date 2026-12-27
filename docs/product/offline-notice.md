## Jobs

- Cuando estoy trabajando en el teléfono y la app no puede llegar al servidor, sea al abrirla o al guardar algo como una Sale, un Customer o una configuración, quiero que el aviso me diga claramente que estoy sin conexión y que la app necesita conexión, así sé que el problema es mi señal y no la app, y no pienso que algo que guardé se perdió sin enterarme.
- **Cuando** se corta la conexión mientras trabajo en la computadora, **quiero** que me avisen que estoy sin conexión sin perder de vista dónde estoy ni qué puedo hacer después, **para poder** conservar mi lugar, saber que lo que veo puede estar desactualizado y decidir si espero o vuelvo a intentar.
- **Cuando** toco Collect en una venta que acabo de armar en el teléfono, **quiero** que el guardado termine o falle a la vista, sin perder nada de lo que tipeé, **para** entregar el pedido sabiendo si la venta quedó registrada. (Parte 2 de GH-872, antes del flip de GH-496: la sirven la retención del volver mientras Collect guarda, el Offline notice en un guardado fallido por red y el refresco de las listas tras un guardado exitoso. Viene del trabajo de BRIEF "When I hand over an order…", juzgado por una venta registrada desde el teléfono en menos de un minuto; no es un trabajo nuevo).
- **Cuando** vuelvo a la app en medio de algo y no puede leer de nuevo mi sesión, **quiero** que la pantalla quede como la dejé, **para poder** seguir sin buscar dónde estaba ni tipear otra vez. (GH-2043; vale cuando falla solo esa lectura: si además fallan las lecturas propias de la pantalla, vale la regla de esa pantalla.)
- **Cuando** tengo abierta la ficha de un Customer en el celular, o acabo de eliminar uno de sus Payments, y la app no logra volver a leerla, **quiero** conservar todo lo que estaba viendo y que me digan que la lectura falló, **para poder** seguir atendiendo al Customer sin tomar cifras viejas por actuales. (GH-2043: acá lo sirven el título solo, "You're offline", en la línea del título de la cuenta, y que una nueva lectura fallida de la sesión no reemplace la ficha; la regla completa de la línea está en newest-first.md y customers.md.)

# Offline notice

## Qué es

El Offline notice es el único aviso que la app muestra cuando una solicitud falla porque se cayó la red, también si se cayó mientras la respuesta estaba llegando (ver "Cuando la conexión se corta a mitad de una respuesta"), con dos excepciones con nombre (abajo, "Excepciones"). Es un solo componente, `web/src/components/SinConexion.tsx`, y se usa en dos lugares:

- **Banner global**: donde ya estaba el banner, en el shell y en las Tab roots (Home, Sales, Customers, Expenses y las demás), cuando la app abierta pierde la red.
- **Aviso en línea**: dentro de un formulario o una pantalla, en el lugar de avisos que ya tenía, después de una solicitud que falló por falta de red: Settings → Business al guardar, el formulario del Customer, los Products de New sale, Settings → Business → Withdrawal reasons al eliminar un motivo y, desde la parte 2 de GH-872, el lugar de rechazo en línea de la Collect Sheet cuando el guardado de la Sale falla con `NetworkError` (ver "Collect Sheet"). #1420 suma la fila de Customer de la Sheet de New sale cuando falla la lectura de Customer types: `CustomerLine` lo dibuja debajo de la fila, en la Sheet y en el register de la computadora, mientras la lista de Products está cargada (ver sale-in-progress.md, "Lectura de Customer types").

En todos los lugares dice exactamente lo mismo, salvo en las excepciones con nombre. Tras un guardado fallido, el formulario queda abierto y conserva lo tipeado, así que se puede volver a guardar cuando vuelve la conexión; una solicitud posterior que sale bien saca el aviso, y uno que vuelve a fallar sin red muestra el mismo aviso, sin apilarse.

"Uno solo" se refiere al banner global: nunca hay dos banners en pantalla (ver "Dónde se muestra", criterio 4). Un aviso en línea es el segundo lugar del mismo aviso, no un segundo banner ni una excepción: puede verse junto al banner mientras falta la red, y se dibuja sin el envoltorio del banner (`div.aviso-sin-conexion`), así que el conteo del banner sigue siendo exactamente uno. Cómo se apilan en el teléfono el banner y los avisos en línea de New sale (la Collect Sheet incluida) queda sin verificar, no fallado (aclaración del PM en la parte 1 de GH-871); el Mobile check recorre el aviso en línea de Collect (`new-sale/method-selector-offline`).

En Withdrawal reasons, solo el fallo de red muestra el Offline notice; un rechazo o cualquier otro error sigue mostrando su propia fila de texto con `role=alert`.

![Offline notice en el teléfono](../assets/screens/EstadosSinConexion.webp)

## Cuando la conexión se corta a mitad de una respuesta (GH-1905)

Una conexión que se corta mientras la respuesta está llegando cuenta como falta de red (`NetworkError`), igual que una solicitud que nunca tuvo respuesta. Vale para una respuesta aceptada y para una rechazada.

- Cada pantalla muestra el mensaje sin conexión que ya tenía: normalmente el Offline notice, y en su lugar el propio de Undo, de la Customer search, de los botones de reintento sin red y de la línea del título de la cuenta de un Customer. No hay ningún texto nuevo.
- No deja un Error record, porque no es una falla de la app ([Error records](error-records.md)).
- Una respuesta que llega entera pero no se puede interpretar no es falta de red: la pantalla muestra lo mismo de siempre ante ese error.
- Un 401 que llega entero sigue yendo al inicio de sesión, con cualquier cuerpo. Si la conexión se corta mientras llega su cuerpo, se lee como falta de red y la solicitud siguiente va al inicio de sesión.
- **Límite:** un guardado que se corta a mitad de la respuesta puede haber llegado al servidor. La app no puede saberlo, el aviso no lo dice, y volver a guardar puede registrarlo dos veces.

## Collect Sheet (parte 2 de GH-872)

Desde la parte 1 de GH-1750, `sale-new` monta el Anfitrión de New sale con su Collect Sheet (`CollectSheet.tsx`), y ninguno figura en `web/scripts/docs/front-exclude.json`. El formulario viejo de New sale queda en el repo sin forma de llegar a él hasta que #1683 lo borre.

- **Qué falla muestra el aviso.** Solo un guardado que no recibió la respuesta del servidor, o que la perdió a la mitad (`NetworkError`), muestra el Offline notice, con el Attention icon, en el lugar de rechazo en línea de la Collect Sheet, arriba de Collect y sin el envoltorio del banner. Todo otro rechazo cuya respuesta llegó entera (un 4xx que no es el rechazo del Payment method, o un 5xx) sigue mostrando `sales:saleNotSaved`, y el rechazo del Payment method no cambia. Decir "You're offline" cuando la respuesta del servidor llegó entera sería falso.
- **Uno solo a la vez.** Un único estado de falla decide cuál se ve, así que nunca se ven el Offline notice y "sale not saved" juntos. El aviso de la falla anterior se va en el momento en que se vuelve a tocar Collect, al elegir otro medio o con un guardado exitoso, y si el reintento falla aparece el que corresponde a la nueva falla.
- **Nada se pierde.** Tras un guardado fallido se conservan las líneas, el Payment method, la fecha, el Shipping charged, la Note y el Received; Collect se puede volver a tocar y el volver vuelve a estar permitido: como la Sale in progress sigue sin guardar, el siguiente volver pregunta "Discard the sale?" una sola vez.
- **Mientras guarda.** Mientras el guardado de Collect está en curso, ni Close, ni Escape, ni el volver del sistema salen de New sale ni descartan la Sale in progress. Close y Escape ya no actuaban durante un guardado; el volver del sistema lo retiene `useLeaveGuard` con su `hold` opcional, que el anfitrión arma como `() => collectSavingRef.current`: una referencia propia del anfitrión que alimentan solo el `onSavingChange` de Collect y `onCollect`, no la que comparte Create customer, así que el guardado de Create customer no retiene el volver. Mientras `hold` da true, la navegación bloqueada se resetea en el acto (`blocker.reset()`), antes de pintar y sin pregunta. Si Collect se desmonta en medio del guardado, pone esa referencia en falso, así que la retención nunca queda pegada. No hay mensaje ni texto nuevo que lo explique: el estado en curso de Collect es la explicación. Los demás usuarios de `useLeaveGuard`, sin `hold`, no cambian.
- **Tras un guardado exitoso.** La vendedora vuelve al origen con el aviso "Sale to {name} saved" y Undo, como hoy, y se refrescan Sales, Customers (y el Balance), Payments, la búsqueda, el Stock y las New sale suggestions (`invalidateResource(qc, 'sales')`, que por CROSS_INVALIDATES cubre customers, payments y search; `invalidateResource(qc, 'stock')`; `keys.saleFormSuggestionsAll()`), sin esperar esas lecturas ni retrasar el aviso ni la salida. Un guardado fallido no refresca nada.
- **Límites, dichos y no prometidos.** Un guardado exitoso borra la consulta del Panel (`removeQueries`), así que Home la lee de nuevo la próxima vez que se monta; eso no refresca un Home que ya está en pantalla. La app no sabe si un guardado que perdió la conexión llegó al servidor: uno que se cortó a mitad de la respuesta puede haberse registrado ya. La app trata un fallo de red como no registrado, pero eso es lo que hace ella, no un hecho del servidor. Reintentar desde la misma Sale in progress manda la misma Save key y no registra una segunda Sale (save-key.md). Collect no tiene tiempo límite: un guardado que ni responde ni falla retiene el volver hasta que el navegador se rinde y aparece el Offline notice (sale-in-progress.md, Collect Sheet, Huecos conocidos).

Antes de esta parte, en el anfitrión sin ruta un volver del sistema durante un guardado lento podía salir de New sale y tirar la venta, un fallo de red mostraba el genérico "sale not saved" y las listas quedaban viejas tras guardar.

## Excepciones

- **Customer search (GH-1013, decisión del dueño del 2026-12-08):** cuando falla la lectura de Customers de la Sheet "Choose a customer" de New sale, la Sheet muestra en lugar de las filas su propio aviso, "Customers did not load." con el Attention icon y "Try again" (customer-search.md). Lo muestra ante cualquier falla de esa lectura, la de red incluida, y no es un Offline notice: no dice "You're offline" ni la línea de detalle. El banner global sigue apareciendo igual cuando la app pierde la red, así que sin conexión pueden verse los dos, y nunca dicen lo mismo. Cómo se apilan en el teléfono queda sin verificar, no fallado.
- **Línea del título de la cuenta de un Customer (GH-2043, decisión del dueño de una sola línea):** cuando hay filas de la cuenta en pantalla y una nueva lectura de la cuenta o del Customer falla por falta de red, el mensaje va al lado de "Account", en el lugar de "running balance", y dice solo el título, "You're offline", sin la línea de detalle.
  - Lo dibuja `AccountHeading` (`web/src/screens/clientes/AccountHeading.tsx`), no `SinConexion`, con el mismo texto `common:offline`, el Attention icon y `role=status`. Ocupa una sola línea a la misma altura, no mueve ni tapa nada y queda hasta que una lectura salga bien, también mientras se vuelve a intentar.
  - Vale solo en esa línea y solo con filas en pantalla. Sin ninguna fila cargada, debajo del título de la cuenta va el aviso en línea de siempre, con su título y su detalle.
  - Puede verse junto con el banner global, que no cambia: uno dice que el dispositivo está sin conexión y el otro que esas cifras no se pudieron leer. En la computadora el banner sigue empujando la pantalla hacia abajo, y eso no es un movimiento de este mensaje.
  - Una lectura que queda en espera porque el dispositivo ya está sin conexión todavía no falló: en ese estado avisa el banner global.
  - Una falla de `GET /auth/me` sola no enciende este mensaje: depende solo de las lecturas de la ficha (abajo, "Cuando falla una nueva lectura de la sesión").
  - La regla completa de la línea, con el mensaje ante cualquier otra falla, está en newest-first.md.

## Cuando falla una nueva lectura de la sesión (GH-2043)

Al volver a la app se lee de nuevo `GET /auth/me`, la lectura que sostiene todas las pantallas con la sesión iniciada (`GatedLayout`).

- **Con la sesión ya cargada**, una nueva lectura de `GET /auth/me` que falla, por red o por un error del servidor, no saca nada de la pantalla por sí sola: si es la única que falla, la pantalla actual no se desmonta y conserva lo tipeado y cualquier Sheet abierta. El nombre del Business, el idioma, el Money format y la fecha de hoy siguen siendo los de la última lectura que salió bien.
- **Si además fallan las lecturas propias de la pantalla**, vale la regla de esa pantalla. La ficha del Customer queda entera; la lista de Customers y algunos formularios todavía se reemplazan por su aviso (abajo, "Límites conocidos").
- **Nada nuevo anuncia la falla de `GET /auth/me`**, en ninguna pantalla. Cada pantalla sigue avisando sus propias lecturas fallidas, y el banner global sigue avisando que el dispositivo está sin conexión.
- **Un 401** que llega entero sigue yendo al inicio de sesión, con cualquier cuerpo. Si la conexión se corta mientras llega su cuerpo, se lee como falta de red y la solicitud siguiente va al inicio de sesión.
- **Una primera lectura fallida**, sin nada cargado todavía, sigue mostrando el aviso en línea de `GatedLayout` si faltó la red, o el reintento genérico ante cualquier otro error.

### Límites conocidos

Que nada se pierde cuando fallan las lecturas propias de una pantalla se promete solo para la ficha del Customer. Quedan como estaban, cada uno para un trabajo aparte:

- **La lista de Customers.** En la computadora, donde está al lado de la ficha, eliminar un Payment también vuelve a leer la lista, y si esa lectura falla su aviso reemplaza las filas mientras la ficha queda entera (customers.md).
- **Estos formularios.** Si al volver a la app falla una lectura propia del formulario, su aviso lo reemplaza aunque los datos ya estuvieran cargados, y lo tipeado se pierde:
  - editar un Customer;
  - Record payment (la ficha del Customer que está detrás sí queda);
  - editar una Stock entry;
  - agregar una Stock entry desde un Product;
  - editar un Stock withdrawal.

  Cada uno necesita su propia decisión sobre dónde va el mensaje mientras los campos siguen en pantalla.

## Qué dice

- **Título**: "You're offline" (`common:offline`).
- **Detalle**: "apostrophe needs a connection." (`common:offlineDetail`).

"apostrophe" va en minúscula porque es el Wordmark: ninguna configuración ni ningún idioma lo renombra ni lo pone en mayúscula. La constante deprecada `SIN_CONEXION_MENSAJE` de `web/src/copy/common.ts` repite el título, y ningún código en ejecución la lee.

La frase vieja "Offline: check your internet and try again." ya no aparece en ningún lado.

El aviso de Undo cuando no hay red (`common:undoSaleOffline`) es otro mensaje y no es el Offline notice, igual que el aviso de falla de la Customer search (arriba, "Excepciones").

## Botones de reintento sin red

Un botón que, tras un fallo de red, vuelve a pedir algo cuando se lo toca no es el Offline notice y no usa el título solo como rótulo, porque "You're offline" no dice que tocarlo reintenta. Lleva su propia clave, `common:offlineRetry`, "You're offline · Try again", que es también su nombre accesible, y no muestra la línea de detalle.

- Hoy es el botón del campo Product del formulario de Stock entry cuando no se pudo leer la lista de Archived products por falta de red; tocarlo la vuelve a leer. Ante otro error, el mismo botón sigue diciendo el reintento genérico.
- Cualquier otro lugar que use el texto sin red como rótulo de una acción sigue la misma regla; un lugar que solo muestra el estado usa el título.
- Excepción: el "Try again" del aviso de falla de la Customer search conserva su propio rótulo ante cualquier falla, la de red incluida, porque no usa el texto sin red y la oración de su aviso ya dice qué falló (decisión del dueño del 2026-12-08, GH-1013).
- El Collect de la Collect Sheet no es un botón de reintento sin red: conserva su propio rótulo, y el Offline notice queda como estado en el lugar de rechazo.
- El mensaje de la línea del título de la cuenta de un Customer tampoco es un botón: solo muestra el estado y no se puede tocar.

## Cómo se ve

- Es un aviso de atención: se dibuja dentro de `AvisoAmbar`, con el Attention icon, `role=status`, el título en `span.aviso-ambar__titulo` y el detalle debajo en `span.aviso-ambar__detalle`.
- Usa solo tokens y se lee igual en claro y en oscuro: el título en `--deuda`, el detalle en `--deuda2`, sobre `--deuda-fondo`.
- No se puede tocar: no tiene botón, link ni acción.
- En un teléfono angosto, las dos líneas se parten dentro del recuadro y el título nunca se corta.
- En el teléfono cumple el estándar móvil sin ningún infractor nuevo en el Mobile check; un hallazgo sobre la línea de detalle se corrige en los tokens, nunca se agrega a una lista.
- Se juzga contra el estado 'Sin conexión' de `docs/product/design-system/pantallas/Estados.dc.html` según el Drawing as guide. Las capturas del registro de pantallas (`EstadosSinConexion`, `EstadosSinConexionCompu` y sus versiones oscuras) esperan "You're offline".
- El mensaje de la línea del título de la cuenta no usa este recuadro: va en la misma línea, en `--deuda` y con el tamaño de letra del título de la cuenta (arriba, "Excepciones").

## Lo que no hace

- No reintenta solo. El dibujo agrega que la app reintenta sola; esa mitad se deja afuera porque la app no reintenta sola, y prometerlo sería falso (decisión del dueño en GH-1073, Dibujo 1). Si algún día la app reintenta sola, devolver esa mitad es un trabajo aparte.
- El aviso no tiene acción de reintentar ni botón; los botones de reintento que ya existían conservan su acción con su propio rótulo (arriba).
- No cambia la única excepción que ya existe: la lista de Products de New sale vuelve a leer sola al reconectar o al volver a la app tras un fallo (`sale-in-progress.md`).
- No reemplaza el aviso de falla de la Customer search, que es de esa Sheet (arriba, "Excepciones").
- No depende del service worker ni del origen (accounts.md, Sin red).
- No dice si un guardado que perdió la conexión llegó al servidor, ni en la Collect Sheet ni en ninguna otra pantalla, y en la Collect Sheet no es lo que evita una segunda Sale en un reintento: de eso se ocupa la Save key de la Sale in progress (save-key.md).
- En la ficha de un Customer no promete trabajo sin conexión: se puede seguir leyendo la ficha y abrir "New sale to <name>", pero guardar esa Sale necesita conexión.
- No promete que la lista de Customers ni los formularios nombrados arriba ("Límites conocidos") conserven lo que muestran cuando fallan sus propias lecturas.

## Métricas (parte 1)

- **Mismas dos líneas en todos lados**: en el banner global y en el aviso en línea se leen "You're offline" y "apostrophe needs a connection.", con 0 apariciones de la frase vieja en `web/` y `scripts/design/`. La excepción con nombre es la línea del título de la cuenta de un Customer, que dice solo el título.
- **Reintento con nombre**: todo botón de reintento sin red se lee "You're offline · Try again"; ninguno se rotula solo con el título. La excepción con nombre es el "Try again" de la Customer search.
- **Aviso de atención en ambos temas**: Attention icon, `role=status` y solo tokens en claro y oscuro; 0 infractores nuevos en el proyecto e2e móvil.
- **Fiel al dibujo**: las Design captures en claro y oscuro de `EstadosSinConexion` y de Settings → Business tras un guardado fallido muestran lo que dice el estado 'Sin conexión', salvo la mitad aceptada como fuera.
- **Aviso en línea fuera del conteo del banner** (aclaración del PM en la parte 1 de GH-871): avisos en línea dibujados dentro de `div.aviso-sin-conexion`: 0.

## Métricas (conexión cortada a mitad de una respuesta, GH-1905)

- **Se lee como falta de red (Vitest, con la API simulada en `fetch`)**: un cuerpo que se corta a la mitad, en una respuesta aceptada y en una rechazada, da un `NetworkError` y manda 0 reportes de error. Un cuerpo que llega entero pero no se puede interpretar no da un `NetworkError`.

## Métricas (Collect Sheet, parte 2 de GH-872)

Vitest con Testing Library mediante `web/src/test/newSaleHost.tsx` y la Collect Sheet, con fetch simulado:

- **Retención mientras guarda (criterio 1)**: con el POST retenido, un volver del sistema deja la ubicación igual y muestra 0 diálogos "Discard the sale?"; al liberarlo con 201 hay exactamente una navegación al origen y un aviso "Sale to {name} saved".
- **Guardado fallido sin red (criterio 2)**: ante un `NetworkError`, exactamente un Offline notice y 0 `saleNotSaved`; cada campo de la Sale in progress queda igual que antes del guardado; el volver siguiente muestra "Discard the sale?" exactamente una vez.
- **Otro rechazo**: ante un 422 que no es del Payment method, exactamente un `saleNotSaved` y 0 Offline notices.
- **Refresco (criterio 3)**: tras un 201 desde Sales, GET /sales se vuelve a pedir y la fila nueva está en la lista; `keys.panel()` nunca se invalida por el guardado.
- **Los demás usuarios de la guarda**: un usuario de `useLeaveGuard` sin `hold` sigue bloqueando y preguntando exactamente como antes.
- vitest y web en verde.

## Métricas (nueva lectura de la sesión, GH-2043)

- **La sesión sola no se lleva la pantalla (Vitest)**: con `me` ya cargado, si falla solo una nueva lectura de `GET /auth/me`, cortada o con un 500, la pantalla sigue montada (el mismo nodo del DOM, con lo tipeado) y hay 0 avisos de `GatedLayout`. Una primera lectura fallida sigue mostrando su aviso, y un 401 sigue yendo al inicio de sesión.

## Métricas (línea del título de la cuenta, GH-2043)

- **Nada se pierde (Vitest, con la API simulada en `fetch`)**: con filas en pantalla, tras una nueva lectura fallida de la cuenta, del Customer o de las dos después de eliminar un Payment, el Balance, las filas y "New sale to <name>" siguen en pantalla: 0 elementos perdidos de la ficha. Lo mismo si al volver a la app fallan `me`, el Customer y la cuenta.
- **Siempre dicho**: en cada uno de esos casos hay exactamente un mensaje en la línea del título; sin red dice "You're offline" con `role=status` y sin la línea de detalle. Sigue durante el intento siguiente y se va cuando una lectura sale bien.
- **Nada se mueve (Playwright, `web/e2e/customers.spec.ts`)**: con una solicitud cortada y con un 500, a 390, 320 y 246 px y en un ancho de computadora, la primera fila se mueve 0 px antes, durante y después de la recuperación, y el mensaje ocupa una sola línea.
- **Sin filas, el aviso completo**: una primera lectura de la cuenta fallida por red sigue mostrando el título y el detalle debajo del título de la cuenta.

## Dónde se muestra (parte 2 de GH-1073)

El **Offline notice** es el único aviso global que dice que el dispositivo no tiene conexión. Su texto y el momento en que aparece y desaparece son de accounts.md ("You're offline", con su línea de detalle) y no cambian acá. Este archivo dice solo dónde se muestra, según el ancho y según si la pantalla tiene el marco de la app (el Shell). Los toasts no son el Offline notice y no los gobierna este archivo.

### Contexto

- Sostiene los jobs del BRIEF (registrar una venta o un Payment, leer quién debe qué) y no agrega un job nuevo: un aviso que tapa la página no puede frenar ninguno de ellos. Cambia dónde se muestra el aviso, no cuándo.
- Rige solo en la computadora. El teléfono no cambia, así que no entra en conflicto con **Phone first**.
- Antes: en la computadora el aviso flotaba en `.aviso-flotante` sobre la parte de arriba de la página y tapaba el título de la pantalla (por ejemplo "Sales"). Quien vendía solo podía esperar a que se fuera o recargar. El hallazgo salió de revisar contra el dibujo `EstadosSinConexionCompu`, no de un uso real. El dibujo muestra el aviso a lo ancho de la columna de contenido, arriba del título, y bajo **Drawing as guide** cuenta como hallazgo porque el dueño leería la pantalla distinto.
- Es un solo job en todas las pantallas: el **Offline notice** nunca tapa de qué trata la página.

Criterios de éxito:

1. **Nada queda tapado en la computadora.** Sin conexión, a 900 px o más, el título de la pantalla y la barra lateral con su "+ New sale" nunca quedan tapados por el aviso y se pueden seguir tocando.
2. **Se nota, en los mismos momentos.** En la computadora el aviso se ve con facilidad arriba de la columna de contenido. Aparece y desaparece exactamente en los mismos momentos que antes de este cambio.
3. **El teléfono no cambia.** Por debajo de 900 px el aviso sigue en `.aviso-flotante`, también sobre una **Sheet** abierta. Los toasts no cambian, ni en el teléfono ni en la computadora.
4. **Uno solo, siempre.** Nunca hay más de un aviso global de sin conexión en pantalla, tampoco al cambiar el tamaño de la ventana cruzando los 900 px. Los avisos en línea no cuentan acá (ver "Qué es").

### Comportamiento

Lo que cuenta como teléfono o computadora lo decide solo `useViewport` (`web/src/shell/useViewport.ts`). No hay ningún literal de breakpoint propio, y `format/breakpoints.ts` no cambia.

- **El aviso en sí.** Es el `SinConexion` de la parte 1, con su mismo panel, su mismo texto (título y línea de detalle) y su mismo ícono, dentro de `div.aviso-sin-conexion`. No es un control ni un **Tappable notice**. Lleva el Attention icon, el título y la línea de detalle, como el bloque de dos líneas del dibujo; su forma viene del componente, no del lugar.
- **Computadora, pantallas con el Shell.** El aviso es el primer hijo de `.columna-principal`, en sus dos variantes (con barra y `columna-principal--sin-bar`), arriba de la flecha de regreso y de la fila del título. Está en el flujo normal: empuja la pantalla hacia abajo y se va con el scroll, así que en una columna larga sale de la vista. Ocupa el ancho de la columna, como lo dibuja `EstadosSinConexionCompu`. Su envoltorio lleva el padding `var(--espacio-lg) var(--margen-pantalla) 0`, solo con tokens y sin insets propios, porque `.disposicion` ya los aplica. La barra lateral y su "+ New sale" siguen visibles y se pueden tocar. Un modal de computadora (`.capa`) se dibuja encima del aviso, igual que antes.
- **Computadora, pantallas sin el Shell.** Son Sign in, la aceptación de una **Invitation**, el reseteo de contraseña (`/reset/{token}`), el **Onboarding** y el estado pendiente o fallido de la primera lectura de `me` en `GatedLayout`. El aviso es una fila simple en el flujo, arriba de la página y fuera de `.aviso-flotante`, con el modificador `aviso-sin-conexion--pagina`. Ese modificador suma al padding los insets `--inset-arriba`, `--inset-derecha` y `--inset-izquierda`. La página baja debajo de la fila. Si la primera lectura de `me` falla con un `NetworkError`, se ven el aviso y el aviso en línea de `GatedLayout`; con `me` ya cargado, una nueva lectura fallida de `me` no saca nada por sí sola ("Cuando falla una nueva lectura de la sesión").
- **Teléfono.** El aviso sigue en `.aviso-flotante`, sobre una Sheet abierta, exactamente como antes. Ahí `.aviso-flotante .aviso-sin-conexion` no lleva padding propio, así que se ve igual que antes. El Shell no dibuja ningún aviso en el teléfono.
- **Toasts.** Siguen en `.aviso-flotante`, sin ningún cambio.
- **Cambio de tamaño.** Cruzar los 900 px mueve el aviso de un lugar al otro en un solo commit. Nunca hay cero avisos ni dos.
- **El Shell se desmonta.** Si el Shell se desmonta (por ejemplo, con un 401), el aviso sigue en pantalla: lo muestra Root en su lugar arriba de la página.
- **Primera carga y rutas del Shell.** En una primera carga, Root le pasa el aviso al Shell una sola vez, antes de la primera pintura. Desde el primer commit del Shell, el aviso es el mismo nodo del DOM en todas sus rutas, así que no parpadea ni se vuelve a montar.

#### Cómo se decide quién lo dibuja

- `web/src/shell/useOfflineBannerSlot.ts` tiene el lugar del aviso. Es un store leído con `useSyncExternalStore` que guarda un Set de tokens de `useId`, y lo usan dos hooks:
  - `useClaimOfflineBannerSlot()`: el Shell toma el lugar en un `useLayoutEffect` mientras está montado y en cualquier ancho, y lo suelta en el cleanup de ese efecto, así que sigue bien bajo StrictMode;
  - `useOfflineBannerSlotClaimed()`: Root lee si algún Shell tomó el lugar.
- Fuera de un provider nadie toma nada: el contexto por defecto es un store vacío que sigue vacío.
- `web/src/shell/offlineBannerSlot.tsx` tiene dos piezas:
  - `OfflineBannerSlotProvider`: Root crea el store una sola vez, y el valor del contexto nunca cambia, así que tomar o soltar el lugar vuelve a dibujar solo a quien lo lee;
  - el único `OfflineBanner` compartido: lee `useOnline()` y dibuja `SinConexion` dentro de `div.aviso-sin-conexion`, con las variantes `flotante` (teléfono, envuelto en `.aviso-flotante`), `pagina` (computadora sin Shell) y sin variante (columna del Shell).
- `web/src/Root.tsx` dibuja el aviso cuando `useViewport()==='phone'` o cuando nadie tomó el lugar: en el teléfono, en `.aviso-flotante`; en la computadora sin Shell, como fila en el flujo arriba de la página. Solo en la computadora lee si el lugar está tomado, así que en el teléfono un Shell que se monta o se va no vuelve a dibujar nada en Root.
- `web/src/shell/Shell.tsx` dibuja el aviso cuando `useViewport()==='computer'`.
- Root y el Shell leen el mismo store de `useViewport`, así que un cambio de tamaño los da vuelta en el mismo commit.

### Restricciones

- Esta parte no cambia el texto del aviso (lo fijó la parte 1) ni el momento en que se muestra (accounts.md), y no hay cambios en el **Copy module**.
- La parte 2 de GH-1073 no toca `GatedLayout`, `format/breakpoints.ts` ni los toasts. El cambio de `GatedLayout` ante una nueva lectura fallida es de GH-2043 ("Cuando falla una nueva lectura de la sesión").
- La computadora no recibe pulido dedicado más allá de la forma del dibujo (**Phone first**).
- En el CSS, solo tokens. No crece ninguna lista de infractores, ni se agranda ninguna tolerancia ni ningún control.
- El aviso nunca se vuelve a poner en `.aviso-flotante` en la computadora, ni visible ni oculto, para satisfacer un localizador del e2e. Cada uso del aviso como referencia en el e2e se migra en la misma tarea que lo mueve (D-69509906).
- La **Design capture** de `EstadosSinConexionCompu` y `EstadosSinConexionCompuOscuro` (`/sales` a 1280×920) es evidencia para la revisión y nunca un paso del **Gate**. Empareja el bloque "Sin conexión" del dibujo de teléfono `Estados.dc.html` con la computadora, y el aviso a lo ancho de la columna es la forma de ese bloque.
- No hay dibujo de computadora sin conexión para las pantallas sin Shell, y ninguna fila del registro de pantallas las compara sin conexión. Por eso el ancho de su fila junto a formularios angostos todavía no se miró a ojo; queda como observación de la revisión final de la parte 2 de GH-1073.

### Métricas

- **Un solo aviso (criterio 4)**: `web/src/shell/offlineBannerSlot.test.tsx` corre con Vitest, con Root y Shell bajo un memory router, el viewport fijado con `web/src/test-viewport.ts` y la app sin conexión. Hay exactamente un `.aviso-sin-conexion` en cada caso:
  - en el teléfono, dentro de `.aviso-flotante`;
  - en la computadora con Shell, primero en `.columna-principal` y antes de la flecha de regreso;
  - en la computadora sin Shell, fuera de `.aviso-flotante` y con el modificador `--pagina`;
  - después de un cambio de tamaño que cruza los 900;
  - bajo StrictMode.

  Además, el mismo test comprueba que:
  - si el Shell se desmonta por un 401, queda el aviso de Root;
  - es el mismo nodo del DOM en dos rutas del Shell;
  - tomar y soltar el lugar no vuelve a dibujar la pantalla hoja.

  100 % en verde.
- **Nada tapado (criterio 1)**: `web/e2e/offlineBanner.spec.ts`, en `/sales` a 900x800 y a 1280x900 y sin conexión, cumple tres cosas en los dos viewports:
  - el borde inferior del aviso queda a la altura del borde superior del título "Sales", o por encima;
  - el aviso queda dentro de `.columna-principal` en sentido horizontal;
  - el punto central del "+ New sale" de la barra lateral cae sobre ese link (`elementFromPoint`), y un clic real en él llega a New sale.

  En `/login` a 1280x900 hay un solo aviso, fuera de `.aviso-flotante`, y su borde inferior queda a la altura del borde superior del lockup de Sign in, o por encima.
- **En la columna, no flotando (criterio 2)**: en la computadora, `web/e2e/insets.spec.ts` comprueba que el aviso está en `.columna-principal` y no tiene `position: fixed`. Si la primera lectura de `me` de `GatedLayout` falla con `NetworkError`, se ven el aviso y el aviso en línea (Vitest).
- **El teléfono y los toasts no cambian (criterio 3)**: los viewports de teléfono de `insets.spec.ts` conservan la prueba de sin conexión. El margen del toast se lee del flash de Save de Registrar cobro, en el formulario que el spec ya abrió, una sola vez, en el último viewport (computadora). El spec pasa dos veces seguidas.
- **Como el dibujo**: Design capture en claro y en oscuro de `EstadosSinConexionCompu`, juzgada a ojo, con una nota de que el aviso a lo ancho de la columna es la forma del bloque "Sin conexión" del dibujo leído en la computadora. En la revisión final de la parte 2 de GH-1073, las dos filas dieron `ok`.
