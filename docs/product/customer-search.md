# Customer search

## Jobs

- **Cuando** registro una venta para alguien que acaba de hacer un pedido, **quiero** elegirlo entre las personas a las que les vendí más recientemente, o encontrarlo tipeando unas letras de su nombre o de su teléfono, **para** que la venta caiga en la cuenta correcta en un par de toques y una misma persona nunca pase a ser dos Customers.
- **Cuando** abro la búsqueda de cliente mientras registro una venta en el teléfono y la lista todavía no está, **quiero** ver que sigue cargando, o que falló con una forma de reintentar, **para** elegir entre esperar, reintentar o registrar la venta sin cliente. Nunca debería tomar una lista que falta como si el cliente que busco no existiera.
- **Cuando** entrego un pedido y lo registro en la computadora, **quiero** encontrar al Customer tipeando parte de su nombre o de su Phone number, o elegir a una de las personas a las que les vendí más recientemente, sin salir de la venta, **para** que la venta vaya a la persona correcta y la siga registrando en menos de un minuto.
- **Cuando** registro una venta para alguien que todavía no es un Customer, **quiero** crearlo desde la búsqueda de cliente sin salir de la venta, **para** terminarla de una sola vez sin volver a cargarla. (GH-1352, parte 3 de GH-866: la sirve Create customer cableado en el Anfitrión de New sale, con una sola guarda de salida. Afina el primer trabajo de BRIEF, una venta registrada desde el teléfono en menos de un minuto; no es un trabajo nuevo.)
- **Cuando** estoy eligiendo el cliente de una venta y la lista no carga, o vuelvo de mirar el pedido en otra ventana o app, **quiero** un toque para reintentar y que las filas que ya veo se queden donde están, **para** elegir al Customer correcto sin empezar la búsqueda de nuevo. (GH-1437, parte del Customer typeahead: sin estas guardas, el typeahead sería un paso atrás respecto de la Sheet.)

## Qué es

La Sheet de New sale con la que se elige el Customer de la Sale in progress. Hay tres formas de usarla:

- elegir entre los Customers a los que se les vendió más recientemente;
- buscar tipeando parte del nombre o del Phone number, sin importar acentos ni mayúsculas;
- salir creando un Customer nuevo con lo tipeado, o siguiendo sin Customer.

