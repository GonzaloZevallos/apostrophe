# Customer search

## Jobs

- When I am recording a sale for someone who just ordered, I want to pick them from the people I sold to most recently, or find them by typing a few letters of their name or phone, so the sale lands on the right person's account in a couple of taps and one person never becomes two customers.
- When I open the customer search while recording a sale on my phone and the list isn't there yet, I want to see that it is still loading, or that it failed with a way to try again, so I can choose between waiting, retrying and recording the sale with no customer. I should never take a missing list to mean the customer I'm looking for doesn't exist.
- When I hand over an order and record it at the computer, I want to find the Customer by typing part of their name or phone number, or pick one of the people I sold to most recently, without leaving the sale, so the sale goes to the right person and I still record it in under a minute.

## Qué es

La Sheet de New sale con la que se elige el Customer de la Sale in progress. Hay tres formas de usarla:

- elegir entre los Customers a los que se les vendió más recientemente;
- buscar tipeando parte del nombre o del Phone number, sin importar acentos ni mayúsculas;
- salir creando un Customer nuevo con lo tipeado, o siguiendo sin Customer.

La misma elección tiene una segunda forma para la computadora, el Customer typeahead (`CustomerTypeahead`): un combobox que se queda en su lugar dentro del formulario, sin abrir una Sheet. Los dos sacan sus filas de una sola regla, `customerRows`, así que nunca difieren en quién coincide ni en qué orden (GH-871 parte 2).

Estado actual (GH-865 parte 2 y GH-1013): el componente `web/src/screens/ventas/CustomerSearchSheet.tsx` existe, con sus estados de carga y de falla, pero ninguna ruta ni entrada de la Navigation lo monta hasta la parte flip de GH-496. Por eso no tiene imagen de pantalla ni fila en el registro de pantallas. Tampoco está en `WalkState` ni en `scripts/design/screens.json`, así que el chequeo Mobile no la visita (excepción del §10 para una Sheet sin montar): la parte flip de GH-496 agrega ambos y quita su entrada de `web/scripts/docs/front-exclude.json`.

Estado actual del typeahead (GH-871 parte 2): `web/src/screens/ventas/CustomerTypeahead.tsx` existe, pero ningún módulo lo importa y está en `web/scripts/docs/front-exclude.json` (D-62e6dc23). La parte del registro de New sale en la computadora lo monta, quita esa entrada y se compara con su dibujo. Hasta entonces nadie lo ve, y no tiene imagen de pantalla ni fila en el registro de pantallas.

Excepción del §10.4: en el celular la Sheet es una hoja inferior de hasta 88 % del alto y 480 px de ancho, con esquinas superiores redondeadas, agarradera y fondo atenuado, como el dibujo NuevaVentaCliente y como "Elegir cliente", no una hoja a pantalla completa; la parte flip de GH-496 decide si pasa a pantalla completa. Es un diálogo modal con nombre accesible "Choose a customer". La Sheet no tiene acción primaria fija (§10.4): elegir es tocar una fila, y "No customer" va al final de la lista que se desplaza, como lo ubica el dibujo. Con una búsqueda tipeada, las coincidencias van primero y sin título, "Create «query»" va debajo y no se muestra el bloque de Recientes (desvío 1 del dibujo, aceptado por el dueño: gana lo escrito en el PRD, que además evita duplicar Customers).

## Comportamiento

### Regla compartida de filas
- `customerRows({ customers, recent, query, recentLimit })` en `web/src/sales/customerSearch.ts` devuelve las filas de Customers. Con una búsqueda tipeada, devuelve las coincidencias. Si no, devuelve los Customers recientes resueltos, hasta `recentLimit`. Sigue a `searchView`.
- La Sheet la llama con `RECENT_ROWS` (3) y el typeahead con 8. Ninguno de los dos componentes filtra ni ordena Customers por su cuenta.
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
- El título aparece solo cuando hay filas recientes reales: nunca sobre las filas esqueleto ni cuando no se resuelve ninguno o las sugerencias fallaron.

