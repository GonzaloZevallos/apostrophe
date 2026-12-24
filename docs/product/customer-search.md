## Jobs

- **Cuando** registro una venta para alguien que acaba de hacer un pedido, **quiero** elegirlo entre las personas a las que les vendí más recientemente, o encontrarlo tipeando unas letras de su nombre o de su teléfono, **para** que la venta caiga en la cuenta correcta en un par de toques y una misma persona nunca pase a ser dos Customers.
- **Cuando** abro la búsqueda de cliente mientras registro una venta en el teléfono y la lista todavía no está, **quiero** ver que sigue cargando, o que falló con una forma de reintentar, **para** elegir entre esperar, reintentar o registrar la venta sin cliente. Nunca debería tomar una lista que falta como si el cliente que busco no existiera.
- **Cuando** entrego un pedido y lo registro en la computadora, **quiero** encontrar al Customer tipeando parte de su nombre o de su Phone number, o elegir a una de las personas a las que les vendí más recientemente, sin salir de la venta, **para** que la venta vaya a la persona correcta y la siga registrando en menos de un minuto. (GH-1428 parte 2: la lista que se abre debajo del campo se apoya sobre el formulario sin empujarlo y dice con claridad si está cargando, si falló o si no hay coincidencias, así nunca se toma una lista fallida o faltante por "no existe ese Customer". No es un trabajo nuevo.)
- **Cuando** registro una venta para alguien que todavía no es un Customer, **quiero** crearlo desde la búsqueda de cliente sin salir de la venta, **para** terminarla de una sola vez sin volver a cargarla. (GH-1352, parte 3 de GH-866: la sirve Create customer cableado en el Anfitrión de New sale, con una sola guarda de salida. Afina el primer trabajo de BRIEF, una venta registrada desde el teléfono en menos de un minuto; no es un trabajo nuevo.)
- **Cuando** estoy eligiendo el cliente de una venta y la lista no carga, o vuelvo de mirar el pedido en otra ventana o app, **quiero** un toque para reintentar y que las filas que ya veo se queden donde están, **para** elegir al Customer correcto sin empezar la búsqueda de nuevo. (GH-1437, parte del Customer typeahead: sin estas guardas, el typeahead sería un paso atrás respecto de la Sheet.)
- **Cuando** registro una venta en la computadora, ya tipeé parte del nombre o del teléfono de un Customer en el campo Customer y sigo con las manos en el teclado, **quiero** recorrer las coincidencias y elegir una, crear un Customer, elegir "No customer" o salir de la lista, todo sin el mouse, **para** que la venta vaya a la persona correcta y siga registrándola en menos de un minuto, sin elegir nunca a la persona equivocada por accidente. (GH-1429, parte 2 de GH-1421: el teclado del Customer typeahead. No es pulido: es la forma básica de usar una lista que se tipea, y no toca el teléfono.)
- **Cuando** estoy eligiendo el Customer al que pertenece una Sale y lo que tipeé está mal o no encuentra a nadie, **quiero** vaciar la búsqueda con un toque y seguir tipeando, **para** encontrar a la persona correcta sin borrar letra por letra ni perder lo que estaba haciendo. (Parte 5 de GH-1827: vale para esta Sheet y para "Pick a customer", que le asigna un Customer a una Sale without a customer ya registrada. Se juzga en el teléfono y no es un trabajo nuevo.)

## Qué es

La Sheet de New sale con la que se elige el Customer de la Sale in progress. Hay tres formas de usarla:

- elegir entre los Customers a los que se les vendió más recientemente;
- buscar tipeando parte del nombre o del Phone number, sin importar acentos ni mayúsculas;
- salir creando un Customer nuevo con lo tipeado, o siguiendo sin Customer.

![Customer search en el teléfono, sobre New sale](../assets/screens/NuevaVentaCliente.webp)

