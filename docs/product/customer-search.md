# Customer search

## Jobs

- **Cuando** registro una venta para alguien que acaba de hacer un pedido, **quiero** elegirlo entre las personas a las que les vendí más recientemente, o encontrarlo tipeando unas letras de su nombre o de su teléfono, **para** que la venta caiga en la cuenta correcta en un par de toques y una misma persona nunca pase a ser dos Customers.
- **Cuando** abro la búsqueda de cliente mientras registro una venta en el teléfono y la lista todavía no está, **quiero** ver que sigue cargando, o que falló con una forma de reintentar, **para** elegir entre esperar, reintentar o registrar la venta sin cliente. Nunca debería tomar una lista que falta como si el cliente que busco no existiera.
- **Cuando** registro una venta para alguien que todavía no es un Customer, **quiero** crearlo desde la búsqueda de cliente sin salir de la venta, **para** terminarla de una sola vez sin volver a cargarla. **Cuando** elegir o cambiar el Customer cambia los precios, **quiero** una línea corta que me diga qué precios rigen ahora, **para** saber por qué se movió el total antes de cobrar. (Parte 3 de GH-866: la sirven Create customer cableado en el Anfitrión de New sale, con una sola guarda de salida, y la Re-pricing note. Afina el primer trabajo de BRIEF, una venta registrada desde el teléfono en menos de un minuto; no es un trabajo nuevo).

## Qué es

La Sheet de New sale con la que se elige el Customer de la Sale in progress. Hay tres formas de usarla:

- elegir entre los Customers a los que se les vendió más recientemente;
- buscar tipeando parte del nombre o del Phone number, sin importar acentos ni mayúsculas;
- salir creando un Customer nuevo con lo tipeado, o siguiendo sin Customer.

Estado actual (GH-865 parte 2, GH-1013 y parte 3 de GH-866): el componente `web/src/screens/ventas/CustomerSearchSheet.tsx` existe, con sus estados de carga y de falla. Desde la parte 3 de GH-866, el Anfitrión de New sale (`NewSaleSheetHost.tsx`) lo monta en lugar de `NuevaVentaCliente`, junto con Create customer y la Re-pricing note. Ninguna ruta ni entrada de la Navigation monta ese anfitrión hasta la parte flip de GH-496. Por eso la búsqueda no tiene imagen de pantalla ni fila en el registro de pantallas. Tampoco está en `WalkState` ni en `scripts/design/screens.json`, así que el chequeo Mobile no la visita (excepción del §10 para una Sheet sin montar): la parte flip de GH-496 agrega ambos y quita las entradas de `web/scripts/docs/front-exclude.json`.

Excepción del §10.4: en el celular, la Sheet es una hoja inferior de hasta 88 % del alto y 480 px de ancho, con esquinas superiores redondeadas, agarradera y fondo atenuado, como el dibujo NuevaVentaCliente y como "Elegir cliente"; no es una hoja a pantalla completa. La parte flip de GH-496 decide si pasa a pantalla completa. Es un diálogo modal con nombre accesible "Choose a customer". La Sheet no tiene acción primaria fija (§10.4): elegir es tocar una fila, y "No customer" va al final de la lista que se desplaza, donde lo ubica el dibujo. Con una búsqueda tipeada, las coincidencias van primero y sin título, "Create «query»" va debajo y no se muestra el bloque de Recientes. Es el desvío 1 del dibujo, aceptado por el dueño: gana lo escrito en el PRD, que además evita duplicar Customers.

## Comportamiento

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
- **Falla la lectura de sugerencias:** el padre pasa `recent` con estado `failed`, que cuenta como listo y sin ids. No hay filas recientes, ni aviso, ni reintento: con la búsqueda vacía, se ve como si no hubiera Customers recientes. Desde la parte 3 de GH-866, el Anfitrión de New sale pasa solo `loading` (mientras los ids son `null`) o `ready`; `failed` lo conecta la parte flip de GH-496.
- **Hay una Sheet abierta encima** (por ejemplo, el formulario de Create): todo el contenido queda `inert` y lo tipeado se conserva. Al cerrarse, el foco vuelve al campo de búsqueda.

### Vida de la Sheet

