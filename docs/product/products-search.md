## Jobs

**Cuando** mi lista de Products creció y necesito uno (para ver su Stock, cambiarle el precio, registrar una Stock entry o editar cómo se muestra en el Catalog), **quiero** tipear una parte de su nombre y ver solo los Products que coinciden, **para** llegar a él en pocos toques desde el celular sin bajar por toda la lista. (GH-1219. La parte 1 preparó el estado de la búsqueda y la parte 2 construyó el campo `SearchField`. El job lo entrega la parte 2 de GH-1047, que conecta el campo a la pestaña Products del celular.)

**Cuando** necesito un Product de una lista larga en el celular, ya sea con un cliente esperando o a punto de registrar una Stock entry o un Stock withdrawal, **quiero** tipear unas letras de su nombre y ver solo los Products que coinciden en la vista en la que estoy (Catalog o Stock), **para** abrirlo sin desplazarme.

Este job afina el de arriba para las dos vistas de la pestaña Products del celular (parte 2 de GH-1047). No es un job nuevo. Sirve a cualquier Business, venda lo que venda y en las Units que sea (**Assume nothing**), y está pensado para quien vende desde el celular con poco tiempo (**Phone first**). Antes, quien vendía bajaba por la lista y reconocía el Product a ojo.

# Products search

La **Products search** es la búsqueda por nombre dentro de la pestaña Products del celular (los dibujos `Productos.dc.html` y `ProductosOscuro.dc.html`). Es distinta de la **Global search** de la computadora (search.md): busca solo Products, en la lista que ya está en pantalla, y no llama a ninguna API.

El selector de Product de New sale no la reemplaza. Ese selector elige un Product para una Sale line y nunca abre la página del Product, que es donde están su Stock, sus precios y sus Catalog attributes (varieties.md).