### Búsqueda tipeada
- Las coincidencias no llevan título.
- Primero van los nombres que empiezan con lo tipeado y después el resto, incluidas las coincidencias solo por teléfono. Cada grupo va en orden alfabético, sin importar acentos ni mayúsculas.
- La parte que coincide se resalta con `<mark>`: negrita con subrayado de acento y sin fondo, desde tokens (excepción nombrada de la guarda de subrayados: es un `<mark>` no interactivo, no una acción; decisión 3 del dueño).
- Ninguna fila se marca como elegida ni lleva `aria-selected`.

### Fila
- Muestra el nombre y, en una segunda línea atenuada, el Phone number agrupado, solo cuando el Customer tiene uno.
- El teléfono se resalta cuando lo tipeado coincide con sus dígitos. El rango corresponde al texto agrupado que se muestra.
- No muestra el Balance, el Owing since, el Customer type ni la marca VIP.
- Mide al menos 44 px de alto (`--alto-tocable`).
- Un toque en la fila elige a ese Customer (`onChoose`).

### Orden de la lista
En todos los estados, la lista desplazable va en este orden:

1. Las coincidencias o los Recent customers; mientras carga, las filas esqueleto; si falló la lectura de Customers, el aviso de falla.
2. "No customer matches «query».", solo con las filas a la vista (ver Estados).
3. "Create «query»" (nombre accesible "Create customer «query»", con lo tipeado).
   - Aparece solo cuando lo tipeado no está en blanco, aunque coincida exactamente con el nombre de un Customer existente.
   - Lanza `onCreate(query)` con lo tipeado sin espacios en los extremos y nunca cierra la Sheet.
   - Corta una búsqueda larga con puntos suspensivos.
   - Sigue visible y funciona igual mientras la lectura de Customers está fallida, sin ningún aviso extra: el aviso de falla de arriba ya dice que falta la lista.
4. "No customer" (nombre accesible "Continue without a customer"), que lanza `onContinueWithout()`. Está en todos los estados: cargando, fallida y cargada. Que una Sale without a customer no quede debiendo lo hace cumplir el formulario de la Sale, no esta Sheet: tener siempre la salida no habilita vender a cuenta sin Customer.

Create y "No customer" quedan fuera del lugar que reemplazan las filas esqueleto o el aviso, así que nunca desaparecen; sí pueden correrse en vertical cuando ese lugar cambia de alto (menos Recientes, un reciente sin teléfono, o la cantidad de coincidencias).

### Estados
Una sola función pura, `searchView` en `web/src/sales/customerSearch.ts`, decide qué muestra el lugar de las filas: `skeleton`, `failed` o `rows`. Las filas esqueleto y el aviso reemplazan a las filas solo mientras la lectura de Customers no tiene datos; una lectura que ya tiene datos los sigue mostrando, sea cual sea su estado.

- **Cargando** (GH-1013): `RECENT_ROWS` filas esqueleto grises, del tamaño de una fila de Customer (dos barras `cargando__barra--corta`: nombre y teléfono), dentro de un elemento `role="progressbar"` con `aria-busy` y nombre accesible "Loading customers", con el patrón de fila esqueleto que ya existe y sin título.
  - Con la búsqueda vacía, siguen hasta que estén listas la lectura de Customers y las sugerencias.
  - Con una búsqueda tipeada, siguen solo hasta que esté lista la lectura de Customers: las coincidencias se muestran aunque las sugerencias todavía carguen.
  - Aparecen solo en la primera carga de cada apertura y en un reintento que pidió quien vende; una relectura de fondo, en curso o fallida, sobre datos ya cargados nunca las vuelve a mostrar ni muestra el aviso. Una nueva apertura muestra de nuevo las filas esqueleto, nunca la lista vieja.