- El padre la monta solo mientras existe su entrada del historial.
- Lo que recibe de las sugerencias es `recent`: `{ status: 'loading' | 'ready' | 'failed', ids }`, con los ids de los más recientes primero. El Anfitrión de New sale los toma de `recentCustomerIds` de `useNewSaleReads`, que sale de la misma llamada a `useSaleSuggestions`.
- Elegir una fila hace que el anfitrión ponga ese Customer en la Sale in progress y cierre la Sheet. "No customer" deja la venta sin Customer y cierra la Sheet.
- Lo tipeado sobrevive a Create y vuelve vacío en la próxima apertura.
- Un Customer guardado desde Create aparece recién en la próxima apertura, así que el anfitrión lo elige y cierra la Sheet (ver Create customer).
- Cerrar, volver, Create y No customer nunca pierden las líneas de la Sale in progress.
- Escape es del padre: ni esta Sheet ni la pila de Sheets lo escuchan. Desde la parte 3 de GH-866, el Anfitrión de New sale lo conecta al mismo cierre que Close: en la búsqueda, vuelve a la Sheet de New sale.
- Cada apertura vuelve a leer los Customers (`keys.saleFormCustomers()`, `gcTime` 0, `staleTime` Infinity, `refetchOnMount` true). No se vuelven a leer al recuperar el foco, al reconectar ni cuando se invalida 'customers'. Solo "Try again" los vuelve a pedir dentro de una apertura.

### Create customer (parte 3 de GH-866)

"Create «query»" abre el formulario de Customer nuevo (`CustomerFormCore` en modo 'nuevo', con el estado de `useCustomerFormState`) apilado sobre la búsqueda, en el nivel 2 de la pila de Sheets y con el marco del anfitrión. Funciona en cualquier ancho.

**Precarga**
- Lo tipeado pasa a ser el nombre.
- Una búsqueda que empieza con `+598` completa el teléfono y bloquea Uruguay como Phone country.
- Una precarga sola no cuenta como tipeado: el formulario está sin cambios mientras sus valores sean los iniciales, la precarga incluida. Esa marca se calcula solo dentro de `useCustomerFormState`, contra sus valores iniciales, y nunca llega por un callback.

**Teléfono repetido**
- Muestra solo el rechazo que ya existe.
- Después de Close, un Create desde otra búsqueda no muestra ningún rechazo.

**Cruzar 900 px**
- Lo tipeado en el formulario y las líneas de la venta se conservan.

**Salir del formulario**
- Sin nada tipeado más allá de la precarga, Close, Escape y el gesto de volver vuelven a la búsqueda sin preguntar, aunque la venta tenga líneas.
- Con algo tipeado más allá de la precarga, los tres preguntan una sola vez "Discard the customer?", con las respuestas de la propia venta:
  - "No, keep entering" deja el formulario como estaba.
  - "Yes, discard it" vuelve a la búsqueda.
  - Las dos conservan todas las líneas.
- Nunca se pregunta "Discard the sale?" por salir del formulario.
- New sale tiene una sola guarda de salida, la del anfitrión. El formulario no monta ninguna guarda, confirmación ni `navigate` propios.

**Mientras guarda**
- Escape se ignora.
- Close y el gesto de volver siguen funcionando siempre, así que una vendedora con mala conexión nunca queda atrapada.
- Un guardado que llega después de salir del formulario se ignora: el Customer existe pero no queda elegido, nada lo anuncia y una búsqueda lo encuentra. Volver a tipear el mismo teléfono recibe el rechazo de teléfono repetido, así que nunca se crea un duplicado.

**Guardado exitoso**
- El nuevo Customer pasa a ser el de la Sale in progress, con su Customer type.
- Se cierran el formulario y la búsqueda, y se vuelve a la Sheet de New sale con todas sus líneas, Gifts y Special prices incluidos.
- No pregunta nada y no muestra ningún toast.

**Lectura fallida de Customer types**
- Si la lectura de Customer types falló, no hay ningún elemento nuevo. Se mantiene lo que ya existe: sin total y sin Collect.
- El banner global "You're offline" cubre una falla de red.

### Después de elegir: precio y Re-pricing note (parte 3 de GH-866)

- `customerViewOf(customerId, chosen, types)`, en `web/src/sales/newSaleView.ts`, decide la `CustomerView` del Customer elegido:
  - `typePending`: el Customer tiene un tipo y la lectura de Customer types está pendiente.
  - `failed`: esa lectura falló o no lista el tipo.
  - `known`: el nombre del tipo ya se resolvió. Un Customer sin tipo es `known` en el acto.
  Así, un Customer con tipo nunca se cotiza a List price, y mientras está pendiente o fallido no hay total ni Collect.
- Después de un cambio real de Customer (otro id, o sacarlo cuando había uno), la Sheet de New sale muestra, bajo la fila de Customer, la Re-pricing note: una sola línea atenuada `role="status"`, "Prices for {type} applied" o "List prices applied". Sigue el dibujo Human Design 1: A.
- Las reglas de la nota están en el glosario (Re-pricing note):
  - Cada cambio decide de nuevo, y mientras se espera no hay nota.
  - Un cambio que no mueve ningún precio quita la anterior.
  - Una edición de línea durante la espera cancela la decisión.
  - Ya mostrada, la nota ignora las ediciones de línea.
  - No hay nota con el Customer anterior pendiente ni con Customer types desactivado.
  - "No customer", después de un Customer con tipo, dice "List prices applied" cuando algún precio se movió.
  - La nota vive solo mientras New sale está abierta; abrir o cerrar Collect no la cambia.