La misma elección tendrá una segunda forma para la computadora, el Customer typeahead (parte #1421): un combobox que se queda en su lugar dentro del formulario, sin abrir una Sheet. Los dos sacan sus filas de una sola regla, `customerRows`, así que nunca difieren en quién coincide ni en qué orden (GH-871 parte 2).

Estado actual (GH-865 parte 2, GH-1013 y GH-1352): el componente `web/src/screens/ventas/CustomerSearchSheet.tsx` existe, con sus estados de carga y de falla. Desde GH-1352 el Anfitrión de New sale (`NewSaleSheetHost.tsx`) lo monta en lugar de `NuevaVentaCliente`, junto con Create customer. `NuevaVentaCliente` sigue existiendo porque `NuevaVenta.tsx` todavía lo usa. Ninguna ruta ni entrada de la Navigation monta ese anfitrión hasta la parte flip de GH-496. Por eso la búsqueda no tiene imagen de pantalla ni fila en el registro de pantallas. Tampoco está en `WalkState` ni en `scripts/design/screens.json`, así que el chequeo Mobile no la visita (excepción del §10 para una Sheet sin montar). La parte flip de GH-496 agrega ambos y quita las entradas de `web/scripts/docs/front-exclude.json` (el anfitrión, `CustomerSearchSheet.tsx` y `useNewSaleReads.ts`).

Estado del typeahead (GH-871 parte 2, #1432 y GH-1437):

- GH-871 parte 2 entregó la regla compartida `customerRows`, la lectura compartida `saleFormCustomersQuery` y las reglas puras del teclado en `web/src/sales/customerTypeahead.ts`.
- #1432 (parte 1 de GH-1428) crea el componente `web/src/screens/ventas/CustomerTypeahead.tsx`, con:
  - sus lecturas al ganar el foco;
  - los estados cargando, recientes, sin coincidencias y cargado;
  - las filas y la elección con un clic.
- GH-1437 le suma la lectura fallida con "Try again" y la guarda de foco de ventana, con sus dos reglas puras `armedAfterBlur` y `focusReads` en `web/src/sales/customerTypeahead.ts`.

El componente queda en `web/scripts/docs/front-exclude.json` (D-62e6dc23) y ningún módulo lo importa hasta la parte del registro (#1404). El teclado de la lista (flechas, Enter, Escape, `aria-activedescendant`) es una parte posterior.

Excepción del §10.4: en el celular la Sheet es una hoja inferior de hasta 88 % del alto y 480 px de ancho, con esquinas superiores redondeadas, agarradera y fondo atenuado, como el dibujo NuevaVentaCliente y como "Elegir cliente", no una hoja a pantalla completa; la parte flip de GH-496 decide si pasa a pantalla completa. Es un diálogo modal con nombre accesible "Choose a customer". La Sheet no tiene acción primaria fija (§10.4): elegir es tocar una fila, y "No customer" va al final de la lista que se desplaza, como lo ubica el dibujo. Con una búsqueda tipeada, las coincidencias van primero y sin título, "Create «query»" va debajo y no se muestra el bloque de Recientes (desvío 1 del dibujo, aceptado por el dueño: gana lo escrito en el PRD, que además evita duplicar Customers).

## Comportamiento

### Regla compartida de filas
- `customerRows({ customers, recent, query, recentLimit })` en `web/src/sales/customerSearch.ts` devuelve las filas de Customers. Con una búsqueda tipeada, devuelve las coincidencias. Si no, devuelve los Customers recientes resueltos, hasta `recentLimit`. Sigue a `searchView`.
- La Sheet la llama con `RECENT_ROWS` (3). Ningún componente filtra ni ordena Customers por su cuenta; el typeahead usa la misma regla.
- Extraerla no cambió nada de lo que hace la Sheet.

### Encabezado

Título "Customer", con el botón de ícono "Close". Nombre de la Sheet: "Choose a customer". Ayuda: "Search by name or phone, with or without accents.", debajo del campo y asociada a él.

### Campo de búsqueda

- Tiene el foco al abrirse. Su nombre accesible es "Search customers".
- Es `type=search`, con `autocomplete=off`, `enterkeyhint=search`, sin `inputmode` y con letra de al menos 16 px.
- La tecla de búsqueda solo cierra el teclado en pantalla: nunca elige a nadie, nunca llama a `onChoose` y nunca envía un formulario.
- Está en su lugar en todos los estados: cargando, fallida y cargada.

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
- Escape es del padre: ni esta Sheet ni la pila de Sheets lo escuchan. Desde GH-1352, el Anfitrión de New sale tiene un solo listener de Escape que cede ante un `defaultPrevented` (el Selector reclama el suyo) y cierra un nivel por toque: en la búsqueda, vuelve a la Sheet de New sale.
- Cada apertura vuelve a leer los Customers (`keys.saleFormCustomers()`, `gcTime` 0, `staleTime` Infinity, `refetchOnMount` true). No se vuelven a leer al recuperar el foco, al reconectar ni cuando se invalida 'customers'. Solo "Try again" los vuelve a pedir dentro de una apertura.

### Customer typeahead: lectura fallida y foco de ventana (GH-1437)

El typeahead (`CustomerTypeahead.tsx`, de #1432) lee los Customers (`refetch({ cancelRefetch: false })`) cuando su campo gana el foco desde afuera del componente. Esta parte le agrega dos guardas, con la misma regla que la Sheet: una falla se muestra solo cuando no hay nada para elegir.

**Lectura fallida sin datos**

- Muestra el mismo aviso de la Customer search: "Customers did not load." con "Try again", con el mismo marcado que la rama de falla de `CustomerSearchSheet.tsx` (`customer-search__failed`, `AvisoAmbar` con el Attention icon y `role="alert"`, y el `Boton` de variante link).
- Reusa `SALES_TEXT.customerSearch`, sin texto, componente, clase ni token nuevos.
- Va dentro de la lista desplegable, arriba de las opciones, en el lugar de las filas. Las salidas siguen debajo: "No customer" siempre y "Create «query»" cuando hay algo tipeado. Lo tipeado se conserva y el aviso sigue mientras se tipea.
- Es la excepción con nombre del Offline notice (decisión del dueño del 2026-12-08, GH-1013).

**Try again**

- Desarma la guarda, pone el foco en el campo, la vuelve a armar y lee una sola vez. Así suma exactamente una lectura con el mouse, con el teclado (Tab desde el campo y Enter) y aunque el navegador dispare o no un evento de foco al enfocar.
- El foco queda en el campo: el `onMouseDown` de la lista evita que un clic se lo saque.
- Mientras corre, el estado de carga del typeahead (`role="progressbar"`) reemplaza al aviso y lo tipeado se conserva.
- Un éxito muestra las filas o las coincidencias; una segunda falla vuelve a mostrar el mismo aviso, con Try again disponible.
- Nunca termina en un campo en blanco ni en una carga que no termina.

**Relectura fallida sobre filas ya cargadas**

Conserva las filas tal cual, sin aviso y sin progressbar. Quien vende sigue eligiendo entre lo que ve.

**Foco de ventana**

- Una referencia "armada" empieza en verdadero.
- Al perder el foco, el campo la fija con `armedAfterBlur({ hasDestination, pageFocused })`: queda armada si el foco va hacia otro elemento o si la página sigue con el foco (`document.hasFocus()`); solo se desarma con una salida sin destino mientras la página perdió el foco, que es salir de la ventana o de la app.
- Al ganar el foco, el campo se vuelve a armar y lee solo si `focusReads({ wasArmed, fromInside, hasOrigin })` lo dice: nunca cuando el foco viene de adentro del componente, y si no, cuando viene de un elemento o la guarda estaba armada.
- Así, salir de la ventana o de la app y volver no suma ninguna lectura ni hace parpadear la lista; mover el foco a otra parte de la app y volver al campo sí lee, y después de volver a la ventana la próxima llegada desde un elemento vuelve a leer.
- Se aparta a propósito del literal "armada = `document.hasFocus()` al perder el foco": en jsdom `hasFocus()` da falso durante todo blur, y un blur hacia un elemento tiene que seguir armado.
- Límite conocido: volver a armarse depende de que el navegador devuelva el foco al campo cuando la ventana lo recupera. Ningún job del CI corre un navegador real, así que hay que volver a verificarlo al montarlo en #1404.
- Una ausencia larga es un intercambio aceptado: como volver no lee, las filas pueden quedar viejas hasta que el foco se mueva dentro de la app y vuelva al campo.

La decisión de qué se muestra sigue siendo solo de `searchView`. El componente no tiene una regla de estado propia.

### Create customer (GH-1352, parte 3 de GH-866)

"Create «query»" abre el formulario de Customer nuevo (`CustomerFormCore` en modo 'nuevo', con el estado de `useCustomerFormState`, que el anfitrión llama siempre) apilado sobre la búsqueda, en el nivel 2 de la pila de Sheets (`SheetLevel.Provider value={2}`) y con el marco del anfitrión. Funciona en cualquier ancho. Cada apertura usa un token nuevo y reinicia el formulario con `{ ...prefillOf(query), typeId: '' }`.

**Precarga**
- Lo tipeado pasa a ser el nombre, sin teléfono y sin Customer type elegido.
- Una búsqueda que empieza con `+598` completa el teléfono y bloquea Uruguay como Phone country, sin Customer type elegido.
- Una precarga sola no cuenta como tipeado: el formulario está sin cambios mientras sus valores sean los iniciales, la precarga incluida. Esa marca se calcula solo dentro de `useCustomerFormState`, contra sus valores iniciales, y nunca llega por un callback.

**Teléfono repetido**
- Muestra solo el rechazo que ya existe.
- Después de Close, un Create desde otra búsqueda no muestra ningún rechazo.

**Cruzar 900 px**
- Lo tipeado en el formulario y las líneas de la venta se conservan.

**Salir del formulario**
- Sin nada tipeado más allá de la precarga, Close, Escape y el gesto de volver vuelven a la búsqueda sin preguntar, aunque la venta tenga líneas.
- Con algo tipeado más allá de la precarga, los tres preguntan una sola vez "Discard the customer?" (`CUSTOMERS_TEXT.discardTheCustomer`, por `useLeaveQuestion` con `onTop: 'customer'`), con las respuestas de la propia venta:
  - "No, keep entering" deja el formulario como estaba.
  - "Yes, discard it" vuelve a la búsqueda.
  - Las dos conservan todas las líneas.
- Nunca se pregunta "Discard the sale?" por salir del formulario.
- New sale tiene una sola guarda de salida, la del anfitrión: mientras el formulario está abierto su piso es 2 y `sheetDirty` es `creating && form.dirty && !saved`. El formulario no monta ninguna guarda, confirmación ni `navigate` propios.
- Escape cierra un nivel por toque: en un formulario tipeado pregunta, en uno sin tipear vuelve a la búsqueda, y con la lista del Phone country abierta cierra solo esa lista. Mientras la pregunta está en pantalla, Escape no hace nada.

**Mientras guarda**
- Escape se ignora (una referencia que alimentan los `onSavingChange` del formulario y de Collect). Esa referencia se limpia recién cuando el pedido termina, así que si quien vende sale del formulario durante un guardado, Escape en la búsqueda no hace nada hasta que vuelva la respuesta.
- Close y el gesto de volver siguen funcionando siempre, así que una vendedora con mala conexión nunca queda atrapada. Volver durante un guardado no pregunta ni cierra un segundo nivel.
- Un guardado que llega después de salir del formulario se ignora (su token ya no es el actual o el nivel 2 ya no está abierto): el Customer existe pero no queda elegido, nada lo anuncia y una búsqueda lo encuentra. Volver a tipear el mismo teléfono recibe el rechazo de teléfono repetido, así que nunca se crea un duplicado.

**Guardado exitoso**
- El nuevo Customer pasa a ser el de la Sale in progress, con su `customer_type_id`.
- Se cierran el formulario y la búsqueda de una vez (`closeAll` del nivel 1), y se vuelve a la Sheet de New sale con todas sus líneas.
- No pregunta nada y no muestra ningún toast.

### Reglas de construcción
- El nivel de la Sheet sale solo de `SheetLevel`: Close es la entrada `level + 1` y el contenido queda `inert` mientras la entrada `level + 2` está abierta.
- La coincidencia, la resolución de recientes, la lista de filas (`customerRows`), los rangos resaltados y la decisión de estado (`searchView`) viven solo en `web/src/sales/customerSearch.ts`.
- `customerRows` es la única regla que decide las filas, para la Sheet y para el typeahead: con una búsqueda tipeada devuelve todas las coincidencias, sin límite; con la búsqueda vacía devuelve los recientes resueltos, descartando antes del corte los ids sin Customer y limitando después a `recentLimit`. Ningún componente importa `matchCustomers` ni `resolveRecent`.
- Las reglas de la guarda de foco de ventana del typeahead (`armedAfterBlur`, `focusReads`) viven solo en `web/src/sales/customerTypeahead.ts`, junto a `typeaheadOptions`.
- Los textos van en `web/src/copy/sales.ts` (`SALES_TEXT.customerSearch`), en inglés, registrados y medidos, sin palabras de unidad ni de tipo de producto. Entre ellos están "Loading customers", "Customers did not load." y "Try again".
- GH-1352 y GH-1437 no agregan ninguna clave al Copy module: la pregunta "Discard the customer?" es `CUSTOMERS_TEXT.discardTheCustomer`, que ya existía, y sus respuestas son las de `leaveQuestion`; el aviso de falla del typeahead reusa `SALES_TEXT.customerSearch`.
- Solo tokens: ningún texto literal ni valor hex en el componente.
- Los estados de carga y de falla reusan los patrones de fila esqueleto y de aviso que ya existen: ningún elemento visual nuevo.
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
- El teclado del typeahead (flechas, Enter, Escape) y qué hacen Enter y Escape mientras se muestra el aviso de falla: parte posterior.

### Estados aprobados sin dibujo

No hay dibujo aprobado para los estados de carga y de falla. El dueño los aprobó tal como se describen arriba el 2026-12-08 (GH-1013), sin pedir un dibujo antes: carga con filas grises del tamaño de una fila de Customer, y falla con el aviso ámbar "Customers did not load." y "Try again" solo como texto debajo. El campo de búsqueda, Create y "No customer" siguen en su lugar. El aviso de falla del typeahead (GH-1437) es el mismo aviso, sin elementos nuevos. Mientras la Sheet y el typeahead no estén montados, un estado que la Design capture no puede tomar se informa como "not compared" y no bloquea. Cuando la parte flip de GH-496 la monte, falta recorrer estos estados en el teléfono y mirar cómo se apilan el banner global sin conexión y este aviso.

Todavía esperan la aprobación del dueño (regla del 2026-12-03), sin dibujo en ningún ancho:

- el formulario de Create customer como Sheet de nivel 2 sobre la búsqueda (el único dibujo, `ClienteNuevo.dc.html`, lo pone en línea y con la paleta vieja);
- la pregunta "Discard the customer?", que reutiliza el patrón de la pregunta de salida de la venta y no agrega ningún elemento;
- el aviso de falla dentro de la lista del typeahead (GH-1437): falta que el dueño confirme que la aprobación de GH-1013 para la Sheet cubre también ese lugar, antes de que #1404 monte el typeahead.

### Pendiente de decidir con el dibujo

UI Lead comparó el código con NuevaVentaCliente, sin captura porque la Sheet no está montada. Quedan como desvíos que decide el dueño:

- qué muestra una fila: el dibujo lleva una etiqueta de tipo y un ícono de reloj que acá no están, y sus filas miden unos 60 px;
- la primera coincidencia, que el dibujo muestra ya marcada como elegida y acá no se marca (ninguna fila lleva `aria-selected`);
- que Create aparezca con una coincidencia exacta de nombre, caso que el dibujo no muestra.

## Métricas

- **Elegir un reciente:** un Customer reciente se elige con un toque en su fila, sin tipear. Lo verifica el test "choosing sets the draft customer".
- **Buscar:** unas letras del nombre, con o sin acentos, o unos dígitos del teléfono encuentran al Customer, resaltado. Lo verifica el test de coincidencia sin acentos.
- **No perder líneas:** cerrar, volver, Create y No customer nunca pierden líneas de la Sale in progress. Lo verifican los tests de Close/back y de Create.
- **Nunca una lista vacía que parezca "no hay Customers":** mientras carga se ven las filas esqueleto "Loading customers". Con la búsqueda vacía siguen mientras las sugerencias cargan; con una búsqueda tipeada, las coincidencias se muestran aunque las sugerencias sigan cargando. Una nueva apertura vuelve a mostrar las filas esqueleto, nunca la lista vieja. Lo verifican los tests de carga de GH-1013 en `CustomerSearchSheet.test.tsx` y la tabla de `searchView` en `customerSearch.test.ts`.
- **Lectura fallida:** muestra "Customers did not load." con "Try again" y sin la línea de sin coincidencias. El reintento conserva lo tipeado y el foco en el campo, y una segunda falla vuelve a mostrar el aviso. Una relectura fallida sobre datos ya cargados conserva las filas sin aviso, y una falla de sugerencias no muestra filas recientes ni aviso. Lo verifican los tests de falla de GH-1013.
- **Typeahead, reintento (GH-1437):** después de una primera lectura fallida, se ven "Customers did not load." y "Try again", con "No customer" y, si hay algo tipeado, "Create «query»". Un toque en Try again, con el mouse o con el teclado, suma exactamente una lectura, deja el foco en el campo, muestra la carga mientras lee y termina en la lista o en el mismo aviso, nunca en un campo en blanco ni en una carga que no termina. Lo verifica `CustomerTypeahead.test.tsx`.
- **Typeahead, relectura fallida (GH-1437):** una relectura fallida sobre filas cargadas deja las filas tal cual, sin aviso y sin progressbar. Lo verifica `CustomerTypeahead.test.tsx`.
- **Typeahead, foco de ventana (GH-1437):** salir de la ventana (`document.hasFocus` en falso) y volver suma 0 lecturas; ir a otro elemento de la app y volver al campo suma exactamente una, aun con `document.hasFocus` en falso, y después de volver a la ventana la próxima llegada desde un elemento vuelve a leer. Lo verifican `CustomerTypeahead.test.tsx`, `CustomerTypeahead.reads.test.tsx` y la tabla de `armedAfterBlur` y `focusReads` en `customerTypeahead.test.ts`.
- **Siempre hay salida:** "No customer" está en los estados cargando, fallida y cargada. Lo verifica su test de GH-1013.
- **Crear sin salir de la venta (GH-1352):** un Customer creado desde la búsqueda queda como el de la venta, que vuelve con todas sus líneas sin ninguna pregunta sobre la venta. Solo un formulario tipeado más allá de la precarga pregunta, una vez, "Discard the customer?", y las dos respuestas conservan las líneas. Lo verifican los tests del anfitrión en `NewSaleSheetHost.create.test.tsx` y `NewSaleSheetHost.leave.test.tsx`, con el arnés `web/src/test/newSaleHost.tsx`:
  - precarga de nombre y de `+598`;
  - teléfono repetido;
  - guardado tipeado con líneas;
  - guardado tardío ignorado, con Close y con el gesto de volver;
  - cierre sin tipear, aun con líneas;
  - pregunta única;
  - Escape por capa, incluido el Selector abierto;
  - cruce de 900 px.
- **Una sola regla:** la Sheet y el typeahead muestran las mismas coincidencias en el mismo orden, porque los dos usan `customerRows`. Los tests de `CustomerSearchSheet` siguen en verde tras la extracción, y los tests unitarios de `customerRows` están en `customerSearch.test.ts`.
- **Duplicados y tiempo:** cuando la Sheet y el typeahead estén montados, no debería aparecer un mismo Customer registrado dos veces, y se apunta a una Sale registrada en menos de un minuto, en el teléfono y en la computadora.