- **Sin coincidencias:** "No customer matches «query».", sin ícono, solo después de una lectura exitosa; nunca mientras carga ni con la lectura fallida.
- **Falla la lectura de Customers** (GH-1013): el aviso ámbar que ya existe (`AvisoAmbar` con el Attention icon y `role="alert"`), con la oración "Customers did not load.", y debajo "Try again", solo texto (`Boton` de variante link). Reemplaza solo las filas. No es un Tappable notice: lo único que se toca es "Try again". Se muestra ante cualquier falla de esa lectura, la de red incluida, y no es el Offline notice, que no lo reemplaza: sin conexión, el banner global de "You're offline" sigue apareciendo igual y los dos nunca dicen lo mismo (excepción con nombre en offline-notice.md, decisión del dueño del 2026-12-08). Por la misma decisión, "Try again" conserva su rótulo también tras un fallo de red, en lugar de "You're offline · Try again".
- **Try again** (GH-1013): primero pone el foco en el campo de búsqueda, así nunca cae al cuerpo de la página, y después vuelve a correr solo la lectura de Customers. Mientras corre, las filas esqueleto reemplazan al aviso y lo tipeado se conserva, así que un éxito cae directo en las coincidencias; una segunda falla vuelve a mostrar el mismo aviso.
- **Falla la lectura de sugerencias:** el padre pasa `recent` con estado `failed` (lo conecta la parte flip de GH-496), que cuenta como listo y sin ids: no hay filas recientes ni aviso ni reintento; con la búsqueda vacía se ve como si no hubiera Customers recientes.
- **Hay una Sheet abierta encima** (por ejemplo, el formulario de Create): todo el contenido queda `inert` y lo tipeado se conserva; al cerrarse, el foco vuelve al campo de búsqueda.

### Vida de la Sheet
- El padre la monta solo mientras existe su entrada del historial.
- Lo que recibe de las sugerencias es `recent`: `{ status: 'loading' | 'ready' | 'failed', ids }`, con los ids de los más recientes primero.
- Lo tipeado sobrevive a Create y vuelve vacío en la próxima apertura.
- Un Customer guardado desde Create aparece recién en la próxima apertura, así que el padre lo elige y cierra la Sheet.
- Cerrar, volver, Create y No customer nunca pierden las líneas de la Sale in progress.
- Escape es del padre: ni esta Sheet ni la pila de Sheets lo escuchan, así que la parte flip de GH-496 lo conecta al mismo cierre que Close.
- Cada apertura vuelve a leer los Customers (`keys.saleFormCustomers()`, `gcTime` 0, `staleTime` Infinity, `refetchOnMount` true). No se vuelven a leer al recuperar el foco, al reconectar ni cuando se invalida 'customers'; solo "Try again" los vuelve a pedir dentro de una apertura.

### Customer typeahead (computadora, sin montar)
`web/src/screens/ventas/CustomerTypeahead.tsx`, un combobox para el registro de New sale en la computadora.

- **Props:** `recentIds`, `onChosen(customer | null)` y `onCreate(prefill)`. No guarda ninguna parte de la Sale in progress.
- **Textos:** su etiqueta es la única clave nueva, `SALES_TEXT.newSaleRegister.customerLabel` ("Customer"), agregada con el script de baseline. Todos los demás textos reusan las claves de `SALES_TEXT.customerSearch`.
- **Lectura:** el registro queda en pantalla toda una jornada, así que el typeahead vuelve a leer la lista de Customers cada vez que el campo recibe el foco: es el equivalente de la apertura de la Sheet, que lee en cada apertura.
  - Nada se lee antes del primer foco o de que el campo tenga texto.
  - Es una sola lectura por foco, nunca una por tecla. Lo tipeado se filtra en memoria con `customerRows` y `recentLimit` 8.
  - No se vuelve a leer al recuperar el foco la ventana ni al reconectar. Dentro de un mismo foco, solo "Try again" vuelve a pedir la lista.
  - Una relectura sobre datos ya cargados conserva las filas en pantalla mientras corre, y lo tipeado sigue filtrándolas. Si falla, las filas quedan y no aparece ningún aviso (la regla de `searchView`).
  - Así, un Customer que agregó otro User del Business u otro dispositivo aparece al volver al campo, y quien vende no crea un duplicado por no encontrarlo (decisión de PM, ronda 2 de Tech Lead en GH-871 parte 2).
  - Los `recentIds` cuentan como listos: sin ids no hay filas recientes ni título.