- Si algún precio se movió lo decide solo `linesRepriced` de `web/src/sales/pricing.ts`, nunca la pantalla.
- Un cambio de Customer conserva los Special prices y los Gifts.

### Reglas de construcción

- El nivel de la Sheet sale solo de `SheetLevel`: Close es la entrada `level + 1`, y el contenido queda `inert` mientras la entrada `level + 2` está abierta.
- La coincidencia, la resolución de recientes, los rangos resaltados y la decisión de estado (`searchView`) viven solo en `web/src/sales/customerSearch.ts`.
- Los textos van en `web/src/copy/sales.ts` (`SALES_TEXT.customerSearch`), en inglés, registrados y medidos, sin palabras de unidad ni de tipo de producto. Entre ellos están "Loading customers", "Customers did not load." y "Try again".
- Los textos de la parte 3 de GH-866 son:
  - `SALES_TEXT.newSale.pricesForApplied(type)`: "Prices for {type} applied", con BASELINE_ARGS `['Regulars']`;
  - `SALES_TEXT.newSale.listPricesApplied`: "List prices applied";
  - la pregunta "Discard the customer?". Sus respuestas reutilizan las de `leaveQuestion`.
  Cada uno tiene su entrada en `en.baseline.json` y en copyLimits.
- Solo tokens: ningún texto literal ni valor hex en el componente.
- Los estados de carga y de falla reusan los patrones de fila esqueleto y de aviso que ya existen: ningún elemento visual nuevo.
- Ninguna ruta, constante de build, parámetro, bandera de ventana ni hook `data-*` existe solo para que un test llegue a la pantalla sin terminar.

### Fuera de esta parte

- Cualquier ruta o entrada de la Navigation, y la verificación en el teléfono: son de la parte flip de GH-496.
- Conectar `recent` con estado `failed`: parte flip de GH-496.
- Un aviso sobre Create mientras la lectura de Customers está fallida.
- Un aviso visible cuando falla la lectura de Customer types.
- Un aviso de "guardado pero no elegido" y un toast tras guardar un Customer nuevo.

### Estados aprobados sin dibujo

No hay dibujo aprobado para los estados de carga y de falla. El dueño los aprobó tal como se describen arriba el 2026-12-08 (GH-1013), sin pedir un dibujo antes: carga con filas grises del tamaño de una fila de Customer, y falla con el aviso ámbar "Customers did not load." y "Try again" solo como texto debajo. El campo de búsqueda, Create y "No customer" siguen en su lugar. Mientras la Sheet no esté montada, un estado que la Design capture no puede tomar se informa como "not compared" y no bloquea. Cuando la parte flip de GH-496 la monte, falta recorrer estos estados en el teléfono y mirar cómo se apilan el banner global sin conexión y este aviso.

La pregunta "Discard the customer?" tampoco tiene dibujo aprobado. Reutiliza el patrón de la pregunta de salida de la venta y no agrega ningún elemento.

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
- **Siempre hay salida:** "No customer" está en los estados cargando, fallida y cargada. Lo verifica su test de GH-1013.
- **Crear sin salir de la venta (parte 3 de GH-866):** un Customer creado desde la búsqueda queda como el de la venta, que vuelve con todas sus líneas (Gifts y Special prices incluidos) sin ninguna pregunta sobre la venta. Solo un formulario tipeado más allá de la precarga pregunta, una vez, "Discard the customer?", y las dos respuestas conservan las líneas. Lo verifican los tests del anfitrión en `NewSaleSheetHost`:
  - precarga de nombre y de `+598`;
  - teléfono repetido;
  - guardado tipeado con líneas;
  - guardado tardío ignorado;
  - cierre sin tipear;
  - pregunta única;
  - Escape por capa;
  - cruce de 900 px.
- **Re-pricing note (parte 3 de GH-866):** la nota aparece solo después de un cambio de Customer que mueve algún precio, con tipo y con List. No aparece sin precios movidos, con Customer types apagado, con el Customer anterior pendiente ni tras una edición de línea durante la espera; cuando el tipo llega tarde, se muestra. Lo verifican los tests de nota del anfitrión.
- **Nunca a List por error (parte 3 de GH-866):** con la lectura de Customer types pendiente o fallida, un Customer con tipo no tiene total ni Collect. Lo verifican los tests unitarios de `customerViewOf` y el test del anfitrión con la lectura retenida o fallida.
- **Duplicados y tiempo:** cuando la Sheet esté montada, no debería aparecer un mismo Customer registrado dos veces, y se apunta a una Sale registrada desde el teléfono en menos de un minuto.