**Estado actual: se ve en el celular.** Desde la parte 2 de GH-1047, el campo está en `/varieties` con un ancho menor que 900 px y filtra las filas de la vista Catalog y de la vista Stock. A 900 px y más no hay campo (#1216).

![Products en el teléfono](../assets/screens/Productos.webp)

Criterios de éxito:

1. **Llegar a un Product sin desplazarse.** En el celular, desde `/varieties`, quien vende toca el campo, tipea 3 letras del nombre de un Product, toca su fila y se abre la página de ese Product. Son un toque en el campo, 3 letras, un toque en la fila y nada de desplazamiento. Este conteo reemplaza la medida de "menos de 10 segundos" de GH-1219.
2. **El resto de la pantalla no se mueve.** Tipear nunca mueve ni oculta:
   - el bloque de título ni el segmento Catalog · Stock;
   - "Publish catalog" en la vista Catalog;
   - la línea de resumen, "+ Stock entry", "Take from stock", "All entries" y "Archived (N)" en la vista Stock.

   La línea de resumen, la cantidad de Archived y si "Publish catalog" está disponible reflejan siempre todos los Products, nunca solo los que coinciden.
3. **Una lista corta o vacía siempre se explica.**
   - Un texto que no coincide con nada muestra "No Products match your search.".
   - Un Business sin Products muestra su estado vacío de siempre, tipee lo que tipee.
   - Loading y la falla conservan sus propios estados y nunca muestran la línea de sin coincidencias.
   - La lista nunca queda en blanco sin explicación.
4. **La búsqueda dura lo mismo que la visita a Products.** El texto sigue ahí después de cambiar entre Catalog y Stock y de ir a la página de un Product y volver. Se borra al ir a otra pestaña, al tocar la pestaña Products y al recargar.
5. **Cómodo en el teléfono.**
   - El texto y el placeholder miden 16 px para que el navegador no haga zoom. Es un apartamiento del dibujo (15 px) que el dueño ya aceptó.
   - El campo mide 44 px de alto y el objetivo de Clear, al menos 44×44.
   - El texto tipeado y el placeholder tienen un contraste de al menos 4,5:1, en claro y en oscuro.
6. **Clear deja seguir buscando.** Tocar Clear vacía el campo, el foco nunca sale de él, el teclado sigue abierto y vuelve la lista completa de la vista en la que está quien vende. No hace nada más.
7. **Se oye bien.** Un lector de pantalla anuncia el campo como "Search products" y el botón como "Clear", y nunca anuncia la lupa.

## Comportamiento

### El texto buscado (parte 1 de GH-1219)

- El texto buscado vive solo en memoria, en `ProductsSearchProvider`. Nunca se escribe en el estado del historial, el path, la consulta ni el almacenamiento del dispositivo.
- Lo único que la búsqueda escribe en el estado del historial es el nonce `productsTab` de la pestaña Products: un string de hora y conteo, sin ningún dato de quien vende ni del Business, que solo se compara por desigualdad.
- La clave `productsTab` se escribe solo en `web/src/screens/varieties/productsSearch.ts` y en `productsSearch.test.ts`. Todo otro código, test, fixture o comentario la lee solo con `readNonce`, que acepta únicamente un string no vacío.
- Si el texto se conserva o se borra lo decide solo `clearsSearch`, en `productsSearch.ts`, ante un cambio de ubicación confirmado o al montarse el Shell. Ningún manejador de clic ni ninguna pantalla lo borra.
- `isInsideProducts(id)` es `placeOf(id, 'phone').bar === 'varieties'`, comprobado sobre cada id de pantalla del registro. Moverse entre pantallas para las que da verdadero (la lista, la página de un Product, All entries, Archived, los formularios de Products) conserva el texto. Cambiar entre Catalog y Stock reemplaza la entrada del historial con el mismo nonce, así que también lo conserva.
- Al ir a otra pestaña, al tocar la pestaña Products (nonce nuevo) o al recargar, el texto se borra.

### El campo `SearchField` (parte 2 de GH-1219, completado en la parte 1 de GH-1827)

Las reglas del campo que valen en toda pantalla están en shared-controls.md, "Campo de búsqueda".

- Es el componente compartido `web/src/components/SearchField.tsx`. No guarda ningún texto propio: todo lo que muestra le llega por props.
  - Obligatorias: `label`, `clearLabel`, `value` y `onChange`.
  - Opcionales, todas aplicadas al input: `placeholder`, `inputRef`, `describedBy` (`aria-describedby`), `activeDescendant` (`aria-activedescendant`), `onKeyDown`, `onFocus`, `onBlur` y `onClickCapture`.
  - No acepta `className`, `style`, `onClear` ni ninguna otra prop.
- La Products search usa las obligatorias y `placeholder`. Las demás opcionales son para pantallas que todavía no usan el campo.
- Tiene una etiqueta oculta a la vista, atada a un input con `type=search`, `autoComplete=off`, `enterKeyHint=search` e `inputMode=search`. Como en Products no hay etiqueta visible, el placeholder es el único texto que nombra el campo en pantalla.
- Lleva una lupa decorativa con `aria-hidden`.
- El botón "Clear" × (`type=button`, nombre accesible `clearLabel`) se muestra solo cuando el valor no está vacío.
  - Presionarlo nunca le saca el foco al input. Al borrar, primero enfoca el input y después llama a `onChange('')`.
  - Enter sobre la × borra, y la pantalla nunca recibe ese Enter. Las demás teclas, Escape incluida, sí le llegan.
  - En el input, un Enter repetido (la tecla mantenida) se descarta y nunca llega a la pantalla; el primero sí llega.
- **Aspecto**, solo con tokens de diseño, en claro y en oscuro:
  - el texto y el placeholder miden 16 px;
  - el alto es de 44 px;
  - el radio, los espacios y los colores son los del dibujo, salvo el color del placeholder cuando no llega a 4,5:1: en ese caso se usa el token existente más cercano que sí llegue;
  - el botón de cancelar nativo y su decoración se ocultan (`::-webkit-search-cancel-button`, `::-webkit-search-decoration`, `appearance: none`);
  - el botón Clear mide 44×44, con `user-select: none`, `touch-action: manipulation` y sin resaltado al tocar;
  - el botón Clear es transparente, también al presionarlo. Presionado, muestra detrás de la × (22 px) un disco `--linea` a 9 px de los bordes del botón y conserva la escala de siempre. Lo que se ve del botón queda a 8 px o más del borde del campo, y la × se ve siempre completa.
- **Textos**: van en el namespace `products` del Copy module, con su en-XA y sus tipos generados:
  - `searchLabel` y `searchPlaceholder` dicen "Search products";
  - `searchClear` dice "Clear".

  Sirven para cualquier Business (**Assume nothing**).

### En la pestaña Products del celular (parte 2 de GH-1047)

- **Dónde**: `ProductsPhone.tsx` dibuja `SearchField` entre el bloque de título (`productos-cabecera`) y el segmento Catalog · Stock, atado a `useProductsSearch()`. Lo dibuja en todo estado de la lista: Loading, vacía, con Products, solo archivados y falla. Así nada salta cuando llegan los datos.
- **Una búsqueda para las dos vistas**: el mismo texto filtra la vista Catalog y la vista Stock. `ProductsPhone` le pasa el texto a `CatalogBody` y a `StockBody`.
- **Cómo filtra**: la única función pura `productsSearchOutcome(view, text)`, en `web/src/screens/varieties/productsSearchOutcome.ts`, se queda con las filas de `view.rows`, sin tocar, para las que `matchesQuery(variety.name, text)` de `components/selectorSearch.ts` da verdadero. Es el único matcher: no hay un segundo. Ignora mayúsculas y acentos, acepta partes de palabras y espacios internos, recorta los espacios de las puntas, y un texto vacío o hecho solo de espacios muestra todas las filas. Se conserva el orden de la lista (por nombre). `ProductsPhoneBodies.tsx` solo convierte su resultado en pantalla.
- **Solo por nombre**: no hay filtros por precio, Stock status ni Unit. Los Hidden products aparecen, porque siguen en Products. Los Archived products nunca aparecen, aunque se tipee su nombre exacto, porque no están en la lista: se siguen encontrando desde "Archived (N)" en la vista Stock. Desde la vista Catalog son 2 toques: la píldora Stock (el texto se conserva) y después "Archived (N)".
- **Qué muestra el cuerpo**, en este orden:
  - mientras carga o con una falla (`showsData(view)` da falso): nada del cuerpo, nunca la línea de sin coincidencias; después de un reintento exitoso, el texto que se conservó filtra la lista cargada;
  - sin ningún Product (`view.rows` vacío, solo archivados incluido): el estado vacío de siempre (`ProductsEmpty`), tipee lo que tipee;
  - con Products, pero ninguno coincide: una sola línea centrada y apagada, "No Products match your search." (`EMPTY_STATE_KEYS.productsSearchNoMatch`, tipo `emptyLine`, en inglés y en-XA), sin ícono, botón ni píldora, en el lugar de las filas;
  - si no: las filas que coinciden.
- **Lo demás lee la lista completa**: la línea de resumen (`ProductsSummary`), la cantidad de `archivedCount` y `catalogDisabled` leen la vista sin filtrar. "Publish catalog", "+ Stock entry", "Take from stock", "All entries" y "Archived (N)" quedan en su lugar y en su vista.
- **Tocar una fila** abre la página del Product como siempre. Al volver, el texto y la vista siguen como estaban. Si el Product se archivó en su página, al volver ya no aparece: se ven las filas que quedan o la línea de sin coincidencias.
- **Límite conocido**: en la vista Stock a 320 px con el teclado abierto, la línea de resumen y las dos acciones quedan entre el segmento y las filas, así que la primera coincidencia puede quedar bajo el teclado. Igual se llega al Product; lo muestra la captura de Stock a 320 px con texto tipeado.

### Restricciones

- `ProductsComputer`, `ProductsBody` y `Variedades` nunca importan `productsSearch` ni `SearchField`. A 900 px y más, Products es la de antes y no tiene campo (#1216).
- `useLeaveGuard` y todo uso de `useBlocker` quedan sin tocar.
- Desde la parte 2 de GH-1047, `SearchField.tsx` ya no está en `web/scripts/docs/front-exclude.json`. `productsSearch.ts` nunca tuvo entrada ahí (D-62e6dc23).
- El **Mobile check** recorre `/varieties` en cuatro estados: `products/search-filled` y `products/search-no-match` en la vista Catalog, y `products/stock-search-filled` y `products/stock-search-no-match` en la vista Stock. Los estados llenos usan un prefijo de 3 letras de un Product de muestra, y los de sin coincidencias, un texto que no coincide con ningún Product de muestra. No hay un estado recorrido con texto mientras la lista carga. El campo se dibuja igual en Loading, y lo cubren el recorrido de Loading de `Productos` y un test con Testing Library.
- `scripts/design/screens.json` tiene las filas de Design capture de esos estados, en claro y en oscuro, contra `Productos` y `ProductosOscuro`. La vista Stock no tiene dibujo, así que sus filas son evidencia de cómo quedó construida y se informan como "not compared".
- La línea de sin coincidencias y la vista Stock con el campo no tienen un dibujo aprobado.
- Ninguna lista de infractores de `web/src/mobile-standard/offenders` crece: una falla real se arregla, nunca se lista.
- Los tests e2e ubican el segmento Catalog · Stock por rol y nombre, nunca por posición (`web/e2e/helpers/stockSegment.ts`, D-69509906).
- Apartamientos que el dueño ya aceptó: no hay campo en la computadora (#1216), el texto mide 16 px y la redacción es "Search products".

## Métricas

- **Llegar sin desplazarse (criterio 1)**: el spec e2e `web/e2e/productsSearch.spec.ts`, con viewport de teléfono, va desde `/varieties` a la página del Product con un toque en el campo, 3 letras de un Product de muestra, exactamente una fila que coincide y un toque en ella, sin desplazarse.
- **El resto no se mueve (criterio 2)**: tests con Testing Library (con la API simulada en fetch), en las dos vistas, con un texto que coincide con algunos Products y con uno que no coincide con ninguno. Cada bloque del criterio 2 sigue presente, y la línea de resumen y Archived (N) muestran las cifras sin filtrar. El content-shift del Mobile check pasa con el campo dibujado en Loading.
- **Una lista que se explica (criterio 3)**: tests de sin coincidencias en las dos vistas, de un Business sin Products con texto tipeado (estado vacío, nunca la línea de sin coincidencias) y de Loading y falla (sin línea de sin coincidencias).
- **Cuánto dura (criterio 4)**: tests de cambio de vista, de ida y vuelta a la página de un Product, de otra pestaña, de un toque en la pestaña Products y de una recarga. Otro test comprueba que el texto nunca está en el estado del historial, el path ni el almacenamiento del dispositivo.
- **Coincidencias**: tests unitarios de `productsSearchOutcome` de mayúsculas, acentos, partes de palabras, espacios internos, espacios en las puntas, texto hecho solo de espacios, orden conservado, el estado vacío ganándole a sin coincidencias, y nada mientras carga o con falla. Otro test comprueba que los Archived products nunca se muestran.
- **Clear (criterio 6)**: los tests comprueban que Clear llama a `onChange('')`, que el input conserva el foco al borrar con el puntero, que Enter sobre la × borra y no llega a quien contiene el campo, que vuelve la lista completa y que con el valor vacío no hay ningún botón Clear. También comprueban que un Enter mantenido sobre la × no llega a la pantalla ni envía un formulario.
- **Clear presionado**: el spec e2e `web/e2e/pressed.spec.ts` tipea en la Products search en el teléfono y mantiene presionada la ×, en claro y en oscuro. Un test del CSS comprueba que el botón no pinta fondo propio y que el disco está a 9 px o más de sus bordes.
- **Nombre accesible (criterio 7)**: un test encuentra el input por el nombre "Search products" y el botón por "Clear", y comprueba que la lupa lleva `aria-hidden`.
- **Atributos del teclado del teléfono (criterio 5)**: un test comprueba `type=search`, `autocomplete=off`, `enterkeyhint=search` e `inputmode=search`.
- **Tamaño y contraste (criterio 5)**: el CSS fija 16 px, 44 px de alto y un objetivo de Clear de al menos 44×44, solo con tokens. El guard de contraste (ADR-0029) pasa sin cambiar ningún token.
- **Computadora**: un test comprueba que la disposición de la computadora no tiene campo.
- **Copy**: los controles de paridad de copy pasan con `searchLabel`, `searchPlaceholder`, `searchClear` y `productsSearchNoMatch`, cada uno con su en-XA.
- **Evidencia**: el PR adjunta las Design captures de `/varieties` a 320, 375 y 430 px, en claro y oscuro, con el campo vacío y lleno, incluida la de la vista Stock a 320 px con texto tipeado y el teclado abierto; la captura a 900 px, sin cambios; y los conteos de infractores, sin ninguno de más.

## Fuera de alcance

- Buscar por algo que no sea el nombre del Product: precio, Stock status o Unit.
- Una búsqueda de Products en la computadora (#1216). La computadora tiene la Global search (search.md).
- Mostrar Archived products en los resultados.
- Guardar el texto buscado en el historial, el path, la consulta o el dispositivo.
- Un token nuevo, o un cambio en el valor de un token.
- Pulido para la computadora (**Phone first**).