- **Resaltado:** marca solo la opción activa del teclado y nunca marca a un Customer como elegido.
  - Al abrirse la lista o cambiar el texto, no hay nada resaltado.
  - ArrowDown y ArrowUp mueven el resaltado y se detienen en los extremos, sin dar la vuelta.
  - El orden es: los Customers de `customerRows`, después "Create «query»" cuando se ofrece, y después "No customer". Así el teclado llega a las dos salidas.
- **Elegir:** un Customer se elige solo con un clic o con Enter sobre la fila resaltada. Enter sobre una salida resaltada hace lo mismo que un clic en ella. Enter sin nada resaltado no elige a nadie y llama a `preventDefault`, así la Sale nunca se envía por accidente.
- **Salidas:** se ofrecen en todos los estados (cargando, fallida y cargada).
  - "No customer" está siempre y llama a `onChosen(null)`.
  - "Create «query»" aparece solo cuando lo tipeado sin espacios en los extremos no está en blanco. Llama a `onCreate(prefillOf(query.trim()))`, el mismo texto que manda la Sheet. Cierra la lista y conserva lo tipeado.
- **Escape:** cierra la lista, conserva lo tipeado y llama a `preventDefault`, así ni un diálogo ni un formulario que lo contengan reaccionan a la misma tecla. Tipear o ArrowDown la vuelven a abrir.
- **Después de elegir** (un Customer o "No customer"): la lista se cierra y el typeahead borra su propio texto. Qué muestra el campo después lo decide la parte del registro.
- **Estados**, decididos por `searchView`:
  - Mientras la lectura no tiene datos, se ven `RECENT_ROWS` filas esqueleto "Loading customers". Una relectura con datos ya cargados nunca las muestra.
  - Una lectura fallida sin datos muestra "Customers did not load." con "Try again". Try again devuelve el foco al campo y vuelve a correr la lectura. Es la misma excepción con nombre al Offline notice (GH-1013).
  - Con texto tipeado y sin coincidencias, se ve la línea de sin coincidencias de la Sheet, y las salidas siguen ofrecidas.

### Reglas de construcción
- El nivel de la Sheet sale solo de `SheetLevel`: Close es la entrada `level + 1` y el contenido queda `inert` mientras la entrada `level + 2` está abierta.
- La coincidencia, la resolución de recientes, la lista de filas (`customerRows`), los rangos resaltados y la decisión de estado (`searchView`) viven solo en `web/src/sales/customerSearch.ts`.
- `customerRows` es la única regla que decide las filas, para la Sheet y para el typeahead que vendrá: con una búsqueda tipeada devuelve todas las coincidencias, sin límite; con la búsqueda vacía devuelve los recientes resueltos, descartando antes del corte los ids sin Customer y limitando después a `recentLimit`. Ningún componente importa `matchCustomers` ni `resolveRecent`.
- Los textos van en `web/src/copy/sales.ts` (`SALES_TEXT.customerSearch`, y `SALES_TEXT.newSaleRegister.customerLabel` para la etiqueta del typeahead), en inglés, registrados y medidos, sin palabras de unidad ni de tipo de producto. Entre ellos están "Loading customers", "Customers did not load." y "Try again".
- Solo tokens: ningún texto literal ni valor hex en el componente.
- Los estados de carga y de falla reusan los patrones de fila esqueleto y de aviso que ya existen: ningún elemento visual nuevo.

### Fuera de esta parte
- Cómo vuelve a la Sale un Customer guardado desde Create.
- La nota de recálculo de precios, levantada como desvío.
- Cualquier ruta o entrada de la Navigation.
- Un aviso sobre Create mientras la lectura de Customers está fallida.
- Montar el typeahead, el diseño del registro de New sale en la computadora y qué muestra el campo después de elegir. Todo eso es de la parte del registro de GH-871.