La misma elección tiene una segunda forma para la computadora, el Customer typeahead (parte #1421): un combobox que se queda en su lugar dentro del formulario, sin abrir una Sheet. Los dos sacan sus filas de una sola regla, `customerRows`, así que nunca difieren en quién coincide ni en qué orden (GH-871 parte 2).

Estado actual: el componente es `web/src/screens/ventas/CustomerSearchSheet.tsx`, con sus estados de carga y de falla (GH-865 parte 2, GH-1013 y GH-1352). El Anfitrión de New sale (`NewSaleSheetHost.tsx`), que es la pantalla de la ruta `sale-new`, lo monta junto con Create customer.

"Pick a customer" (`NuevaVentaCliente.tsx`) es otra Sheet, con su propia lectura y sus propias filas. Quien vende la encuentra en el detalle de una Sale without a customer ya registrada, para asignarle un Customer. `NuevaVenta.tsx` también la usa, pero ninguna ruta llega a esa pantalla. Comparte con esta Sheet solo el campo de búsqueda, `SearchField` (ver Campo de búsqueda).

Estado del typeahead (GH-871 parte 2, #1432, GH-1437, GH-1428 parte 2 y GH-1429):

- GH-871 parte 2 entregó la regla compartida `customerRows`, la lectura compartida `saleFormCustomersQuery` y las reglas puras del teclado en `web/src/sales/customerTypeahead.ts`.
- #1432 (parte 1 de GH-1428) crea el componente `web/src/screens/ventas/CustomerTypeahead.tsx`, con:
  - sus lecturas al ganar el foco;
  - los estados cargando, recientes, sin coincidencias y cargado;
  - las filas y la elección con un clic.
- GH-1437 le suma la lectura fallida con "Try again" y la guarda de foco de ventana, con sus dos reglas puras `armedAfterBlur` y `focusReads` en `web/src/sales/customerTypeahead.ts`.
- La parte 2 de GH-1428 le da sus estilos en `web/src/screens/ventas/CustomerTypeahead.css`, con clases `customer-typeahead__*` (ver Customer typeahead: estilos), sin cambiar ningún comportamiento.
- GH-1429 (parte 2 de GH-1421, entregada) le suma el teclado: el resaltado, las flechas, Enter y Escape, con `aria-activedescendant` (ver Customer typeahead: teclado), usando las reglas puras `resolveHighlight` y `moveHighlight`, y `keyOf` y `optionId` del mismo módulo para la clave y el id de cada opción.

El typeahead es el campo Customer del New sale register, la disposición de New sale para la computadora que monta el Anfitrión.

Excepción del §10.4: en el celular la Sheet es una hoja inferior de hasta 88 % del alto y 480 px de ancho, con esquinas superiores redondeadas, agarradera y fondo atenuado, como el dibujo NuevaVentaCliente y como "Elegir cliente", no una hoja a pantalla completa; la parte flip de GH-496 decide si pasa a pantalla completa. Es un diálogo modal con nombre accesible "Choose a customer". La Sheet no tiene acción primaria fija (§10.4): elegir es tocar una fila, y "No customer" va al final de la lista que se desplaza, como lo ubica el dibujo. Con una búsqueda tipeada, las coincidencias van primero y sin título, "Create «query»" va debajo y no se muestra el bloque de Recientes (desvío 1 del dibujo, aceptado por el dueño: gana lo escrito en el PRD, que además evita duplicar Customers).

## Comportamiento

### Regla compartida de filas
- `customerRows({ customers, recent, query, recentLimit })` en `web/src/sales/customerSearch.ts` devuelve las filas de Customers. Con una búsqueda tipeada, devuelve las coincidencias. Si no, devuelve los Customers recientes resueltos, hasta `recentLimit`. Sigue a `searchView`.
- La Sheet la llama con `RECENT_ROWS` (3) y el typeahead con `RECENT_LIMIT` (8). Ningún componente filtra ni ordena Customers por su cuenta; el typeahead usa la misma regla.
- Extraerla no cambió nada de lo que hace la Sheet.

### Encabezado

Título "Customer", con el botón de ícono "Close". Nombre de la Sheet: "Choose a customer". Ayuda: "Search by name or phone, with or without accents.", debajo del campo y asociada a él.

### Campo de búsqueda

- Es el `SearchField` compartido, con su propio botón de borrar. Su aspecto y su comportamiento los define [shared-controls.md](shared-controls.md), "Campo de búsqueda"; la Sheet no lo cambia con reglas propias ni tiene un manejador propio para borrar.
- Tiene el foco al abrirse. Su nombre accesible es "Search customers", no tiene placeholder y su descripción es la ayuda del encabezado.
- Es `type=search`, con `autocomplete=off`, `enterkeyhint=search`, `inputmode=search` y letra de 16 px.
- Con texto muestra el botón de borrar, de nombre accesible "Clear". Borrar, con un toque o con Enter sobre el botón, vacía el campo y deja el foco en él. La Sheet sigue abierta, no se elige a nadie y no se envía nada. El campo vacío muestra lo mismo que al abrirse (ver Búsqueda vacía).
- La tecla de búsqueda solo cierra el teclado en pantalla: nunca elige a nadie, nunca llama a `onChoose` y nunca envía un formulario.
- Lo tipeado nunca va a la consola, al almacenamiento ni a una URL.
- Está en su lugar en todos los estados: cargando, fallida y cargada.

"Pick a customer" usa el mismo campo, con las mismas reglas al borrar. Su nombre accesible es "Search", conserva el placeholder "Phone or name" y se anuncia como campo de búsqueda (`searchbox`). No toma el foco al abrirse. Vacío, muestra la lista que da una búsqueda vacía.

### Búsqueda vacía

- Muestra el título "Recent customers" y hasta `RECENT_ROWS` (3) filas, tomadas de las New sale suggestions.
- Los ids que no corresponden a ningún Customer se descartan antes de aplicar el límite.
- El título aparece solo cuando hay filas recientes reales. Nunca aparece sobre las filas esqueleto, ni cuando no se resuelve ningún reciente, ni cuando las sugerencias fallaron.

### Búsqueda tipeada

- Las coincidencias no llevan título.
- Primero van los nombres que empiezan con lo tipeado y después el resto, incluidas las coincidencias solo por teléfono. Cada grupo va en orden alfabético, sin importar acentos ni mayúsculas.
- La parte que coincide se resalta con `<mark>`: negrita con subrayado de acento y sin fondo, desde tokens. Es una excepción nombrada de la guarda de subrayados: es un `<mark>` no interactivo, no una acción (decisión 3 del dueño).
- Ninguna fila se marca como elegida ni lleva `aria-selected`.

### Fila

- Muestra el nombre y, en una segunda línea atenuada, el Phone number agrupado, solo cuando el Customer tiene uno.
- El teléfono se resalta cuando lo tipeado coincide con sus dígitos. El rango corresponde al texto agrupado que se muestra.
- No muestra el Balance, el Owing since, el Customer type ni la marca VIP.
- Mide al menos 44 px de alto (`--alto-tocable`).
- Un toque en la fila elige a ese Customer (`onChoose`).

### Orden de la lista

En todos los estados, la lista desplazable va en este orden:

1. Las coincidencias o los Recent customers. Mientras carga, van las filas esqueleto; si falló la lectura de Customers, el aviso de falla.
2. "No customer matches «query».", solo con las filas a la vista (ver Estados).
3. "Create «query»" (nombre accesible "Create customer «query»", con lo tipeado).
   - Aparece solo cuando lo tipeado no está en blanco, aunque coincida exactamente con el nombre de un Customer existente.
   - Lanza `onCreate(query)` con lo tipeado, sin espacios en los extremos, y nunca cierra la Sheet.
   - Corta una búsqueda larga con puntos suspensivos.
   - Sigue visible y funciona igual mientras la lectura de Customers está fallida, sin ningún aviso extra: el aviso de falla de arriba ya dice que falta la lista.
4. "No customer" (nombre accesible "Continue without a customer"), que lanza `onContinueWithout()`. Está en todos los estados: cargando, fallida y cargada. El formulario de la Sale, no esta Sheet, hace cumplir que una Sale without a customer no quede debiendo: tener siempre la salida no habilita vender a cuenta sin Customer.

Create y "No customer" quedan fuera del lugar que reemplazan las filas esqueleto o el aviso, así que nunca desaparecen. Sí pueden correrse en vertical cuando ese lugar cambia de alto: menos Recientes, un reciente sin teléfono o la cantidad de coincidencias.

### Estados

Una sola función pura, `searchView` en `web/src/sales/customerSearch.ts`, decide qué muestra el lugar de las filas: `skeleton`, `failed` o `rows`. Las filas esqueleto y el aviso reemplazan a las filas solo mientras la lectura de Customers no tiene datos. Una lectura que ya tiene datos los sigue mostrando, sea cual sea su estado.

- **Cargando** (GH-1013): `RECENT_ROWS` filas esqueleto grises, del tamaño de una fila de Customer (dos barras `cargando__barra--corta`: nombre y teléfono). Van dentro de un elemento `role="progressbar"` con `aria-busy` y nombre accesible "Loading customers", con el patrón de fila esqueleto que ya existe y sin título.
  - Con la búsqueda vacía, siguen hasta que estén listas la lectura de Customers y las sugerencias.
  - Con una búsqueda tipeada, siguen solo hasta que esté lista la lectura de Customers: las coincidencias se muestran aunque las sugerencias todavía carguen.
  - Aparecen solo en la primera carga de cada apertura y en un reintento que pidió quien vende. Una relectura de fondo sobre datos ya cargados, en curso o fallida, nunca las vuelve a mostrar ni muestra el aviso. Una nueva apertura muestra de nuevo las filas esqueleto, nunca la lista vieja.
- **Sin coincidencias:** "No customer matches «query».", sin ícono, solo después de una lectura exitosa. Nunca aparece mientras carga ni con la lectura fallida.
- **Falla la lectura de Customers** (GH-1013): el aviso ámbar que ya existe (`AvisoAmbar` con el Attention icon y `role="alert"`), con la oración "Customers did not load." y, debajo, "Try again" solo como texto (`Boton` de variante link).
  - Reemplaza solo las filas.
  - No es un Tappable notice: lo único que se toca es "Try again".
  - Se muestra ante cualquier falla de esa lectura, la de red incluida.
  - No es el Offline notice, que no lo reemplaza: sin conexión, el banner global de "You're offline" sigue apareciendo igual, y los dos nunca dicen lo mismo (excepción con nombre en offline-notice.md, decisión del dueño del 2026-12-08). Por la misma decisión, "Try again" conserva su rótulo también tras un fallo de red, en lugar de "You're offline · Try again".
- **Try again** (GH-1013): primero pone el foco en el campo de búsqueda, así nunca cae al cuerpo de la página, y después vuelve a correr solo la lectura de Customers. Mientras corre, las filas esqueleto reemplazan al aviso y lo tipeado se conserva, así que un éxito cae directo en las coincidencias. Una segunda falla vuelve a mostrar el mismo aviso.
- **Falla la lectura de sugerencias:** el padre pasa `recent` con estado `failed`, que cuenta como listo y sin ids. No hay filas recientes, ni aviso, ni reintento: con la búsqueda vacía, se ve como si no hubiera Customers recientes. Desde GH-1352, el Anfitrión de New sale pasa solo `loading` (mientras los ids son `null`) o `ready`; una lectura de sugerencias fallida le llega como `ready` sin ids, y `failed` lo conecta la parte flip de GH-496.
- **Hay una Sheet abierta encima** (por ejemplo, el formulario de Create): todo el contenido queda `inert` y lo tipeado se conserva. Al cerrarse, el foco vuelve al campo de búsqueda.

### Vida de la Sheet

- El padre la monta solo mientras existe su entrada del historial.
- Lo que recibe de las sugerencias es `recent`: `{ status: 'loading' | 'ready' | 'failed', ids }`, con los ids (`readonly number[]`) de los más recientes primero. El Anfitrión de New sale los toma de `recentCustomerIds` de `useNewSaleReads` (`null` mientras carga), que sale de la misma llamada a `useSaleSuggestions`.
- Elegir una fila hace que el anfitrión ponga ese Customer en la Sale in progress y cierre la Sheet. "No customer" deja la venta sin Customer y cierra la Sheet.
- Lo tipeado sobrevive a Create y vuelve vacío en la próxima apertura.
- Un Customer guardado desde Create no aparece en esta lista hasta la próxima apertura: el anfitrión lo elige directamente y cierra la Sheet (ver Create customer).
- Cerrar, volver, Create y No customer nunca pierden las líneas de la Sale in progress.
- Desde la parte 4 de GH-871, un cruce de 900 px cierra la búsqueda (y Create customer encima de ella, si está abierto) de una sola vez, sin preguntar nada: la venta queda con todas sus líneas, su Customer, su Note y su fecha, y lo tipeado en la búsqueda se descarta. La regla completa está en new-sale-register.md, "Cruce de 900 px con un formulario apilado".
- Escape es del padre: ni esta Sheet ni la pila de Sheets lo escuchan. Desde GH-1352, el Anfitrión de New sale tiene un solo listener de Escape que cede ante un `defaultPrevented` (el Selector reclama el suyo) y cierra un nivel por toque: en la búsqueda, vuelve a la Sheet de New sale.
- Cada apertura vuelve a leer los Customers (`keys.saleFormCustomers()`, `gcTime` 0, `staleTime` Infinity, `refetchOnMount` true). No se vuelven a leer al recuperar el foco, al reconectar ni cuando se invalida 'customers'. Solo "Try again" los vuelve a pedir dentro de una apertura.

### Customer typeahead

El typeahead (`CustomerTypeahead.tsx`, de #1432) es la forma de la computadora: un campo `role="combobox"` con su popup debajo. En esta sección se usan cuatro palabras, solo de este documento y no términos del glosario:

- **popup**: todo lo que se despliega debajo del campo;
- **status block**: lo que el popup muestra arriba de las opciones: el título "Recent customers", las filas esqueleto, el aviso de falla con Try again y la línea "No customer matches «query».";
- **listbox**: solo el `ul role="listbox"` con sus opciones (`li role="option"`), que son los Customers, "Create «query»" y "No customer";
- **resaltado**: la opción sobre la que está el teclado, que nunca es una elección.

El status block va en el popup, fuera del listbox, arriba de él: el listbox contiene solo opciones. Mientras el popup está cerrado, el listbox sigue en el DOM con `hidden` y el status block no se dibuja. Con la búsqueda vacía muestra hasta `RECENT_LIMIT` (8) Customers recientes. Un `onMouseDown` del popup evita que un clic le saque el foco al campo. Un popup cerrado no se dibuja. La decisión de qué se muestra sigue siendo solo de `searchView`; el componente no tiene una regla de estado propia.

El typeahead no es un formulario apilado: un cruce de 900 px no lo cierra, y su texto (`customerQuery`, del anfitrión) sobrevive al cruce, ida y vuelta (new-sale-register.md).

#### Cuándo lee

El typeahead lee los Customers (`refetch({ cancelRefetch: false })`) solo al ganar el foco o con Try again. Montarlo, tipear, elegir y las teclas (flechas, Enter, Escape) nunca leen.

- Una lectura por cada foco que llega desde afuera del componente mientras la guarda está armada. Un blur de ventana la desarma.
- El primer foco siempre lee, aun con la ventana sin foco, porque la guarda arranca armada.
- Try again lee una sola vez, aunque la guarda esté desarmada, así que sin datos una lectura fallida siempre deja Try again a la vista.
- El foco que se mueve dentro del componente nunca lee.
- Las filas pueden quedar viejas después de un blur de ventana y la vuelta, hasta que el foco llegue al campo desde otro elemento.

#### Teclado (GH-1429, parte 2 de GH-1421)

El resaltado nunca es una elección: un Customer se elige solo con un clic en su opción o con Enter sobre la opción que devuelve `resolveHighlight`. Después de tipear no queda nada resaltado: quien vende baja con ArrowDown para resaltar una fila y elige con Enter, así que Enter justo después de tipear no hace nada y nunca se elige a nadie por accidente (decisión del dueño, Design 1: A en GH-1429; se aparta a propósito del dibujo, que resalta la primera coincidencia al llegar).

**Resaltado**
- Se guarda como un `HighlightKey` (`null` es ninguno) y se resuelve en cada render con `resolveHighlight(options, key)`. Una relectura que deja afuera al Customer resaltado deja sin resaltado.
- Lo borran abrir una lista cerrada, cualquier cambio de texto y Escape. Solo se resuelve con la lista abierta, y todo cierre (una elección, Create, Escape, un blur que sale de la raíz) lo borra por un único `close()`; Enter con la lista cerrada no hace nada.
- Pasar el mouse por encima nunca mueve el resaltado ni cuenta como elección; el hover sigue igual.
- Ningún elemento lleva `aria-selected`, y el id de cada opción se arma con su `HighlightKey` (`keyOf` y `optionId`, con los sufijos `-c-<id>`, `-create` y `-none`).
- El campo lleva `aria-activedescendant` con el id de la opción solo mientras un resaltado se resuelve; si no, el atributo no está.
- Un efecto atado a la clave resuelta llama a `scrollIntoView({ block: 'nearest' })` sobre la opción resaltada, así que se desplaza a la vista solo cuando quedaría afuera.

**Teclas (en el campo)**
- Mientras se compone un carácter, toda tecla se ignora antes de cualquier otra cosa y no se previene nada: cuenta como composición `isComposing` y también `keyCode` 229 (así lo informa Safari). Vale en el campo y en la raíz.
- ArrowDown y ArrowUp siempre hacen `preventDefault`. Con la lista cerrada, ArrowDown solo la abre, sin resaltado, y ArrowUp no hace nada. Con la lista abierta, `moveHighlight` mueve el resaltado: se detiene en los dos extremos y nunca da la vuelta; ArrowDown sin resaltado va a la primera opción y ArrowUp sin resaltado sigue sin ninguno.
- Enter siempre hace `preventDefault` y actúa solo sobre la opción resaltada resuelta, con el mismo manejador que un clic en ella: un Customer o "No customer" llama a `onChosen`, cierra la lista y borra el texto; "Create «query»" llama a `onCreate(prefillOf(trimmed))`, cierra la lista y conserva el texto, y un segundo Enter no crea nada más. Sin resaltado resuelto, no hace nada.
- Escape, solo con la lista abierta, hace `preventDefault`, cierra la lista, conserva el texto y borra el resaltado. Con la lista cerrada no se previene, así que le llega al padre. Se maneja una sola vez, en la raíz del componente, así que también funciona desde "Try again": el foco vuelve al campo sin reabrir la lista y sin leer.
- Tab conserva su trabajo normal (pasar al siguiente) y nunca elige, aun con un resaltado.
- Home, End, PageUp y PageDown no se manejan: Home y End siguen moviendo el cursor en el texto.
- No se agrega ninguna regla de abrir o cerrar al ganar o perder el foco: siguen las de la parte 1 para la raíz del componente.
- La tabla de qué tecla o evento abre la lista, la cierra o no hace ninguna de las dos va en el encabezado del componente: abren el foco, el clic, tipear y ArrowDown con la lista cerrada; cierran una elección, Create, Escape con la lista abierta y un blur que sale de la raíz; no hacen ninguna de las dos ArrowUp con la lista cerrada, las flechas con la lista abierta, Enter sin resaltado y Tab dentro de la raíz.

**Con el aviso de falla**
Las teclas funcionan igual en todos los estados, también con "Customers did not load.":
- Las flechas se mueven entre las opciones que existen: "No customer" y, con algo tipeado, "Create «query»".
- Enter no hace nada sobre el aviso.
- Escape cierra el popup y conserva el texto; nunca reintenta la lectura ni descarta el aviso para siempre: al volver a abrir se ve el mismo aviso.
- "Try again" sigue siendo un botón al que se llega con Tab.

**Riesgo conocido: durante la carga**
El teclado alcanza exactamente las opciones que muestra el listbox, en todos los estados, también mientras una lectura está en curso. Con la lectura en vuelo se puede elegir "Create «query»" o "No customer" antes de que llegue un Customer existente con ese nombre. Se acepta: hace falta bajar con la flecha y pulsar Enter sobre una fila que se ve, Create solo abre un formulario y un clic ya permite lo mismo. Si llega un Customer que coincide mientras Create está resaltado, el resaltado sigue en Create.

**Aspecto del resaltado**
La opción con la clase `customer-typeahead__option--active` lleva una superficie de un token existente y una barra de acento a la izquierda como `prt__mark` de `ProductResultsTable` (`--espacio-xs` de ancho, en `--acento`), así que el resaltado nunca depende solo del color: la superficie es `--acento-suave`, el tinte del dibujo en claro y oscuro, y la barra es una sombra interior (`inset`) de `--espacio-xs` en `--acento`, así que la fila no necesita `position: relative`. Ninguna regla de hover ni de `:active` dibuja la barra. No se agrega ningún token, componente ni elemento visual.

- El hover (`--superficie`) se distingue del resaltado por la superficie y por la barra.
- Una fila presionada (`:active`) tiene la misma superficie `--acento-suave` que el resaltado; solo la barra las distingue.
- Con el mouse apoyado sobre la fila resaltada, la regla de hover (`.customer-typeahead__option:hover`, más específica que la del resaltado) pone su superficie `--superficie` en lugar del tinte, aunque el comentario del CSS diga lo contrario; la barra sigue marcando la fila, así que el resaltado se sigue viendo.

Antes de que #1404 monte el typeahead hace falta revisar en un navegador real el teclado (el `keyCode` 229 de Safari, el regreso del foco desde "Try again") y el aspecto del resaltado (contraste y hover sobre la fila resaltada), porque ningún job de CI corre un navegador contra este componente sin ruta y nadie lo vio dibujado todavía.

#### Lectura fallida sin datos (GH-1437)

Con la misma regla que la Sheet: una falla se muestra solo cuando no hay nada para elegir.

- Muestra el mismo aviso de la Customer search: "Customers did not load." con "Try again", con el mismo marcado que la rama de falla de `CustomerSearchSheet.tsx` (`customer-search__failed`, `AvisoAmbar` con el Attention icon y `role="alert"`, y el `Boton` de variante link).
- Reusa `SALES_TEXT.customerSearch`, sin texto, componente, clase ni token nuevos.
- Va en el status block, en el popup, fuera del listbox y arriba de él. Las salidas siguen en el listbox: "No customer" siempre y "Create «query»" cuando hay algo tipeado. Lo tipeado se conserva y el aviso sigue mientras se tipea.
- Es la excepción con nombre del Offline notice (decisión del dueño del 2026-12-08, GH-1013).

#### Try again (GH-1437)

- Desarma la guarda, pone el foco en el campo, la vuelve a armar y lee una sola vez. Así suma exactamente una lectura con el mouse, con el teclado (Tab desde el campo y Enter) y aunque el navegador dispare o no un evento de foco al enfocar.
- El foco queda en el campo: el `onMouseDown` del popup evita que un clic se lo saque.
- Mientras corre, el estado de carga del typeahead (`role="progressbar"`) reemplaza al aviso y lo tipeado se conserva.
- Un éxito muestra las filas o las coincidencias; una segunda falla vuelve a mostrar el mismo aviso, con Try again disponible.
- Nunca termina en un campo en blanco ni en una carga que no termina.

#### Relectura fallida sobre filas ya cargadas (GH-1437)

Conserva las filas tal cual, sin aviso y sin progressbar. Quien vende sigue eligiendo entre lo que ve.

#### Foco de ventana (GH-1437)

- Una referencia "armada" empieza en verdadero.
- Al perder el foco, el campo la fija con `armedAfterBlur({ hasDestination, pageFocused })`: queda armada si el foco va hacia otro elemento o si la página sigue con el foco (`document.hasFocus()`); solo se desarma con una salida sin destino mientras la página perdió el foco, que es salir de la ventana o de la app.
- Al ganar el foco, el campo se vuelve a armar y lee solo si `focusReads({ wasArmed, fromInside, hasOrigin })` lo dice: nunca cuando el foco viene de adentro del componente, y si no, cuando viene de un elemento o la guarda estaba armada.
- Así, salir de la ventana o de la app y volver no suma ninguna lectura ni hace parpadear la lista; mover el foco a otra parte de la app y volver al campo sí lee, y después de volver a la ventana la próxima llegada desde un elemento vuelve a leer.
- Se aparta a propósito del literal "armada = `document.hasFocus()` al perder el foco": en jsdom `hasFocus()` da falso durante todo blur, y un blur hacia un elemento tiene que seguir armado.
- Límite conocido: volver a armarse depende de que el navegador devuelva el foco al campo cuando la ventana lo recupera. Ningún job del CI corre un navegador real, así que hay que volver a verificarlo al montarlo en #1404, junto con el teclado.
- Una ausencia larga es un intercambio aceptado: como volver no lee, las filas pueden quedar viejas hasta que el foco se mueva dentro de la app y vuelva al campo.

#### Estilos (GH-1428 parte 2)

Viven en `web/src/screens/ventas/CustomerTypeahead.css`, que importa el componente, solo con valores de tokens: ningún hex ni px sueltos.

- La raíz (`customer-typeahead__*`) está posicionada para que el popup se ancle al campo.
- El popup es absoluto, debajo del campo, con el ancho completo del campo y por encima del contenido: se apoya sobre el formulario y nunca lo empuja hacia abajo.
- Su superficie, borde, radio y elevación son los tokens del desplegable del Selector en la computadora, así que una lista que se abre debajo de un campo se ve igual en todas partes. No se agrega ningún token.
- El popup es la única zona que se desplaza: altura máxima, `overflow: auto` y `overscroll-behavior: contain`. El status block y el listbox se desplazan juntos, nada queda fijo y desplazarse dentro del popup nunca desplaza la página de atrás.
- El status block lleva espaciado de tokens.
- Todas las opciones comparten un solo diseño: una fila con el ícono primero cuando la opción tiene uno, y después el texto. Una opción de Customer apila el nombre sobre el Phone number y no lleva ícono, igual que en la Sheet. "Create «query»" y "No customer" conservan su ícono y no llevan separador, texto atenuado ni ningún otro elemento nuevo.
- Cada opción mide al menos `--alto-tocable`, con estados hover y `:active` desde tokens. La opción resaltada lleva además `customer-typeahead__option--active` (GH-1429, ver Teclado).
- El nombre, el teléfono y la marca siguen usando las clases `customer-search__*` de la Sheet, así que un Customer se lee igual en los dos lugares.
- Los estilos no cambian ningún comportamiento.

### Create customer (GH-1352, parte 3 de GH-866)

"Create «query»" abre el formulario de Customer nuevo (`CustomerFormCore` en modo 'nuevo', con el estado de `useCustomerFormState`, que el anfitrión llama siempre) apilado sobre la búsqueda, en el nivel 2 de la pila de Sheets (`SheetLevel.Provider value={2}`) y con el marco del anfitrión. Funciona en cualquier ancho. Cada apertura usa un token nuevo y reinicia el formulario con `{ ...prefillOf(query), typeId: '' }`.

**Precarga**
- Lo tipeado pasa a ser el nombre, sin teléfono y sin Customer type elegido.
- Una búsqueda que empieza con `+598` completa el teléfono y bloquea Uruguay como Phone country, sin Customer type elegido.
- Una precarga sola no cuenta como tipeado: el formulario está sin cambios mientras sus valores sean los iniciales, la precarga incluida. Esa marca se calcula solo dentro de `useCustomerFormState`, contra sus valores iniciales, y nunca llega por un callback.

**Teléfono repetido**
- Muestra solo el rechazo que ya existe.
- Después de Close, un Create desde otra búsqueda no muestra ningún rechazo.

**Cruzar 900 px** (desde la parte 4 de GH-871; reemplaza la regla anterior, que conservaba el formulario abierto con lo tipeado)
- Un cruce cierra el formulario y la búsqueda de una sola vez y deja la venta con todas sus líneas, su Customer, su Note y su fecha.
- Lo tipeado en el formulario y no guardado se descarta sin preguntar: nunca aparece "Discard the customer?" ni "Discard the sale?", y si "Discard the customer?" ya estaba en pantalla, se descarta.
- Un guardado que llega después del cruce se ignora, como cualquier guardado tardío.
- La regla completa está en new-sale-register.md, "Cruce de 900 px con un formulario apilado".

**Salir del formulario**
- Sin nada tipeado más allá de la precarga, Close, Escape y el gesto de volver vuelven a la búsqueda sin preguntar, aunque la venta tenga líneas.
- Con algo tipeado más allá de la precarga, los tres preguntan una sola vez "Discard the customer?" (`CUSTOMERS_TEXT.discardTheCustomer`, por `useLeaveQuestion` con `onTop: 'customer'`), con las respuestas de la propia venta:
  - "No, keep entering" deja el formulario como estaba.
  - "Yes, discard it" vuelve a la búsqueda.
  - Las dos conservan todas las líneas.
- Nunca se pregunta "Discard the sale?" por salir del formulario.
- New sale tiene una sola guarda de salida, la del anfitrión: mientras el formulario está abierto su piso es 2 y `sheetDirty` es `creating && form.dirty && !saved`, apagado solo durante el único cierre de un cruce de 900 px (`crossing === null`). El formulario no monta ninguna guarda, confirmación ni `navigate` propios.
- Escape cierra un nivel por toque: en un formulario tipeado pregunta, en uno sin tipear vuelve a la búsqueda, y con la lista del Phone country abierta cierra solo esa lista. Mientras la pregunta está en pantalla, Escape no hace nada.

**Mientras guarda**
- Escape se ignora (una referencia que alimentan los `onSavingChange` del formulario y de Collect). Esa referencia se limpia recién cuando el pedido termina, así que si quien vende sale del formulario durante un guardado, Escape en la búsqueda no hace nada hasta que vuelva la respuesta. Desde la parte 4 de GH-871, cada apertura de Create o de Collect la arranca en falso, y el formulario la escribe solo mientras el token de su apertura es el actual, así que el final de un guardado viejo nunca suelta la retención de uno más nuevo.
- Close y el gesto de volver siguen funcionando siempre, así que una vendedora con mala conexión nunca queda atrapada. Volver durante un guardado no pregunta ni cierra un segundo nivel.
- Un guardado que llega después de salir del formulario (con Close, volver o un cruce de 900 px) se ignora (su token ya no es el actual o el nivel 2 ya no está abierto): el Customer existe pero no queda elegido, nada lo anuncia y una búsqueda lo encuentra. Volver a tipear el mismo teléfono recibe el rechazo de teléfono repetido, así que nunca se crea un duplicado.

**Guardado exitoso**
- El nuevo Customer pasa a ser el de la Sale in progress, con su `customer_type_id`.
- Se cierran el formulario y la búsqueda de una vez (`closeAll` del nivel 1), y se vuelve a la Sheet de New sale con todas sus líneas.
- No pregunta nada y no muestra ningún toast.

### Reglas de construcción
- El nivel de la Sheet sale solo de `SheetLevel`: Close es la entrada `level + 1` y el contenido queda `inert` mientras la entrada `level + 2` está abierta.
- La coincidencia, la resolución de recientes, la lista de filas (`customerRows`), los rangos resaltados y la decisión de estado (`searchView`) viven solo en `web/src/sales/customerSearch.ts`.
- `customerRows` es la única regla que decide las filas, para la Sheet y para el typeahead: con una búsqueda tipeada devuelve todas las coincidencias, sin límite; con la búsqueda vacía devuelve los recientes resueltos, descartando antes del corte los ids sin Customer y limitando después a `recentLimit`. Ningún componente importa `matchCustomers` ni `resolveRecent`.
- Las reglas de la guarda de foco de ventana del typeahead (`armedAfterBlur`, `focusReads`) y las del teclado (`resolveHighlight`, `moveHighlight`, `keyOf`, `optionId`) viven solo en `web/src/sales/customerTypeahead.ts`, junto a `typeaheadOptions`; el componente no las vuelve a implementar.
- Enter y el clic sobre una opción usan el mismo manejador (`activate`), así que nunca difieren.
- La única llamada de relectura en `CustomerTypeahead.tsx` pasa `{ cancelRefetch: false }` y lee solo a través de `saleFormCustomersQuery()`.
- Los textos van en `web/src/copy/sales.ts` (`SALES_TEXT.customerSearch`), en inglés, registrados y medidos, sin palabras de unidad ni de tipo de producto. Entre ellos están "Loading customers", "Customers did not load." y "Try again". El nombre del botón de borrar, "Clear", también sale del Copy module: las dos Sheets reusan la clave `products:searchClear` de la Products search, así que un cambio de ese texto llega también acá.
- El campo de búsqueda de la Sheet y el de "Pick a customer" son `SearchField`: ninguna de las dos escribe CSS que lo seleccione ni una segunda forma de borrar. El espacio alrededor del campo es de cada Sheet.
- GH-1352, GH-1437, la parte 2 de GH-1428, GH-1429 y la parte 4 de GH-871 no agregan ninguna clave al Copy module: la pregunta "Discard the customer?" es `CUSTOMERS_TEXT.discardTheCustomer`, que ya existía, y sus respuestas son las de `leaveQuestion`; el aviso de falla del typeahead reusa `SALES_TEXT.customerSearch`.
- Solo tokens: ningún texto literal ni valor hex en el componente, y ningún hex ni px sueltos en `CustomerTypeahead.css`.
- Las clases propias del typeahead son `customer-typeahead__*`; el nombre, el teléfono, la marca, las filas esqueleto, el aviso de falla y la línea sin coincidencias reusan las `customer-search__*` de la Sheet.
- Los estados de carga y de falla reusan los patrones de fila esqueleto y de aviso que ya existen: ningún elemento visual nuevo.
- `CustomerSearchSheet.tsx` no cambia por el teclado del typeahead.
- Ninguna ruta, constante de build, parámetro, bandera de ventana ni hook `data-*` existe solo para que un test llegue a la pantalla sin terminar.

### Planificado, todavía no en el código

- **Re-pricing note (#1419):** después de un cambio real de Customer que mueve el precio de alguna línea, una línea atenuada `role="status"` bajo la fila de Customer de New sale dirá "Prices for {type} applied" o "List prices applied" (Human Design 1: A), con las reglas de la entrada Re-pricing note del glosario y con `linesRepriced` como único juez. Sirve al trabajo "cuando elegir o cambiar el Customer cambia los precios, quiero una línea corta que me diga qué precios rigen ahora, para saber por qué se movió el total antes de cobrar". Hasta que #1419 se entregue no hay nota, ni prop `repricingNote`, ni textos `pricesForApplied`/`listPricesApplied`.
- **Precio de un Customer con tipo sin resolver (#1402):** que un Customer con tipo, mientras la lectura de Customer types está pendiente o fallida, no tenga total ni Collect. Hasta que #1402 se entregue, `customerViewOf` no mira el estado de esa lectura, así que ese Customer todavía no queda retenido; el anfitrión no está montado, así que ninguna vendedora lo encuentra.

### Fuera de esta parte

- Cualquier ruta o entrada de la Navigation, la verificación en el teléfono y la Design capture: son de la parte flip de GH-496.
- Conectar `recent` con estado `failed`: parte flip de GH-496.
- Un aviso sobre Create mientras la lectura de Customers está fallida.
- Un aviso visible cuando falla la lectura de Customer types.
- Un aviso de "guardado pero no elegido" y un toast tras guardar un Customer nuevo.
- Montar el typeahead, el diseño del registro de New sale en la computadora y qué muestra el campo después de elegir. Todo eso es de la parte del registro (#1404).
- En el teclado del typeahead: dar la vuelta en los extremos, las teclas Home, End y Page, y cualquier regla nueva de abrir o cerrar con el foco.
- Un ícono en las opciones de Customer del typeahead, o cualquier token, componente o elemento visual nuevo.
- Conservar lo tipeado en la búsqueda o en Create customer de una disposición a la otra en un cruce de 900 px, y cualquier aviso sobre ese cierre.

### Estados aprobados sin dibujo

No hay dibujo aprobado para los estados de carga y de falla. El dueño los aprobó tal como se describen arriba el 2026-12-08 (GH-1013), sin pedir un dibujo antes: carga con filas grises del tamaño de una fila de Customer, y falla con el aviso ámbar "Customers did not load." y "Try again" solo como texto debajo. El campo de búsqueda, Create y "No customer" siguen en su lugar. El aviso de falla del typeahead (GH-1437) es el mismo aviso, sin elementos nuevos. Mientras la Sheet y el typeahead no estén montados, un estado que la Design capture no puede tomar se informa como "not compared" y no bloquea. Cuando la parte flip de GH-496 la monte, falta recorrer estos estados en el teléfono y mirar cómo se apilan el banner global sin conexión y este aviso.

Todavía esperan la aprobación del dueño (regla del 2026-12-03), sin dibujo en ningún ancho:

- el formulario de Create customer como Sheet de nivel 2 sobre la búsqueda (el único dibujo, `ClienteNuevo.dc.html`, lo pone en línea y con la paleta vieja);
- la pregunta "Discard the customer?", que reutiliza el patrón de la pregunta de salida de la venta y no agrega ningún elemento;
- el aviso de falla dentro del popup del typeahead (GH-1437): falta que el dueño confirme que la aprobación de GH-1013 para la Sheet cubre también ese lugar, antes de que #1404 monte el typeahead.

### Pendiente de decidir con el dibujo

UI Lead comparó el código con NuevaVentaCliente, sin captura porque la Sheet no estaba montada. Quedan como desvíos que decide el dueño:

- qué muestra una fila: el dibujo lleva una etiqueta de tipo y un ícono de reloj que acá no están, y sus filas miden unos 60 px;
- la primera coincidencia, que el dibujo muestra ya marcada como elegida y acá no se marca (ninguna fila lleva `aria-selected`);
- que Create aparezca con una coincidencia exacta de nombre, caso que el dibujo no muestra.

El aspecto del campo de búsqueda no es un desvío pendiente: lo define shared-controls.md, que gana sobre el dibujo.

El popup del typeahead sí tiene dibujo: `pantallas/NuevaVentaClienteCompu.dc.html` y su versión oscura (filas `NuevaVentaClienteCompu` y `NuevaVentaClienteCompuOscuro` del registro de pantallas). UI Lead lo comparó con el código, sin captura. Sus estilos (GH-1428 parte 2: superficie, filas de opción, hover y press) y el resaltado (GH-1429) llevan estos desvíos, que #1404 le lleva al dueño junto con el aviso de falla antes de montar el typeahead:

1. el resaltado no aparece al llegar: el dueño ya lo decidió (Design 1: A en GH-1429), así que no se vuelve a preguntar;
2. la barra de acento a la izquierda que se suma al resaltado solo de tinte del dibujo;
3. la línea de ayuda del pie ("↑ ↓ para elegir · Enter elige · Esc cierra") no se construye, porque esta parte no agrega texto; sin ella nada en pantalla dice que el teclado funciona;
4. la línea de consecuencia bajo un Customer que coincide queda para #1404;
5. las filas conservan el orden que da `customerRows`, mientras que el dibujo pone "No customer" al final.

## Métricas

- **Elegir un reciente:** un Customer reciente se elige con un toque en su fila, sin tipear. Lo verifica el test "choosing sets the draft customer".
- **Buscar:** unas letras del nombre, con o sin acentos, o unos dígitos del teléfono encuentran al Customer, resaltado. Lo verifica el test de coincidencia sin acentos.
- **Volver a buscar con un toque (parte 5 de GH-1827):** en esta Sheet y en "Pick a customer", un toque en el botón de borrar vacía el campo y deja el foco en él, con la Sheet abierta, 0 Customers elegidos y 0 envíos. Lo verifican `CustomerSearchSheet.test.tsx` y, para "Pick a customer" abierta desde el detalle de una Sale, `VentaDetalle.test.tsx`.
- **Enter en el campo no envía la venta (parte 5 de GH-1827):** Enter en el campo de esta Sheet no envía ni elige nada, y el campo conserva su descripción. Lo verifica `CustomerSearchSheet.test.tsx`.
- **El mismo campo en todas partes (parte 5 de GH-1827):** "Pick a customer" expone un `searchbox` con el nombre "Search" y el placeholder "Phone or name", y ninguna de las dos Sheets dibuja un campo de búsqueda propio. El rol, el nombre y el placeholder los verifica `VentaDetalle.test.tsx`.
- **No perder líneas:** cerrar, volver, Create, No customer y un cruce de 900 px nunca pierden líneas de la Sale in progress. Lo verifican los tests de Close/back y de Create, y `NewSaleSheetHost.crossing.test.tsx` para el cruce.
- **Nunca una lista vacía que parezca "no hay Customers":** mientras carga se ven las filas esqueleto "Loading customers". Con la búsqueda vacía siguen mientras las sugerencias cargan; con una búsqueda tipeada, las coincidencias se muestran aunque las sugerencias sigan cargando. Una nueva apertura vuelve a mostrar las filas esqueleto, nunca la lista vieja. Lo verifican los tests de carga de GH-1013 en `CustomerSearchSheet.test.tsx` y la tabla de `searchView` en `customerSearch.test.ts`.
- **Lectura fallida:** muestra "Customers did not load." con "Try again" y sin la línea de sin coincidencias. El reintento conserva lo tipeado y el foco en el campo, y una segunda falla vuelve a mostrar el aviso. Una relectura fallida sobre datos ya cargados conserva las filas sin aviso, y una falla de sugerencias no muestra filas recientes ni aviso. Lo verifican los tests de falla de GH-1013.
- **Typeahead, reintento (GH-1437):** después de una primera lectura fallida, se ven "Customers did not load." y "Try again", con "No customer" y, si hay algo tipeado, "Create «query»". Un toque en Try again, con el mouse o con el teclado, suma exactamente una lectura, deja el foco en el campo, muestra la carga mientras lee y termina en la lista o en el mismo aviso, nunca en un campo en blanco ni en una carga que no termina. Lo verifica `CustomerTypeahead.test.tsx`.
- **Typeahead, relectura fallida (GH-1437):** una relectura fallida sobre filas cargadas deja las filas tal cual, sin aviso y sin progressbar. Lo verifica `CustomerTypeahead.test.tsx`.
- **Typeahead, foco de ventana (GH-1437):** salir de la ventana (`document.hasFocus` en falso) y volver suma 0 lecturas; ir a otro elemento de la app y volver al campo suma exactamente una, aun con `document.hasFocus` en falso, y después de volver a la ventana la próxima llegada desde un elemento vuelve a leer. Lo verifican `CustomerTypeahead.test.tsx`, `CustomerTypeahead.reads.test.tsx` y la tabla de `armedAfterBlur` y `focusReads` en `customerTypeahead.test.ts`.
- **Typeahead, clases del popup (GH-1428 parte 2):** el popup y cada opción llevan su clase `customer-typeahead__*`, así el popup se apoya sobre el formulario sin empujarlo y se desplaza adentro. Lo verifica una aserción en `CustomerTypeahead.test.tsx`; los tests de lectura y de foco del typeahead siguen en verde sin cambios, lo que muestra que los estilos no cambiaron ningún comportamiento.
- **Typeahead, elegir solo con el teclado (GH-1429):** tipear, bajar con las flechas y Enter elige un Customer; Enter sobre "No customer" llama a `onChosen` y borra el texto, y Enter sobre "Create «query»" llama a `onCreate(prefillOf(trimmed))` y conserva el texto. Lo verifica `CustomerTypeahead.test.tsx`.
- **Typeahead, un resaltado nunca es una elección (GH-1429):** las flechas resaltan sin llamar a `onChosen`; Enter sin resaltado, Enter mientras se compone (`isComposing` o `keyCode` 229) y Enter después de una relectura que dejó afuera al Customer resaltado no eligen nada; el hover no mueve el resaltado. Lo verifica `CustomerTypeahead.test.tsx`.
- **Typeahead, Escape y lecturas (GH-1429):** Escape y las flechas quedan con `defaultPrevented`, Escape conserva el texto y, con la lista cerrada, Escape no se previene; Escape y las flechas suman 0 lecturas. Con una lectura fallida sin datos, ArrowDown llega a "No customer" y Enter lo elige, y Escape desde "Try again" cierra el popup, conserva el texto, devuelve el foco al campo y suma 0 lecturas. Lo verifica `CustomerTypeahead.test.tsx`.
- **Typeahead, resaltado visible y anunciado (GH-1429):** `aria-activedescendant` está solo mientras hay una opción resaltada, y la última llamada a `scrollIntoView` es con `{ block: 'nearest' }`. Lo verifica `CustomerTypeahead.test.tsx`; el aspecto (superficie y barra de acento) se revisa en un navegador real cuando #1404 lo monte.
- **Siempre hay salida:** "No customer" está en los estados cargando, fallida y cargada. Lo verifica su test de GH-1013.
- **Crear sin salir de la venta (GH-1352):** un Customer creado desde la búsqueda queda como el de la venta, que vuelve con todas sus líneas sin ninguna pregunta sobre la venta. Solo un formulario tipeado más allá de la precarga pregunta, una vez, "Discard the customer?", y las dos respuestas conservan las líneas. Lo verifican los tests del anfitrión en `NewSaleSheetHost.create.test.tsx` y `NewSaleSheetHost.leave.test.tsx`, con el arnés `web/src/test/newSaleHost.tsx`:
  - precarga de nombre y de `+598`;
  - teléfono repetido;
  - guardado tipeado con líneas;
  - guardado tardío ignorado, con Close y con el gesto de volver;
  - cierre sin tipear, aun con líneas;
  - pregunta única;
  - Escape por capa, incluido el Selector abierto.
- **Cruce de 900 px con la búsqueda o Create abiertos (parte 4 de GH-871):** la búsqueda y Create customer, sin tipear o tipeado, se cierran en un solo cruce, la profundidad queda en 0, la venta queda intacta y no aparece ninguna pregunta; un guardado de Create cortado por el cruce no elige al Customer cuando llega, y Escape sigue funcionando después. Lo verifica `NewSaleSheetHost.crossing.test.tsx`, bajo `<StrictMode>` y con `renderWithViewport`/`flipViewport`.
- **Una sola regla:** la Sheet y el typeahead muestran las mismas coincidencias en el mismo orden, porque los dos usan `customerRows`. Los tests de `CustomerSearchSheet` siguen en verde tras la extracción, y los tests unitarios de `customerRows` están en `customerSearch.test.ts`.
- **Duplicados y tiempo:** no debería aparecer un mismo Customer registrado dos veces, y se apunta a una Sale registrada en menos de un minuto, en el teléfono y en la computadora, también eligiendo el Customer solo con el teclado.