### Estados aprobados sin dibujo
No hay dibujo aprobado para los estados de carga y de falla. El dueño los aprobó tal como se describen arriba el 2026-12-08 (GH-1013), sin pedir un dibujo antes: carga con filas grises del tamaño de una fila de Customer, y falla con el aviso ámbar "Customers did not load." y "Try again" solo texto debajo; el campo de búsqueda, Create y "No customer" siguen en su lugar. Mientras la Sheet no esté montada, un estado que la Design capture no puede tomar se informa como "not compared" y no bloquea. Cuando la parte flip de GH-496 la monte, falta recorrer estos estados en el teléfono y mirar cómo se apilan el banner global sin conexión y este aviso.

### Pendiente de decidir con el dibujo
UI Lead comparó el código con NuevaVentaCliente, sin captura porque la Sheet no está montada. Quedan como desvíos que decide el dueño:

- qué muestra una fila: el dibujo lleva una etiqueta de tipo y un ícono de reloj que acá no están, y sus filas miden unos 60 px;
- la primera coincidencia que el dibujo muestra ya marcada como elegida, que acá no se marca (ninguna fila lleva `aria-selected`);
- que Create aparezca con una coincidencia exacta de nombre, caso que el dibujo no muestra.

## Métricas

- **Elegir un reciente:** un Customer reciente se elige con un toque en su fila, sin tipear. Lo verifica el test "choosing sets the draft customer".
- **Buscar:** unas letras del nombre, con o sin acentos, o unos dígitos del teléfono encuentran al Customer, resaltado. Lo verifica el test de coincidencia sin acentos.
- **No perder líneas:** cerrar, volver, Create y No customer nunca pierden líneas de la Sale in progress. Lo verifican los tests de Close/back y de Create.
- **Nunca una lista vacía que parezca "no hay Customers":** mientras carga se ven las filas esqueleto "Loading customers". Con la búsqueda vacía siguen mientras las sugerencias cargan, y con una búsqueda tipeada las coincidencias se muestran aunque las sugerencias sigan cargando; una nueva apertura vuelve a mostrarlas y nunca la lista vieja. Lo verifican los tests de carga de GH-1013 en `CustomerSearchSheet.test.tsx` y la tabla de `searchView` en `customerSearch.test.ts`.
- **Lectura fallida:** muestra "Customers did not load." con "Try again" y sin la línea de sin coincidencias. El reintento conserva lo tipeado y el foco en el campo, y una segunda falla vuelve a mostrar el aviso. Una relectura fallida sobre datos ya cargados conserva las filas sin aviso, y una falla de sugerencias no muestra filas recientes ni aviso. Lo verifican los tests de falla de GH-1013.
- **Siempre hay salida:** "No customer" está en los estados cargando, fallida y cargada. Lo verifica su test de GH-1013.
- **Una sola regla:** la Sheet y el typeahead muestran las mismas coincidencias en el mismo orden, porque los dos usan `customerRows`. Los tests de `CustomerSearchSheet` siguen en verde tras la extracción, y los tests unitarios de `customerRows` están en `customerSearch.test.ts`.
- **Typeahead (tests a nivel de `fetch`):**
  - sin texto, lista como máximo 8 Customers recientes y la única salida es "No customer";
  - una búsqueda con acentos y mayúsculas coincide;
  - con texto tipeado se ofrecen las dos salidas;
  - nada se elige sin un clic o un Enter sobre una fila resaltada;
  - la lista no se lee hasta el foco;
  - sacar el foco del campo y volver a dárselo vuelve a leer la lista, y las filas anteriores siguen a la vista mientras esa lectura está pendiente.
- **Duplicados y tiempo:** cuando la Sheet y el typeahead estén montados, no debería aparecer un mismo Customer registrado dos veces (el typeahead relee al recibir el foco para eso), y se apunta a una Sale registrada en menos de un minuto, en el teléfono y en la computadora.
