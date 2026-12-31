## Jobs

**Cuando** empiezo a vender un producto nuevo o cambio lo que cobro, **quiero** registrar el producto una sola vez y cada precio con la fecha desde la que rige, **para** cobrar el precio correcto cualquier día sin acordarme de cuándo cambió.

**Cuando** un precio cambia en mitad del día y estoy con el celular entre pedidos o en medio de un chat con un cliente, **quiero** registrar el precio nuevo y el día desde el que rige en un formulario corto que se lea en pesos y arranque en hoy, sin salir del producto que estaba mirando, **para** volver con el cliente seguro de que rige el precio correcto, sin dudar del monto ni de la fecha.

Este afina el job de arriba para el celular y la computadora (en la computadora, la página del Product queda detrás del formulario); no es un job nuevo. Su situación secundaria es el paso 1 del **Onboarding**, que comparte los campos de precio (onboarding.md). Antes, la computadora abría el formulario de precio como una página propia, los montos no llevaban "$" y la fecha era un campo de fecha nativo.

**Cuando** cambio un mensaje o el marco de una pantalla, **quiero** que cada mensaje compartido viva en un solo lugar y que la regla del marco se pruebe con un test de lo que muestra la pantalla, **para** no arreglar nunca un mensaje en una pantalla y dejarlo viejo en otra, y no publicar nunca sin notarlo una tarjeta que muestre un botón flotante de New sale, que ya no existe.

Su protagonista es quien mantiene la app, o quien revisa en su nombre, al estilo del job del mantenedor de accounts.md; quien vende se ve afectado solo de forma indirecta. Lo sirven acá la única fuente de "Check the grams entered" y "Price saved", y el test del marco que pide la métrica del marco de navigation.md. No cambia ningún comportamiento de la app.

**Cuando** configuro cómo pone precios mi negocio, registro el precio de un producto o entrego un pedido, **quiero** que la app use solo las **Pricing rule**s que tiene mi negocio (un **Bulk price** si vendo por cantidad, y un **VIP price** que fijo por producto si tengo **VIP customer**s), **para** cobrarle a cada cliente exactamente lo que quiero sin tipear un **Special price** a mano, sin ver campos que no me corresponden y sin que el precio de nadie cambie por sorpresa. (Lo sirven acá el VIP price de la Price entry y los campos de precio que siguen los interruptores; se define en pricing-settings.md.)

**Cuando** registro una venta para un cliente que pertenece a uno de mis grupos de clientes, **quiero** que cada línea se cotice al precio que fijé para ese grupo y ese producto, **para** cobrarle a cada grupo su propio precio sin tipearlo ni sacarlo de memoria. (Parte customer-type prices de GH-318: lo sirve acá el campo "VIP price" de la Price entry, que guarda el **Customer-type price** del **VIP type**; los Customer-type prices se definen en pricing-settings.md y la cotización de la línea en sales.md.)

**Cuando** manejo mi negocio desde el celular, **quiero** mantener mis precios al día desde el celular, **para** dejar de llevarlos en la planilla y tener datos reales cuando lleguen las ventas.

**Cuando** compro, cosecho o cuento Stock, **quiero** registrarlo desde el celular en pocos toques, **para** saber qué tengo de cada producto, ver que uno se está acabando antes de que un cliente lo pida y saber cuánto me costaron los gramos que vendo o regalo. (Lo sirven acá el estado de la lista, la página del Product, su aviso de Stock bajo y "+ Stock entry", que en el celular está en la vista Stock de la lista; se define en `stock.md`.)

**Cuando** reviso lo que me queda de un Product, o miro lo que entró y salió de él, **quiero** que cada cantidad esté escrita en la Unit de ese Product ("1,25 kg", "5 u"), **para** leer mi stock tal como lo cuento, sin hacer cuentas de cabeza y sin confundir un conteo de unidades con gramos. (GH-1378 parte 3. Afina el job de stock de BRIEF.md bajo el criterio 4, "Assume nothing"; no es un job nuevo. Lo sirven acá la cifra de cada fila de la lista de Products, en la vista Stock del celular y en la computadora; el bloque de estado de la página de un Product, activo o archivado; sus filas de "Stock and entries"; "See all" y "All entries". Se define en `stock.md`.)

**Cuando** estoy por archivar o eliminar un Product, o leo sus filas de precio, **quiero** que cada cantidad esté escrita en la Unit propia de ese Product (o que no aparezca ninguna cifra cuando no se puede leer), **para** decidir a partir de lo que dice la pantalla y nunca de una cifra en gramos que no corresponde a cómo lo vendo.

Este afina, bajo el criterio 4 del BRIEF ("Assume nothing"), el job del final de la vida de un Product y el primer job de precios; no es un job nuevo (parte 2 de GH-1582, parte de GH-390). Lo sirven la oración de la confirmación de archivar de la página de un Product y la línea de Bulk de cada fila de precio, en la página activa, en la archivada y en el historial de precios. Antes, un Product en kilogramos con 2 kg decía "You have 2.000 g left" al archivarlo, y una fila de precio decía "From 1.250 g" aunque el Product se vendiera por unidad: quien vendía convertía la cifra de cabeza o dudaba de la pantalla, justo en el momento de decidir.

**Cuando** saco gramos de mi propio stock sin venderlos (para compartirlos en una fiesta y que la gente conozca el negocio, o para consumo propio), **quiero** registrarlos desde el celular en pocos toques (fecha, productos y gramos, el motivo), **para** mantener el stock correcto y ver en **Profit** cuánto me costó promocionar el negocio y mi propio consumo, sin registrar una venta que nadie hizo ni un **Adjustment** que se lea como Stock perdido. (Lo sirven acá "Take from stock" en la lista, en el celular dentro de su vista Stock, y en la página de un Product, y los Stock withdrawals de su "Stock and entries"; se define en `stock.md`.)

**Cuando** manejo mi negocio desde el celular entre pedidos o en medio de un chat con un cliente, varias veces al día, **quiero** la app organizada según lo que de verdad hago y cada cuánto, con todo lo de un producto en un solo lugar, **para** volver con el cliente en vez de buscar entre menús, y no preguntarme nunca cuál de varias pantallas tiene lo que necesito. (El job de navegación, navigation.md.)

**Cuando** abro Products en el celular, para ver qué tengo o para agregar un Product, **quiero** que la parte de arriba de la pantalla me diga dónde estoy, con "New product" y Settings siempre en el mismo lugar, **para** empezar a agregar un Product sin buscar el link en la lista.

Este es el job de navegación aplicado a la pestaña Products en el celular (GH-903), no un job nuevo. Lo sirve el bloque de título del celular. Antes, "New product" era un link dentro del cuerpo de la lista y su lugar cambiaba con la lista (vacía, con Products o solo archivados).

**Cuando** estoy en Products en el celular y necesito agregar algo nuevo que vendo, **quiero** ver la acción de agregar de inmediato y no confundirla nunca con mi avatar de Settings, **para** abrir New product de un toque sin abrir Settings por error.

Este afina el job del bloque de título de arriba (GH-1182), no es un job nuevo. Lo sirve la forma de la acción "New product" del bloque de título: el botón redondo neutro, porque la píldora con palabra no entra en la fila. Antes, un botón redondo verde "New product" quedaba junto al avatar verde de Settings y los dos se leían como dos círculos iguales; el dolor era confundir el avatar con la acción de agregar, no la falta de un camino.

**Cuando** abro Products en el celular para hacer una sola cosa, revisar y mandar el Catalog o registrar lo que entró o salió del Stock, **quiero** ver solo lo que necesita esa tarea y que esa vista se mantenga mientras trabajo, **para** llegar a la acción en una cantidad de toques fija y chica, sin pasar nunca por encima de la otra tarea.

Este es el job de navegación aplicado a la pestaña Products en el celular (GH-898, parte 2 de GH-845), no un job nuevo: sirve al job 3 del BRIEF (el Stock por Product queda bien) y al job 5 (los clientes nunca ven un precio viejo). Son dos situaciones distintas en la misma pestaña, ninguna más importante que la otra; Catalog se abre por defecto solo porque una visita nueva tiene que abrir en algún lado. "Mantener la vista mientras trabajo" es parte del job: volver de un formulario, de la página de un Product, de All entries o de Archived a la otra vista lo rompería. Lo sirve el segmento Catalog · Stock. Antes, el link anterior (hoy el botón "Publish catalog"), la línea de resumen y las acciones de Stock compartían una sola pantalla larga en el celular: una acción de Stock llevaba 2 toques pero quien vendía pasaba por encima de los bloques de la otra tarea. El toque de más para el Stock se acepta a propósito (**Phone first**).

**Cuando** estoy atendiendo a un cliente con el celular en la mano, **quiero** que la app se comporte como una app de celular (un formulario que llena la pantalla con su acción principal bajo el pulgar, y nada que necesite escondido detrás del teclado), **para** registrar un precio o editar un producto sin pelearme con la pantalla ni perder lo que tipeé. (El job del diseño en el celular, navigation.md, GH-319: lo sirven acá el formulario de precio, New product y los formularios de renombre, de aviso de Stock bajo y de Catalog attributes de un Product, dibujados en el celular por el único `Sheet` compartido.)

**Cuando** un cliente me pregunta qué tengo o cuánto cuesta algo, o entra mercadería, se acaba o cambia de precio, **quiero** abrir un producto y encontrar todo sobre él en su propia página (su stock y sus Stock entries, sus precios, su aviso de Stock bajo y cómo se muestra en el Catalog), que la lista me diga de un vistazo qué tengo, qué se está acabando y qué no puedo vender, y tener el Catalog de hoy a un toque de esa lista, listo para compartir desde el celular, **para** contestarle al cliente, registrar lo que entró y mandar un Catalog al día sin moverme entre pantallas, y que mis clientes nunca reciban un precio viejo ni un producto que no puedo vender.

Este es el job de navegación aplicado a los productos, el stock y el Catalog, no un
job nuevo; su situación principal es en medio de un chat, entre pedidos. Los jobs de stock y de Catalog siguen
en `stock.md` y `catalog.md`; la computadora es el mismo job en dos paneles.

**Cuando** abro Products en el celular, **quiero** ver en cada fila el precio del Product, si está agotado o bajo, y si está oculto del Catalog, **para** saber qué puedo ofrecer y qué necesita mi atención sin abrir cada Product.

Este afina para la fila de la vista Catalog del celular el job de arriba ("que la lista me diga de un vistazo"); no es un job nuevo (GH-846). Es un job de lectura, no de velocidad de venta, y la computadora conserva su lista sin pulido dedicado (**Phone first**). La parte 1 entrega solo el modelo puro de esa fila y su copy, sin ninguna pantalla que lo use; el job se juzga contra la fila que pone en pantalla la parte 2. Antes, quien vendía abría la página de cada Product o recorría las cifras de Stock de Products: el Stock status, la falta de precio y la marca de **Hidden product** no se leían juntos en una fila, y el **Pinned catalog** no ayuda porque deja afuera justamente los Products ocultos, agotados o sin precio.

**Cuando** abro uno de mis Products, casi siempre desde el celular entre otras cosas, **quiero** ver de un vistazo cómo está: cuánto tengo y si está ok, bajo o agotado, su precio de hoy, cuántos días me dura al ritmo actual y si mis clientes lo ven en el Catalog, y tener justo debajo lo que puedo hacer al respecto (registrar una Entry, poner un New price o Take from stock, o Restore cuando está archivado), **para** saber qué puedo ofrecer y qué hacer después sin buscar por toda la página.

Este afina el job de arriba para la página de un Product (GH-850, parte 1); no es un job nuevo. Sale del job de stock del BRIEF ("saber qué puedo ofrecer y cuándo un producto se está por acabar") y del job del Catalog, y sirve a cualquier Business, venda lo que venda. El bloque muestra solo términos del glosario: Stock, **Stock status**, Current price, **Days left** y **Hidden product**. Antes, el resumen estaba repartido en párrafos sueltos más una fila de marcas aparte, lejos de las acciones.

**Cuando** abro un Product, para revisarlo antes de una venta o antes de cambiarle el precio, **quiero** ver de un vistazo lo que cuesta hoy, **para** cotizarlo sin tener que deducir qué fila del historial rige.

Este afina para la página de un Product el primer job de precios de arriba (GH-991). Lo sirve la tarjeta Today's prices: el **List price** y, cuando corresponde, el Bulk price del Current price de hoy, las mismas cifras que usaría New sale. Es la tarjeta dentro de la que #969 va a agregar la fila de costo y la línea de margen. Antes, quien vendía leía el historial de precios fila por fila (las últimas 3 Price entries y "See all") y deducía cuál era el Current price; el bloque de estado da solo el List price, sin el Bulk price.

**Cuando** abro uno de mis Products desde el celular, **quiero** leer y cambiar sus precios, lo que muestra en el Catalog, su Stock y su aviso de Stock bajo, o archivarlo o eliminarlo, **para** dejar ese Product bien en pocos toques sin confundir nunca una acción segura con una permanente.

Este afina el job de la página de un Product para sus secciones (GH-850, parte 2); no es un job nuevo. Lo más frecuente es mirar o cambiar el Current price y registrar o corregir Stock entries o el Low-stock threshold; editar los Catalog attributes es ocasional, y archivar o eliminar, raro: por eso la acción de quitar queda última, discreta y sin título. Antes, varios botones e interruptores de las secciones figuraban como infractores de `touch-action` del **Mobile check** ("Archive product", "Delete this price", "Edit warning", "Edit catalog", "Warn when running low") y las cinco partes se leían pegadas unas a otras.

**Cuando** un producto que cargué por error, o uno con el que ya no trabajo, sigue apareciendo en mis
listas y selectores, **quiero** sacarlo desde el celular en pocos toques, eliminándolo si
nunca se movió y archivándolo si tiene historial, **para** que mis listas muestren solo lo que todavía
vendo, que no cambie ninguna cifra pasada de ventas, stock, costo ni Profit, y poder traerlo de vuelta exactamente
como estaba si vuelvo a venderlo.

Este es el job de productos y de navegación aplicado al final de la vida de un producto,
no un job nuevo. Antes, quien vendía solo podía ocultar ese producto del Catalog y
convivir con él en las listas, renombrarlo a algo como "NO USAR" o dejarlo agotado.

**Cuando** abro un producto que archivé, desde Archived, para ver qué era o para traerlo
de vuelta, **quiero** que su página se lea de un vistazo como archivada y de solo lectura, con todo lo que
tenía (resumen, marca de **Hidden product**, precios, stock y movimientos, aviso de Stock bajo, Catalog
attributes) todavía a la vista y Restore como su única acción segura, **para** decidir si
lo traigo de vuelta e irme sabiendo que no cambié nada por accidente. Y cuando elimino un
producto que nunca se movió, la eliminación se ve como lo que es: permanente.

Este afina el job del final de la vida de arriba para la página archivada y la eliminación de la página activa;
no es un job nuevo. Su público secundario es quien revisa en nombre del mantenedor
(design-capture.md), que aprueba la página archivada y Archived a partir de dibujos y
capturas de antes y después, no leyendo código. Antes, la página archivada dejaba afuera "Hidden",
el aviso de Stock bajo y los Catalog attributes, mostraba "Archived" con el mismo estilo que "Hidden" junto a
una marca de estado activa, se convertía en el Product activo en el lugar al tocar Restore, y no tenía dibujo,
fila del registro ni Product sembrado con el cual compararla.

**Cuando** trabajo en la app desde el celular, venda lo que venda, **quiero** que llame "products" a lo que vendo, **para** que la app se ajuste a mi negocio sin que yo traduzca sus palabras ni le elija una.

La situación principal es cualquier vendedor, el dueño incluido, en el trabajo diario desde el celular: registrar una venta, cargar stock, poner un precio, abrir la pestaña Products o la página de un producto, leer Home o Analysis. La segunda es el primer uso (Onboarding y Settings, que ya no preguntan "What you sell"); la tercera, los clientes que leen las líneas fijas del **Pinned catalog**. Antes, quien vendía convivía con "Variety / Varieties", que solo le servía a un negocio de cepas, sin ninguna alternativa que el producto admitiera.

# Products

Los **Product**s que vende un **Business** y el historial de precios de cada uno, que ve solo ese Business (ADR-0004). Toda otra capacidad lee los precios de acá: una **Sale** toma el **Current price** de su día, y el **Catalog** muestra el de hoy.

En pantalla, lo que vende un Business se llama siempre "Product" / "Products", igual para todo Business, los existentes incluidos; no hay ninguna configuración, columna ni campo de la API para elegir otra palabra (decisión del dueño del 2026-10-29, registrada en docs/adr/0075-the-screen-word-is-always-product-and-no-product-word-setting-exists.md, que reemplaza solo la oración de pantalla de ADR-0061). El nombre de este archivo, las rutas del front `/varieties/*`, las columnas `variety_id` (hasta que se renombre la tabla `variety`) y los ids del registro de diseño son identificadores y no cambian (ADR-0061).

Products es la única pantalla de un Product. Su lista y la página de cada Product reúnen:
- los precios del Product (acá);
- su **Stock**, sus **Stock entry**, sus **Stock withdrawal** y su **Low-stock threshold** (`stock.md`);
- sus **Catalog attributes** (`catalog.md`).

Qué campos de precio muestra y guarda una **Price entry** sigue los **Pricing settings** del Business (pricing-settings.md). Products es una pestaña (navigation.md). Reemplazó a la antigua pestaña Stock, a la vieja pantalla Catalog y a las viejas pantallas de Products (las anteriores a esta pestaña); sus rutas responden como una dirección desconocida (navigation.md, Direcciones retiradas). También cubre el final de la vida de un Product: un Product sin **Product history** se puede eliminar, y uno con historial se puede archivar y restaurar más adelante, sin que se mueva ninguna cifra pasada. En el celular, la lista se divide en dos vistas, Catalog y Stock, con el segmento Catalog · Stock (GH-898).

Criterios de éxito:

1. Preguntar el precio de un Product en un día responde la Price entry vigente ese día: la última
   con fecha de vigencia en ese día o antes. Un día anterior a la primera Price entry no tiene precio.
2. Un cambio de precio nunca reescribe el pasado: es una Price entry nueva desde su propia fecha. Un error de tipeo
   se corrige eliminando la Price entry equivocada, y vuelve a regir la anterior (ADR-0003).
3. Dos Products de un Business nunca comparten nombre, sin importar mayúsculas, minúsculas ni espacios; dos
   Businesses pueden tener cada uno un Product con el mismo nombre. Un **Archived product** conserva su
   nombre.
4. Todo lo de acá, incluido eliminar una Price entry equivocada, se hace desde el celular sin ninguna llamada a la API
   a mano.
5. Products dice por sí sola, por forma y palabra y nunca solo por color, cuándo un Product
   está agotado o por debajo de su umbral (`stock.md`, criterio 4). La línea de resumen
   nunca queda en blanco.
6. **Un producto, una página**: el Stock de un Product y sus movimientos (Stock entries y
   Stock withdrawals), precios, aviso de Stock bajo y
   Catalog attributes se ven y se editan desde su página, y desde ninguna otra pantalla. Toda
   edición ahí termina en un guardado explícito, así quien vende siempre sabe que un cambio quedó guardado.
7. **Toques fijos** (GH-898): desde cualquier **Tab root** del celular, publicar el Catalog es cosa de 2 toques como máximo
   (Products → "Publish catalog"; la pantalla del Catalog sigue en `/varieties/catalog` y en Settings → Integrations, ya no desde un link de Products), y el formulario de Stock entry y el de Stock withdrawal en 3 como máximo (Products → "Stock" →
   "+ Stock entry" o "Take from stock"). Una computadora nunca necesita más que el celular; sin segmento, ahí siguen en 2.
   Una Stock entry iniciada desde la página de un Product tiene ese Product
   elegido, con "Initial stock" preseleccionado solo cuando no tiene Stock entries. navigation.md es el único lugar del presupuesto (criterios 1 y 43).
8. **Nada perdido, nada inventado**: todo lo que quien vendía podía hacer en las antiguas pantallas Stock,
   Catalog y Products sigue al alcance; cada ruta vieja responde como una dirección desconocida
   (navigation.md, Direcciones retiradas); ningún link apunta a una pantalla que no existe.
9. **Fuera del camino en pocos toques**: desde la propia página de un Product, en celular y computadora, quien
   vende lo saca de toda lista y selector. La app ofrece Delete solo cuando el
   Product no tiene historial, y Archive en el resto de los casos. Nunca ofrece una eliminación que va a ser
   rechazada.
10. **Los libros no se mueven**: después de archivar, cada Sale pasada y sus **Sale line**, cada cifra de Stock,
    **Cost of goods sold**, **Stock shortfall**, Profit, **Cash**, cifra de Analysis y **Balance** de
    **Customer** se lee exactamente igual que antes, al peso y al centésimo de gramo.
11. **Vuelve entero**: restaurar trae el Product de vuelta con sus precios, Stock,
    Stock entries, Low-stock threshold, Catalog attributes y marca de Hidden product intactos, y de vuelta en
    cada lista y selector en que califica.
12. **Decide el dominio**: la eliminación de un Product con historial la rechaza el propio
    dominio, no solo la oculta la UI.
13. **Los Archived products se siguen encontrando**: quien vende siempre puede ver lo que archivó y
    restaurarlo.
14. **Nada nuevo en las reglas que ya rigen**: los Businesses siguen aislados (ADR-0004);
    cada estado se dice con palabra y forma, nunca solo con color, en los dos temas; los toasts
    no llevan datos.
15. **Solo se ven mis reglas, y cambiar de interruptor no pierde nada** (pricing-settings.md):
    - Con Bulk price desactivado, no se muestra ningún Bulk price ni **Bulk minimum** en el formulario de precio ni en la página del Product.
    - Con Customer types desactivado, o en un Business sin su VIP type, no se muestra ningún VIP price.
    - Al volver a activarlos, se muestra otra vez cada Bulk price y VIP price guardado.
16. **El formulario de precio se ve como se diseñó**: coincide con `docs/product/design-system/pantallas/` en el celular y la computadora, en los dos temas:
    - en la computadora, un modal sobre la página del Product, nunca una página propia;
    - un "$" antes de cada monto en pesos (**List price**, Bulk price y VIP price; nunca el Bulk minimum);
    - la fecha de vigencia se muestra por defecto como un chip "Today".
17. **Un precio desde hoy en la menor cantidad de toques**: registrar una Price entry que rige desde hoy nunca exige abrir un selector de fecha. Elegir otra fecha sigue siendo posible.
18. **Un mensaje, una fuente**: cada mensaje que se muestra en más de una pantalla ("Check the grams entered" en los formularios de precio, de Stock entry y de Stock withdrawal) tiene una sola fuente, y también la tiene el toast "Price saved". Lo que lee quien vende no cambia en ningún lado.
19. **Se lee como archivado, nada oculto**: la página de un Archived product dice "Archived" en
    palabras, y "Hidden" cuando el Product está oculto. Muestra su bloque de estado, precios, Stock y
    movimientos, aviso de Stock bajo y Catalog attributes, todo de solo lectura, sin ninguna acción salvo
    Restore. Ningún estado se dice solo por color, en ninguno de los dos temas. Restaurar sigue cumpliendo
    los criterios 10 y 11.
20. **El peso justo en cada acción**: "Delete product" (un Product activo sin
    historial) se dibuja como una acción destructiva; Restore se dibuja como una acción segura, sin
    confirmación.
21. **Aprobado con evidencia**: la página archivada y Archived tienen dibujos en
    `pantallas/` en celular y computadora, claro y oscuro; la app de ejemplo siembra un Archived
    product; `scripts/design/screens.json` lista las dos páginas; las capturas de antes y después
    (ADR-0042) se adjuntan al PR con cada diferencia listada.
22. **Una sola palabra en pantalla**: ningún texto de pantalla, nombre accesible, línea fija del Catalog o del bot, mensaje de la API que llega a una pantalla, salida de un script del **Operator** ni etiqueta de un informe dice "variety"/"varieties", ni "variedad"/"variedades" en ninguna entrada del **Copy module**. Dice "Product" / "Products".
23. **Ninguna palabra que elegir**: Settings y el Onboarding no muestran "What you sell". Ninguna ruta, campo de esquema ni columna guarda ni sirve una palabra elegida por el Business.
24. **Los Businesses existentes cambian sin hacer nada**: el del dueño incluido, ven "Product" / "Products" sin ninguna acción de su parte, y ninguno de sus datos cambia (nombres de los Products, Notes, Catalog header and footer guardados, **Expense category**s).
25. **El flujo del celular no paga nada**: registrar una venta sigue llevando menos de un minuto y cada pantalla conserva su lugar en la **Navigation**. Solo cambia la palabra.
26. **El VIP price no cambia para quien vende** (parte customer-type prices): en un Business con su VIP type, el campo "VIP price", su rechazo, la sección Prices y el historial de precios se leen igual que antes, aunque el VIP price ahora se guarda como el Customer-type price del VIP type; y a cada VIP customer se le cobra lo mismo que antes (pricing-settings.md, criterio 3).
27. **Una fila de título en el celular** (GH-903, GH-1182): a 320 y 246 px, en claro y oscuro (y a 320 px con el texto al 130 %), "Products", la acción "New product" y el avatar de Settings van en una sola línea; cada objetivo mide al menos 44×44 px, cada separación al menos 8 px, y nada envuelve, se achica, se superpone, se recorta ni se desplaza de costado. La acción es el botón redondo neutro solo con ícono, porque la píldora con la palabra "Product" no entra; lo decidió una sola medición y la forma sale igual en todo ancho de celular.
28. **Uno de cada uno en cada ancho**: la pantalla muestra exactamente un título "Products" y una sola acción "New product". En el celular esa acción está en el bloque de título en todo estado de la lista y nunca en el cuerpo; a 900 px y más, Products dibuja los mismos elementos que antes.
29. **Se ve como el dibujo**: la **Design capture** de `Productos` y `ProductosOscuro` a 414×844 se lee bien contra el dibujo, y el **Mobile check** no suma ningún infractor.
30. **Cruzar 900 px no pierde nada**: con New product abierto, cruzar 900 px en cualquier sentido deja el formulario abierto con lo tipeado.
31. **Cada vista, solo su tarea** (GH-898, celular): la vista Catalog muestra "Publish catalog" (nunca deshabilitado, con a lo sumo una línea debajo) y las filas o el estado vacío, sin línea de resumen ni acciones de Stock; la vista Stock muestra la línea de resumen, "+ Stock entry", "Take from stock", las filas o el estado vacío, "All entries" y "Archived (N)", sin "Publish catalog". El aviso, la falla y Loading se muestran una sola vez, también a través de un cambio de vista, y ninguna palabra de vacío ni cifra aparece antes de que los datos estén listos.
32. **La vista se mantiene mientras trabajo** (GH-898): volver de un formulario, de la página de un Product, de All entries o de Archived deja a quien vende en la vista que dejó; después de guardar una Stock entry sigue en Stock con "Entry saved". Una recarga conserva la vista. Una visita nueva, la pestaña Products, Delete y el Restore del último Archived product abren Catalog. Pasar de Stock en el celular a la computadora y volver al celular sigue en Stock.
33. **El segmento se toca y se lee bien** (GH-898): cada opción es una píldora de 32 px dentro de un botón de 44 px; la marcada es rellena y de peso mayor, con `aria-pressed`, nunca solo por color; el grupo se llama "Products view" y las opciones "Catalog" y "Stock". Cambiar de vista no agrega una entrada al historial y la vista nueva empieza arriba.
34. **La computadora no cambia** (GH-898): a 900 px y más, el marcado, las clases y el comportamiento de Products son los de antes, y la disposición de la computadora nunca importa `productsSegment.ts`. Ninguna lista de infractores, tolerancia, `CONTENT_SHIFT_PX` ni control se agranda, y ninguna fila del registro se marca not-captured.
35. **Dos círculos nunca iguales** (GH-1182, regla del dueño del 2026-11-26, Q34): en el bloque de título del celular, el verde está solo en el avatar de Settings. La medición de `web/e2e/productsHeader.spec.ts` con la píldora "Product" puesta dio que no entra (necesita 247,8 px y hay 198 a 246 px, 49,8 px de menos; a 320 px con el texto al 130 % necesita 292,8 px y hay 272, 20,8 px de menos), así que salió el botón redondo neutro, que es el dibujado en Clientes.dc.html (superficie con borde, ícono en tinta), nunca verde, en los dos temas y en todo ancho de celular. Se distingue del avatar por color, por su borde y por mostrar un ícono en lugar de iniciales.
36. **Misma acción, mismo nombre** (GH-1182): la acción abre New product y su nombre accesible sigue siendo "New product"; todo texto sale del Copy module en inglés, ningún texto en español del dibujo se publica y no se agregó ninguna clave.
37. **Medido, no supuesto** (GH-1182): el PR registra qué forma eligió la medición, con el ancho necesario y el disponible de cada celda, y adjunta las Design captures, claras y oscuras, a 320, 375 y 430 px contra `Productos` / `ProductosOscuro`; las tres muestran el mismo bloque de título.
38. **Cómo está, de un vistazo** (GH-850): en el viewport del celular, la cabecera, el bloque de estado y las acciones se ven sin desplazarse, en la página activa y en la archivada. En el bloque, el Stock y su Stock status se leen por palabra y forma, nunca solo por color; el precio de hoy o "No price" siempre; Days left cuando corresponde (no con Stock en cero o menos, ni cuando no salió nada en 30 días); y Hidden cuando se sabe.
39. **Todo sigue ahí, en el orden nuevo** (GH-850): cada acción y sección de antes sigue en la página, en el orden cabecera, bloque de estado, acciones, Today's prices (desde GH-991), Photo (desde GH-2329, solo cuando el Product tiene foto; `product-photo.md`), Prices, In the catalog, Stock and entries, Low stock warning y la acción de quitar. No se agrega ni se pierde nada más; se ve exactamente una de "Delete product" o "Archive product", y un Archived product ofrece solo Restore.
40. **El bloque no salta** (GH-850): mientras carga no muestra ningún dígito, símbolo de moneda ni "Hidden", y al asentarse el contenido se mueve alrededor de 0 px. Cuando no se sabe si el Product está oculto, no muestra ninguna marca que no pueda respaldar.
41. **Ninguna palabra cambia** (GH-850): cada texto del bloque y de la página ya existía, en inglés; no se agrega ninguna clave del Copy module. La computadora conserva la misma página sin pulido dedicado (**Phone first**). (Rige para GH-850; la tarjeta Today's prices de GH-991 agrega sus propias claves, criterio 47.)
42. **Cada sección, su propio bloque** (GH-850, parte 2): en el celular, Prices, In the catalog, Stock and entries, Low stock warning y la acción de quitar se leen cada uno como su propio bloque, en claro y oscuro, solo con tokens. Cada sección conserva su `<section>`, la clave y el texto de su `h2` (`COMMON_TEXT.prices`, `VARIETIES_TEXT.enElCatalogo`, `VARIETIES_TEXT.stockYEntradas`, `VARIETIES_TEXT.avisoDeStockBajo`, en ese orden) y su propio formulario y guardado; desde GH-991, la tarjeta Today's prices va antes de ellas con su propio `<section>` y `h2`; desde GH-2329, cuando el Product tiene foto, la sección Photo va entre Today's prices y Prices, con su propio `<section>` y `h2` (`product-photo.md`). La página archivada toma el mismo aspecto sin ganar ninguna acción.
43. **Al alcance del pulgar** (GH-850, parte 2): cada botón e interruptor rediseñado de las secciones mide al menos 44×44 px, no deja seleccionar texto y no espera un doble toque. A 320 px o con el texto al 130 %, una fila donde el control no entra crece o envuelve: el control conserva su tamaño y su etiqueta, nada se achica ni se recorta y la página nunca se desplaza de costado (D-8ecb8c1d rige solo las filas de título). El Mobile check no suma ningún infractor ni agranda ninguna lista ni tolerancia, y cada celda de `touch-action` que ahora pasa sale de cada pantalla que la lista, `VariedadDetalle` y `VariedadRenombrar` incluidas.
44. **El peso justo en cada sección** (GH-850, parte 2): las acciones propias de las secciones ("New price", "Edit catalog", "Edit warning" y la que ya muestre Stock and entries) comparten un mismo peso secundario, igual en cada sección, para no competir con las acciones de arriba de la página; "See all" es un link de texto discreto; "Delete this price" y la eliminación y la edición de una Stock entry, donde se dibujan, son controles neutros y discretos. El estilo permanente queda solo para "Delete product" (criterio 20), y "Archive product" se ve no destructivo, sin texto agregado.
45. **Nada cambia en lo que se puede hacer** (GH-850, parte 2): ningún comportamiento ni clave del Copy module nuevos, ni token nuevo. Las Price entries siguen sin edición, solo con eliminación; los Catalog attributes se editan solo acá ("Save the catalog") y son de solo lectura con `readOnly`; las Stock entries se siguen agregando, editando y eliminando; el umbral conserva su interruptor y su guardado ("Warning saved"); "New price" y "See all" siguen; la acción de quitar sigue última, discreta y sin título, con su confirmación y sus palabras de siempre.
46. **La fila de la vista Catalog, de un vistazo** (GH-846, parte 1: solo el modelo, que todavía ninguna pantalla usa; el job se juzga con la fila que pone en pantalla la parte 2):
    - la fila muestra el List price en la Unit del Product (`priceWithUnit`) y el **Money format** del Business, y agrega el Bulk price solo con Bulk price activado en los Pricing settings y cuando el Current price tiene uno;
    - un Product sin Current price dice "No price" con "A product needs a price before you can sell it.", y nunca parece costar $0;
    - solo "sold out" y "low" llevan marca, siempre con su palabra y nunca solo por color; "ok", "no entries" y un estado faltante no llevan ninguna;
    - el nombre accesible dice, en este orden: nombre, línea de precio (con la ayuda cuando no hay precio), palabra de estado y "Hidden"; una parte que no corresponde se va junto con su separador;
    - no se agrega ninguna unidad, símbolo de moneda ni decimales literales (**Assume nothing**), y todo el texto vive en el Copy module, en inglés y con su gemelo en-XA.
47. **El precio de hoy, sin leer el historial** (GH-991): en la página de un Product, activa o archivada, la tarjeta Today's prices muestra, sin desplazarse hasta el historial, el Current price de hoy:
    - el List price ("Price per {Unit}", o "Price" si la Unit del Product falta o es desconocida, según `product-unit.md`) y, solo con Bulk price activado y cuando la Price entry de hoy tiene uno, el Bulk price ("Bulk price"), sin Bulk minimum; si no, la fila del List price queda sola, sin ninguna línea "no bulk price";
    - las cifras son las que usaría New sale hoy: el mismo Current price y el mismo Money format;
    - sin Current price hoy, la tarjeta sigue y muestra una sola línea, "No price for today.", sin cifra ni control, nunca $0;
    - no agrega ninguna acción: New price, el historial de precios y "See all" funcionan exactamente como después de #965.
48. **Cada cifra de stock, en la Unit de su Product** (GH-1378 parte 3; la regla completa está en `stock.md`, criterio 23):
    - en la lista de Products (vista Stock del celular y computadora), en el bloque de estado de la página de un Product (activa y archivada), en sus filas de "Stock and entries", en "See all" y en "All entries", un Product en `kilogram` y uno en `unit` muestran su propia abreviatura en cada cifra de stock y nunca "g", el Stock negativo y en cero incluidos;
    - un Product en `gram` no muestra ninguna diferencia visible; el único cambio es el espacio no separable entre la cifra y "g";
    - una cantidad ilegible o una Unit desconocida en la respuesta de Stock o de movimientos muestra el estado de error genérico en cada una de esas pantallas, nunca una cifra a medias ni un gramo supuesto;
    - la página de un Product, activa o archivada, no gana ninguna línea de agotado.
49. **Quitar y precios, en la Unit del Product** (parte 2 de GH-1582):
    - la oración de la confirmación de archivar y la línea de Bulk de una fila de precio escriben la cantidad con la misma cifra que las cifras de stock de las pantallas de un Product ("2 kg", "5 u", "1.250 g", con punto de miles) y la misma abreviatura que el Catalog; el texto del Catalog ("1250 g", sin punto de miles) no es la referencia de la cifra;
    - un Product en `gram` se lee como hoy, salvo el espacio no separable (U+00A0) antes de "g";
    - cuando la Unit o la cifra no se pueden leer, no aparece ningún número ni ninguna "g": "It still has stock. If you archive it, …", "It has a shortfall. If you archive it, …" o "Bulk price: $X" (decisión de diseño B del dueño en GH-1582);
    - una fila sin Bulk price o sin Bulk minimum sigue sin línea de Bulk, la línea sigue oculta con Bulk price desactivado, y un Product sin lectura de Stock o con Stock en cero sigue con "If you archive it, …" solo;
    - vale en la página de un Product, en la de un Archived product (sus filas de precio) y en el historial de precios, y nada más de lo que ve quien vende cambia.

## Comportamiento

- **Product**: un nombre, sin espacios al principio ni al final, con los espacios internos colapsados, de hasta 60 caracteres. Renombrarlo conserva sus precios. Los Products se listan por nombre.
- **La palabra en pantalla**: "Product" / "Products" (y sus compuestos: Product history, Archived product, Hidden product, la pestaña Products), a través del Copy module, igual para todo Business sin importar su **Stored language** ni su historia. No hay ninguna configuración de la palabra, ni en Settings ni en el Onboarding (docs/adr/0075-the-screen-word-is-always-product-and-no-product-word-setting-exists.md).
  - Los textos visibles de esta capacidad dicen, entre otros: "Products", "New product", "Delete product", "Archive product", "N products · all ok", "Back to Products", "‹ Products", "Catalog", "Stock" (las opciones del segmento del celular, con el nombre de grupo "Products view"), "Today's prices" y "No price for today." (la tarjeta de la página de un Product), y los toasts "Product saved", "Product deleted", "Product archived" y "Product restored".
  - Lo que no cambia: los datos de quien vende (nombres, Notes, Catalog header and footer guardados, Expense categories), las rutas del front `/varieties/*`, los ids del registro de diseño y los identificadores del código (ADR-0061). Las demás palabras propias de un solo tipo de negocio (gramos, "g", **Indica share**, **Aroma**, 🌿) quedan para #420 y #390, así que una pantalla puede leer "Product" junto a "g" o "% indica" por ahora; ningún texto nuevo de esta capacidad agrega una.
  - **Desde la parte 3 de GH-1378** las cifras de stock de la lista, del bloque de estado, de "Stock and entries", de "See all" y de "All entries" ya van en la Unit de su Product, y **desde la parte 2 de GH-1582** también la oración de la confirmación de archivar ("You have 2 kg left.") y el Bulk minimum de cada fila de precio ("From 1,5 kg · $ 12.000"), con textos sin cifra cuando la Unit o la cifra no se pueden leer. Siguen en gramos, como brechas conocidas y no defectos, hasta su propia parte: el aviso de Stock bajo, hasta #1377; y la confirmación de eliminar una Stock entry (`EntriesList.tsx:171`), hasta #1376. Por eso la página de un Product que no está en `gram` puede mezclar Units por ahora, y eso se ve: la Unit se elige en New product y en Edit product.
- **Price entry**: una fecha de vigencia y un List price por gramo en pesos enteros. Opcionalmente, también tiene:
  - un Bulk price por gramo con su Bulk minimum en gramos (hasta dos decimales). Los dos van juntos o ninguno, y el Bulk price es menor que el List price;
  - un VIP price por gramo, mayor que cero, con hasta los decimales del **Money format** del Business, y menor que el List price de esa Price entry. Es independiente del Bulk price y del Bulk minimum (una Price entry puede tener cualquiera de los dos solo) y nunca se compara con el Bulk price.

  Todo monto es mayor que cero.
- **Dónde se guarda el VIP price** (ADR-0059, pricing-settings.md): lo tipeado en "VIP price" se guarda como una fila de **Customer-type price** del **VIP type**, con la fecha de la Price entry y atada a ella. La columna `price_entry.vip_price` queda congelada y no se vuelve a escribir ni a leer. La sección Prices y el historial de precios leen el VIP price de esa fila, y la API lo sigue respondiendo en el mismo campo `vip_price`, con la misma forma. La Price entry de hoy de un Product también responde `type_prices` (cada Customer type con su precio vigente), que New sale usa para cotizar por tipo (sales.md); en esta parte solo existe el del VIP type.
- **Un VIP price igual o mayor que el List price** se rechaza con el rechazo `CustomerTypePriceNotBelowList`, que conserva su mensaje fijo y su código de rechazo de siempre (`variety.vip_price_not_below_list`, ADR-0008) y nunca repite el monto (ADR-0005).
- **Reglas desactivadas** (pricing-settings.md):
  - Una Price entry registrada mientras Bulk price está desactivado no guarda ningún Bulk price ni Bulk minimum, y una registrada mientras Customer types está desactivado, o en un Business sin su VIP type, no guarda ningún VIP price, mande lo que mande el pedido (se descarta sin rechazo y la Price entry se guarda). No se copia nada de una Price entry anterior.
  - Las Price entries anteriores conservan lo que guardaron.
  - Cuando se vuelve a activar una regla, el Current price no muestra línea de Bulk ni de VIP si su Price entry no la tiene; quien vende registra una Price entry nueva si quiere una.
  - **Un Business sin VIP type** (abierto después de los Customer types, o que eliminó el suyo) no muestra ningún VIP price, ni en el formulario ni en Prices ni en el historial: los VIP prices congelados que tuviera en `price_entry.vip_price` no se migraron a ninguna fila porque ningún Customer pudo ni puede pagarlos; siguen guardados tal cual y salen en el **Business export**. No hay aviso.
- Una Price entry por Product por fecha de vigencia; una segunda en la misma fecha se rechaza.
- **Sin ediciones**: una Price entry nunca se edita, su VIP price incluido. Una Price entry nueva la reemplaza desde su propia fecha (ADR-0003). Un VIP price rige solo mientras su Price entry es el Current price: una Price entry posterior sin VIP price lo termina desde su propia fecha.
- **Eliminar una Price entry** (`DELETE /api/products/{id}/prices/{entry_id}`, ADR-0003): cualquier Price entry se puede eliminar, incluida la que rige hoy. En la misma escritura se eliminan las filas de Customer-type price atadas a ella. Vuelve a regir la anterior, con su propio VIP price.
- La representación propia de un Product lleva su Current price de **hoy**, `null` cuando no tiene. Hoy es el día del negocio en hora de Argentina. Las respuestas llevan lo guardado, junto con los interruptores del Business; las pantallas ocultan lo desactivado.
- El historial de precios lista primero la Price entry más nueva.
- **Low-stock threshold**: una cantidad opcional, mayor que cero, en la Unit del Product, con los decimales que esa Unit admite, que se fijan o se desactivan por Product. Desactivado significa que el Product no tiene ninguno; no se conserva ningún monto anterior. Sus reglas y el **Stock status** están en `stock.md`.

### Eliminar y archivar un Product

- **Historial**: Product history es cualquier Sale line del Product (los **Gift** y los Special price
  incluidos) o cualquier Stock entry de él (de cualquier origen: **Purchase**, **Harvest**, **Opening stock** o un Adjustment de
  cualquiera de los dos signos), o cualquier línea de Stock withdrawal de él (**Promotion** u **Own use**). Se calcula
  en el momento y nunca se guarda.
- **Qué no es historial**: las Price entries (con sus Customer-type prices), el Low-stock threshold, los Catalog attributes y la foto del
  Product (`product-photo.md`). Un Product eliminado se los lleva con él, la foto incluida: primero las filas de Customer-type price, después las Price entries.
- **El historial decide qué acción se ofrece**, calculado cuando se lee la página: Delete
  sin historial, Archive con historial. Solo Delete está protegido por el dominio.
- **Delete**: solo para un Product sin historial. El Product desaparece para siempre.
  - Una vez que quien vende elimina la última Sale o la última Stock entry del Product, Delete se vuelve a
    ofrecer.
  - Una eliminación con historial la rechaza el dominio con su propio rechazo con código en
    `contract.json` (ADR-0008), sin repetir ningún nombre ni monto (ADR-0005).
  - El control y la eliminación son una sola escritura protegida: una Sale o una Stock entry que un socio registra en
    el mismo momento o bien bloquea la eliminación o bien se rechaza como "That is gone". Nunca queda nada
    huérfano.
  - Un Product que ya no existe responde 404 y sigue accounts.md: "That is gone. The list is up to date."
- **Archive**: se ofrece para un Product con historial. Sale de toda lista y selector pero
  sigue en los libros.
  - Archive nunca se rechaza por tener o no tener historial. Si la última Sale o
    Stock entry del Product se eliminó después de que cargó la página, tocar "Archive product" igual lo archiva;
    se puede eliminar más adelante restaurándolo primero. Un Archived product también puede perder
    todo su historial mientras está archivado (si se elimina su última Stock entry o Sale); se aplica el mismo camino.
  - Archivar un Product ya archivado no cambia nada; uno que ya no existe responde "That is gone. The list is up to date."
  - Se permite con Stock mayor, igual o menor que cero, siempre después de una confirmación.
  - Archivar y restaurar nunca crean una Stock entry y nunca cambian el Stock, los **Lot**, el Cost
    of goods sold, el **Pending cost**, los precios ni ninguna otra cifra.
  - Archivar y ocultar son independientes: archivar conserva la marca de Hidden product, y restaurar
    la devuelve como estaba.
  - Archivar y restaurar son disparadores del **Upkeep** del Pinned catalog
    (pinned-catalog.md).
- **Un Archived product queda afuera de**:
  - la lista de Products y su línea de resumen;
  - What you have left de Home (results.md);
  - el selector de Product de New sale (`sales.md`);
  - el selector de Product del formulario de Stock entry (`stock.md`);
  - el formulario de Price entry;
  - el texto del Catalog y la lista "Lo que no sale" de la pantalla del Catalog (`catalog.md`);
  - el Pinned catalog.
- **Los registros pasados lo conservan, por su nombre a secas, sin etiqueta "Archived" y sin ninguna cifra
  cambiada**: Sales y el detalle de una Sale, la cuenta del Customer, All entries,
  las filas de Product de Analysis y cada cifra de semana, mes y desde el inicio, el
  Profit y el Cash de Results, y el **Business export** (que guarda la marca de archivado como un hecho
  guardado).
- **Los registros existentes siguen siendo manejables** (ADR-0009): una Stock entry de un Archived product se puede
  editar o eliminar desde All entries; una Sale que contenga uno se puede eliminar,
  Undo incluido; Assign customer sigue funcionando. Una edición de Stock entry puede conservar el Archived
  product que ya tiene, pero nunca puede pasar la Stock entry a otro Archived product distinto.
- **No se registra nada nuevo contra un Archived product**: ninguna Sale line, Stock entry ni
  Price entry; esa referencia responde como inexistente. Un formulario que quedó abierto mientras un socio
  archiva el Product se rechaza al guardar con la regla "That is gone" de accounts.md y
  conserva el resto de lo tipeado donde la pantalla lo permite. En New sale la línea muestra
  el mensaje genérico de inexistente y el formulario sigue abierto (la regla de sales.md para un Product que no se
  encuentra).
- **Nombres**: un Archived product mantiene su nombre reservado bajo la regla de unicidad (sin importar
  mayúsculas, minúsculas ni espacios).
  - Agregar o renombrar un Product con ese nombre se rechaza en línea con su propio rechazo
    fijo: el nombre pertenece a un Archived product, que se busque en Archived. No repite
    nada de lo tipeado.
  - Un Archived product solo se puede renombrar después de restaurarlo, así que restaurar nunca
    choca: Restore no tiene rechazo por choque de nombre ni estado de error propio. Su único
    otro resultado es el "That is gone." de accounts.md para un Product que ya no existe.
  - El nombre de un Product eliminado queda libre de inmediato.

### Rutas

- Las rutas son las de `scripts/design/screens.json`: `/varieties`,
  `/varieties/{low}`, `/varieties/catalog`, `/varieties/entries`,
  `/varieties/entries/new`, `/varieties/entries/{id}` (editar una Stock entry),
  `/varieties/{low}/entries` (el "See all" de Stock entries y Stock withdrawals de un Product),
  `/varieties/{low}/prices`, `/varieties/{low}/prices/new`, `/varieties/new` y
  `/varieties/archived` (la tarjeta Archived). La página de un Archived product es la misma
  `/varieties/{low}`, de solo lectura. Son identificadores y no cambian con la palabra de pantalla (ADR-0061).
- La vista Catalog o Stock del celular no es una ruta: vive solo en el estado de la entrada del historial, nunca en un path, una consulta ni el almacenamiento del dispositivo, y no se agrega ni se redirige ninguna dirección del front (GH-898).
- Recargar cualquiera de ellas abre la pantalla, nunca la respuesta de la API (ADR-0024 y
  ADR-0033 rigen las rutas compartidas con la API).
- Las rutas viejas (`/variedades`, `/mi-stock`, `/mi-stock/nueva-entrada`,
  `/mi-stock/entradas/{id}`, `/catalogo` y toda otra ruta de las antiguas Stock, Products o
  Catalog) responden como una dirección desconocida (navigation.md, Direcciones retiradas).

### En pantalla: la lista de Products (`Products`)

- **Un Tab root** (navigation.md). En una computadora son dos paneles: la lista a la izquierda y la
  página del Product seleccionado a la derecha.
  - **En una computadora**, abrir Products sin nada seleccionado selecciona automáticamente el primer
    Product sin archivar por nombre, así siempre hay una cifra a la vista; esto no cuenta
    como toque, y elegir otro Product lo reemplaza. Sin Products, el panel derecho
    no tiene nada que pueda leerse como dato.
  - Archivar o eliminar el Product seleccionado selecciona el siguiente por nombre, si no el
    anterior, si no el estado vacío.
  - **En el celular**, la lista es la pantalla; nunca abre un Product por su cuenta.
  - Un Product seleccionado que ya no existe sigue la regla "That is gone." de accounts.md.
- **Dos disposiciones, un solo cuerpo**: la pantalla elige con el único valor `computer` de `useViewport()`, el mismo que pasa al cuerpo como `view.computer`, así que cruzar 900 px nunca muestra las dos disposiciones ni ninguna.
  - **En la computadora** (900 px y más), la misma de antes: el título "Products" y el avatar "Settings" arriba, "New product" como acción con ícono y texto en las acciones de la lista, y en un solo cuerpo "Publish catalog" (en el lugar del viejo link), la línea de resumen, "+ Stock entry", "Take from stock", las filas, "All entries" y "Archived (N)", sin segmento. Las filas abren un Product reemplazando el paso del historial de navegación.
  - **En el celular** (menos de 900 px), el bloque de título de abajo, el segmento Catalog · Stock, los avisos y, debajo, el cuerpo de la vista elegida, sin ningún link "New product". Las filas agregan un paso al historial de navegación.
- **El bloque de título del celular** (GH-903, GH-1182): un `div` que se desplaza con la pantalla, nunca un `header` y nunca fijo ni pegajoso, con una sola fila que no envuelve. En orden:
  - el título "Products" (`h1`), que toma el ancho libre;
  - nada para "Publish catalog": ningún elemento ni espacio; el lugar queda reservado para una parte posterior;
  - el botón "New product": redondo y neutro, solo con el ícono `agregar`, el dibujado en Clientes.dc.html: superficie con un borde de 1 px e ícono en tinta, en los dos temas, nunca verde. Tiene un objetivo de 44×44 px (el borde va por dentro y no lo achica), nombre accesible "New product" y abre New product. No deja seleccionar texto, no espera un doble toque y tiene el estado presionado compartido de los botones redondos solo ícono.
    - Por qué esta forma: la regla del dueño del 2026-11-24 (icon-and-text-rule.md) pide la píldora con palabra dibujada en Productos.dc.html / ProductosOscuro.dc.html (el ícono `agregar` y la palabra "Product", verde) cuando entra en la fila a 320 y 246 px en los dos temas, sin achicar el título ni el avatar, sin bajar las separaciones de 8 px ni el objetivo de 44 px; la medición de GH-1182 dio que no entra, así que sale el botón redondo (D-8ecb8c1d), y por la regla del dueño del 2026-11-26 (Q34) ese botón es el neutro. La medición se hizo una sola vez y la forma es la misma en todo ancho de celular, sin cambiar en vivo según el ancho.
    - En este bloque el verde está solo en el avatar de Settings, así que dos botones redondos nunca se ven iguales: el botón se distingue del avatar por color, por su borde y por mostrar un ícono en lugar de iniciales. Antes (GH-903) era un botón redondo verde relleno con --boton, que se leía igual que el avatar;
  - el avatar "Settings", un disco de 36 px dentro de un objetivo de 44 px; es la entrada a Settings desde el celular.

  Se ve igual en todo estado de la lista (Loading, vacía, con Products, solo archivados, falla). Ningún texto es nuevo: reusa "Products", "New product" y "Settings".
- **El segmento Catalog · Stock del celular** (GH-898, parte 2 de GH-845): justo debajo del bloque de título, se desplaza con el contenido y nunca es fijo ni pegajoso.
  - Dos opciones, "Catalog" y "Stock", que salen solo del Fixed set `PRODUCTS_SEGMENTS` de `web/src/components/fixedSets.ts`.
  - Es el componente Pestanas con su aspecto de píldora opcional (`ajuste="pastilla"`): cada opción es una píldora de 32 px dentro de un botón de 44 px, sin íconos. La marcada lleva relleno `--acento-suave`, texto `--tinta` y peso 600, con `aria-pressed="true"`; la otra no tiene relleno, va en `--tinta2` con peso normal y `aria-pressed="false"`; con colores forzados la marcada gana un borde, así que nunca se distingue solo por color. No deja seleccionar texto y no espera un doble toque. Los roles no cambian: un grupo con nombre accesible "Products view" y botones.
  - Tocar la otra opción navega al mismo path con `replace`: no agrega una entrada al historial. La vista nueva empieza arriba: si el segmento quedó por encima de la pantalla, la pantalla vuelve arriba de todo; con el segmento a la vista, no se desplaza nada.
  - **Vista Catalog**: "Publish catalog" (dibujado de inmediato, nunca deshabilitado, con a lo sumo una línea debajo) y, cuando los datos están listos, las filas o el estado vacío. Sin línea de resumen, sin acciones de Stock, sin "All entries" y sin "Archived (N)".
  - **Vista Stock**, en orden: la línea de resumen, "+ Stock entry" y "Take from stock", las filas o el estado vacío, "All entries" y "Archived (N)". Sin "Publish catalog". Mientras carga, la línea de resumen guarda su lugar vacía, sin palabra ni cifra; con una falla no hay línea. Las acciones se dibujan de inmediato y se ven también sin Products, junto al estado vacío. "Archived (N)" se muestra solo con los datos listos y N mayor que 0, así nunca aparece un 0 adelantado.
  - **En las dos**: las filas son las mismas y abren la página del Product. La línea de resumen, las filas y el estado vacío esperan datos listos y sin falla. El aviso, el aviso de "That is gone", la falla y Loading se muestran una sola vez, debajo del segmento y arriba del cuerpo, sin depender de la vista, así que un cambio de vista nunca los repite. En el celular, arriba de las pestañas Catalog | Stock hay un campo "Search products" que filtra por nombre; ver `products-search.md`. No hay Promos, chips, filtros, compartir ni "···".
  - **Qué vista se abre**: la vista vive solo en el estado de la entrada del historial (`productsSegment`). Volver de un formulario, de la página de un Product, de All entries o de Archived deja la vista que se dejó; guardar una Stock entry vuelve a Stock con "Entry saved"; una recarga la conserva; pasar a la computadora y volver al celular la conserva. Una visita nueva, la pestaña Products, Delete y el Restore del último Archived product abren Catalog.
- **Todo Product sin archivar**, los ocultos incluidos, ordenados por nombre, en un orden estable.
- **Cada fila**:
  - el nombre;
  - la marca de Stock status (`MarcaEstado`: cuadrado = agotado como el chip invertido, círculo
    lleno = bajo, círculo vacío = ok) y su palabra, con "no entries" cuando no tiene ninguna Stock entry,
    y su línea de detalle (`stock.md`);
  - "Hidden" junto al estado cuando el Product está oculto del Catalog. Nunca
    reemplaza al Stock status: un Hidden product se puede seguir vendiendo, regalando, retirando y
    reponiendo;
  - su Stock y **Days left**. Desde la parte 3 de GH-1378, la cifra se escribe en la Unit de su fila de la respuesta de Stock, con su abreviatura ("1,25 kg", "5 u", "133 g"), el Stock negativo y en cero incluidos (`stock.md`). Un Product agotado o sin movimientos lleva después de la cifra el detalle que elige solo `soldOutWordingFor(unit)`: "No grams" o "No grams since dd/mm" en `gram`, y "Out" o "Out since dd/mm" en cualquier otra Unit (por ejemplo "0 kg · Out");
  - el List price de hoy, escrito en la Unit del Product ("$ 1.000 x u", "$ 1.000 x g"), o el monto solo cuando esa Unit falta o no es una de las siete, o "No price: cannot be sold" cuando no tiene precio. La regla está en `product-unit.md`, "Cómo se escribe un precio con su Unit";

  Esta fila sigue igual hasta que la parte 2 de GH-846 ponga en la vista Catalog del celular la fila del modelo `catalogRow` (abajo); qué reemplaza ahí lo decide esa parte.
- **La línea de resumen**, arriba de la lista (en el celular, solo en la vista Stock), que cuenta solo Products sin archivar:
  - sin ningún Product: no hay línea de resumen, y un estado vacío fijo invita a quien vende
    a agregar el primer Product (solo texto, sin botón propio; se muestra solo cuando la lista está lista, sin falla y sin filas);
  - con todos los Products en ok: "N products · all ok";
  - si no: cada estado que no es ok, contado por palabra, en el orden de Stock status (p. ej. "1 no entries · 1 sold out · 1 low"). Nunca queda en blanco.
  - La redacción exacta es de diseño, siempre que cada estado se diga con palabra.
- **"Publish catalog"** arriba, en el cuerpo de la lista (en el celular, solo en la vista Catalog; nunca en Stock), en el lugar del viejo link (GH-848, parte 3): publica el Catalog de un toque, o abre Settings → Integrations si falta algo. Nunca está deshabilitado y se dibuja de inmediato, sin esperar ninguna lectura. Bajo el botón hay como máximo una línea, que sale solo de `lineFor` con esta precedencia: primero no disponible, después nada para ofrecer ("Add a product with a price and its stock", después de un toque en que `/first-run` dice que nada califica) y después el resultado del último toque. Fuera de la checklist, un toque publica lo que tenga el Catalog, incluida la línea vacía "Nothing to offer for now.". El detalle y los textos están en pinned-catalog.md y en [20261208-publish-catalog-en-products-nunca-se-deshabilita-y-first-run-es-solo-best-effort](../adr/20261208-publish-catalog-en-products-nunca-se-deshabilita-y-first-run-es-solo-best-effort.md). Su toast "Catalog published" lo dibuja `Variedades` una sola vez, sobre las dos disposiciones. La pantalla del Catalog sigue en `/varieties/catalog` y desde Settings → Integrations; Products ya no tiene un link a ella.
- **"+ Stock entry"**, un botón secundario arriba de la lista (no un botón flotante; en el celular, solo en la vista Stock),
  que abre el formulario de Stock entry con el Product por elegir (`stock.md`).
- **"Take from stock"**, un botón secundario junto a "+ Stock entry", en celular (en la vista Stock) y
  computadora, que abre el formulario de Stock withdrawal sin ningún Product elegido (`stock.md`).
- **"New product"**: en la computadora, una acción con ícono y texto (no un link) en las acciones de arriba de la lista; en el celular, el botón redondo neutro solo con el ícono `agregar` (44×44 px, nombre accesible "New product") del bloque de título, entre el título y el avatar de Settings, y ningún link en el cuerpo de la lista. Agrega un Product (un formulario; en el celular, una **Sheet** dibujada por el único `Sheet` compartido, sobre Products, según "Disposición en el celular" de navigation.md). Se ve en todo estado de la lista (en el celular, el bloque de título se ve siempre). Con New product abierto, cruzar 900 px en cualquier sentido deja el formulario abierto con lo tipeado.
- **El aviso, el aviso de "That is gone", la falla ("No connection" o el reintento genérico) y Loading** se muestran una sola vez cada uno, en el cuerpo de la lista (en el celular, debajo del segmento y arriba del cuerpo de la vista, una sola vez a través de un cambio de vista). Una cantidad ilegible o una Unit desconocida en la respuesta de Stock rechaza toda la lectura (`UnreadableAnswer`, `stock.md`) y la lista muestra su falla genérica: nunca una fila caída, en blanco o con un gramo supuesto.
- **"All entries"** abajo de todo (`stock.md`; en el celular, en la vista Stock), en `/varieties/entries`. Lista solo Stock entries, cada una con su cantidad en la Unit de su Product.
- **"Archived (N)"** abajo de todo, junto a "All entries" (en el celular, en la vista Stock), que abre la tarjeta
  Archived. No se muestra cuando no hay ninguno, ni en el celular mientras la lista carga.

![Products en el teléfono](../assets/screens/Productos.webp)

### El modelo de la fila de la vista Catalog del celular (`catalogRow`, GH-846)

La parte 1 de GH-846 agrega el modelo puro de una fila de la vista Catalog del celular y su copy. Todavía ninguna pantalla lo usa, así que nada visible cambia: lo pone en pantalla la parte 2, que es donde se compara con el dibujo.

- **Firma**: `catalogRow(input, money, t)`, en `web/src/screens/varieties/catalogRow.ts`.
- **Entrada**:
  - `name`;
  - `currentPrice`: el Current price con `list_price` y `bulk_price`, o `null`;
  - `unit`: la Unit del Product tal como llega (`unknown`); una que falta o no es una de las siete deja el monto solo;
  - `isBulkPricing`: si Bulk price está activado en los Pricing settings;
  - `status`, de `GET /stock`: `no_entries`, `sold_out`, `low`, `ok`, o `undefined` cuando `/stock` no tiene fila para el Product;
  - `hidden`: la marca de Hidden product.

  No recibe nada de archivado: un Archived product no está en ninguna lista.
- **`priceLine`**:
  - con Current price, `priceWithUnit(money(list_price), unit, t)`, la misma regla que la fila de la lista: "$ 1.000 x u", "$ 1.000 x g" o "$ 1.000" si la Unit falta o es desconocida (`product-unit.md`). Nunca se supone `gram`;
  - le suma `products:row.bulk` (" · Bulk {amount}", el precio a través de `money`, sin unidad) solo cuando `isBulkPricing` es verdadero y `bulk_price` no es `null`. Nunca muestra el Bulk minimum: una fila es para recorrer de un vistazo, el mínimo sigue en la página del Product con sus Price entries, y mostrarlo exigiría un literal nuevo con unidad, que depende de GH-318;
  - sin Current price, `products:row.noPrice` ("No price"). Nunca se lee como $0.
- **`hint`**: `products:row.noPriceHint` ("A product needs a price before you can sell it.") en una fila sin precio; si no, `null`.
- **`badge`**: el valor `'sold_out'`, `'low'` o `null` (`null` para `ok`, `no_entries` y un estado faltante). Es un valor, no un texto: su palabra ("Sold out", "Low") sale de `products:badge.soldOut` y `products:badge.low`, así que el estado nunca se dice solo por color. "No price", su ayuda y una marca "Sold out" o "Low" se muestran juntas: cada una es un hecho distinto y cierto.
- **`hidden`**: tal como llega.
- **`accessibleName`**: armado con `products:row.a11yName`, en este orden: nombre; línea de precio (con la ayuda en una fila sin precio); palabra de estado, de `products:badge.*`, solo cuando hay `badge`; "Hidden" (`products:row.hidden`), solo con la marca. Una parte que no corresponde se va junto con su separador, que es una coma y un espacio. El texto exacto de unión es el de `products:row.a11yName`.
- **Brecha conocida**: un Product con "no entries" o sin fila en `/stock` se ve en esta fila como uno sano. Si merece una palabra propia no se decide acá.
- **Ningún literal nuevo** de unidad, símbolo de moneda ni decimales (**Assume nothing**): todo el texto vive en el Copy module.

### En pantalla: Archived

- **Una tarjeta** (navigation.md) en `/varieties/archived`: la barra o la barra lateral y
  "‹ Products", con el + de la barra en el celular.
- Lista cada Archived product por nombre. Cada fila marca "Archived" como un badge
  neutro (una palabra, sin que ningún color lleve el estado, en los dos temas) y "Hidden", en su
  propio estilo de texto al lado, cuando el Product está oculto, así quien vende sabe qué va a traer
  de vuelta Restore. Cada fila lleva "Restore", ícono + texto, en un tamaño de acción de fila
  secundaria, con el mismo ícono y la misma palabra que el Restore de la página archivada.
- En una computadora usa los mismos dos paneles; abierta sin nada seleccionado, selecciona el
  primer Archived product por nombre.
- **Restore** en una fila es un toque sin confirmación, muestra el toast "Product restored", y el Product vuelve a la lista de Products exactamente como estaba: marca de Hidden product,
  precios, Stock, Stock entries, umbral y Catalog attributes.

### En pantalla: la página de un Product (`VariedadDetalle`)

- **Un detalle** (navigation.md): la barra con su + en el celular, o la barra lateral en la computadora, y "‹ Products".
- **Orden, de arriba abajo** (GH-850, parte 1; GH-991), igual en la página activa y en la archivada salvo lo que se dice abajo:
  1. **la cabecera**: el nombre del Product (`h1`) y, a continuación, el botón solo ícono "Edit name" (el renombre se hace acá; la página archivada no lo tiene);
  2. **el bloque de estado**;
  3. **las acciones**: "+ Entry", "New price" y "Take from stock"; en un Archived product, solo "Restore";
  4. **las secciones**, en este orden: Today's prices (desde GH-991), Photo (desde GH-2329, solo cuando el Product tiene foto; `product-photo.md`), Prices, In the catalog, Stock and entries y Low stock warning;
  5. si falló la lectura del Catalog, "No connection" o el reintento genérico;
  6. **la acción de quitar**, última y sin título (solo en la página activa).

  En el celular, la cabecera, el bloque de estado y las acciones se ven sin desplazarse con el tamaño de texto por defecto; la tarjeta Today's prices va después de las acciones para no empujarlas, así que en un celular bajo puede empezar debajo de la primera pantalla.
- **El bloque de estado** (`ProductStateBlock`) reemplaza a la vieja línea de resumen y a la fila de marcas aparte. Es siempre una lista, nombrada por el título del Product, de exactamente tres filas:
  1. el Stock, escrito en la Unit de su fila de la respuesta de Stock con su abreviatura ("25 kg", "5 u", "133 g"; GH-1378 parte 3, `stock.md`), y su Stock status (`MarcaEstado`), por palabra y forma, nunca solo por color. No hay línea de agotado en la página (GH-1476, diseño 1, respuesta A);
  2. el Current price de hoy, escrito en la Unit del Product, o el monto solo cuando esa Unit falta o no es una de las siete (`product-unit.md`, "Cómo se escribe un precio con su Unit"), o "No price" cuando no tiene;
  3. Days left y "Hidden" juntos. Days left se muestra solo cuando corresponde (no con Stock en cero o menos, ni cuando no salió nada en 30 días) y "Hidden" solo cuando el Product está oculto. "Hidden" nunca reemplaza al Stock status. La fila conserva su alto de línea aunque falten los dos, y entonces queda vacía.
  - **Oculto sin saber**: cuando no se pudo leer el Catalog, no se sabe si el Product está oculto y la marca se deja afuera; nunca se muestra como "no oculto".
  - **Texto grande o pantalla angosta**: Days left y "Hidden" pasan a una segunda línea cuando no caben uno al lado del otro; ninguno se recorta ni se deja afuera, y la página nunca se desplaza de costado. Con el tamaño normal, la fila mantiene una sola línea. La cifra de Stock y su abreviatura nunca se parten entre líneas.
  - **Mientras carga**: mientras el Product, sus precios, su Stock o los Pricing settings no llegaron, la página muestra su Loading de siempre. Después, hasta que se asienta la fuente del Catalog que corresponde a su tipo (la del Catalog para un Product activo, la de Archived para uno archivado), el bloque muestra las mismas tres filas como barras neutras, marcado como ocupado (`aria-busy`), sin ningún dígito, símbolo de moneda ni "Hidden". Sus altos salen de los altos de línea de los tokens, así que al asentarse el contenido se mueve alrededor de 0 px.
  - **Sin fila de Stock**: cuando la lista de Stock no trae una fila para este Product, no se dibuja el bloque, ni sus filas ni su forma de carga, como antes.
  - **Fallas**:
    - si falla la lectura del Catalog, el bloque se muestra sin marca de Hidden, el Stock, el precio y las acciones siguen funcionando, y "No connection" o el reintento genérico se muestra debajo de las secciones, antes de la acción de quitar;
    - si falla el Product, sus precios o su fila de Stock, "No connection" o el reintento genérico reemplaza a toda la página, y la forma de carga no queda en pantalla;
    - una cantidad ilegible o una Unit desconocida en la respuesta de Stock o en la de movimientos rechaza toda la lectura (`UnreadableAnswer`, `stock.md`) y la página entera muestra el estado de error genérico, no solo su sección de stock; nunca una cifra a medias ni un gramo supuesto, y ninguna cifra de la API hace fallar el dibujo;
    - un Product que ya no existe sigue con "That is gone." y "Back to Products" (accounts.md);
    - el bloque nunca muestra una cifra de relleno como "0 g" o "$0".
- **Tres acciones**, justo debajo del bloque de estado: "+ Entry" (el formulario de Stock entry con este Product elegido, y
  "Initial stock" preseleccionado solo cuando no tiene Stock entries, `stock.md`), "New price"
  (el formulario de Price entry) y "Take from stock" (el formulario de Stock withdrawal con este
  Product elegido, `stock.md`). Cada una es un link a su formulario, mide al menos 44×44 px, no deja seleccionar texto y no espera un doble toque.
- **Secciones**, en este orden:
  - **Today's prices** (GH-991): una tarjeta de solo lectura con su propio `<section>` y su `h2` "Today's prices", con el mismo aspecto que las demás secciones (ver "Cómo se ven las secciones"). Muestra el Current price de hoy que ya trae la representación del Product, el mismo que usa New sale, sin ninguna lectura propia:
    - una fila "Price per {Unit}" con el List price ("Price" si la Unit del Product falta o es desconocida; `product-unit.md`), en el Money format del Business y en Tabular figures; es el mismo texto de dinero que la fila de precio del bloque de estado, así que el List price de hoy se lee dos veces en la página;
    - una fila "Bulk price" con el Bulk price solo, sin Bulk minimum (el mínimo sigue en Prices), únicamente cuando Bulk price está activado y la Price entry de hoy tiene uno. Si no, la fila del List price queda sola, sin ninguna línea "no bulk price";
    - sin Current price hoy, la tarjeta sigue y muestra una sola línea, "No price for today.", sin cifra ni control; nunca $0;
    - no tiene acción, botón ni link: "New price" sigue entre las acciones de arriba y "See all" en Prices;
    - no muestra VIP price, Customer-type price, costo ni margen; la fila de costo y la línea de margen las agrega #969 dentro de esta tarjeta, y no hay ningún lugar reservado para ellas;
    - aparece con el Product: mientras el Product, sus precios, su Stock o los Pricing settings cargan, la página muestra su Loading de siempre y la tarjeta no se dibuja, así que nunca aparece ni desaparece una fila después. Si la lectura de los Pricing settings falla, la página igual se muestra y Bulk price cuenta como desactivado (la misma regla que la sección Prices), así que la tarjeta muestra solo la fila del List price;
  - **Photo** (GH-2329): la foto entera del Product. Solo aparece cuando el Product tiene foto; sin foto no hay sección ni lugar reservado. Qué muestra mientras carga y si falla está en `product-photo.md`;
  - **Prices**: las últimas 3 Price entries con "Effective from", primero la más nueva, cada fila con
    su acción de eliminar, y "See all" (`/varieties/{low}/prices`) para el historial completo.
    - Cada fila muestra el List price.
    - Muestra el Bulk price y el Bulk minimum solo mientras Bulk price está activado, y el VIP price ("VIP price", leído de la fila del VIP type) solo mientras Customer types está activado y el Business tiene su VIP type, cada uno solo cuando la Price entry lo tiene;
    - **La línea de Bulk** (parte 2 de GH-1582), siempre bajo el interruptor de Bulk price (con la lectura de los Pricing settings fallida cuenta como desactivado):
      - sin Bulk price o sin Bulk minimum en la fila, no hay línea, como antes;
      - con la Unit del Product entre las siete y un mínimo legible, "From {cantidad} · {Bulk price}" (p. ej. "From 1,5 kg · $ 12.000"); la cifra se escribe como las cifras de stock de la página ("1.250 g", con punto de miles) y la abreviatura es la del Catalog; una fila en `gram` se lee como antes ("From 1.250 g · $ X"), salvo el espacio no separable (U+00A0) antes de "g";
      - con la Unit desconocida, o con un mínimo que no se puede leer, "Bulk price: $X": nunca muestra el mínimo ni "g" (decisión de diseño B del dueño en GH-1582);
      - la Unit es la del Product (`variety.unit` de `GET /api/products/{id}`), en la página activa, en la archivada y en el historial completo de precios, que nunca lee Stock; nada supone `gram`;
  - **In the catalog**: los Catalog attributes del Product, de solo lectura (mostrado u oculto, emoji, % indica, aroma/sabor y, solo cuando hay una guardada, la Product description), con un link "Edit", y nada más (sin "See all"). Es el único lugar donde se editan (`catalog.md`):
    - "Edit" abre un solo formulario con "Show in the catalog", Emoji, % indica, Aroma/flavor y, último, Description, un campo de varias líneas, que termina en "Save the catalog";
    - cada rechazo (por ejemplo un Aroma de más de 200 caracteres, o una Product description de más de 500, con "The description is too long") se muestra bajo su propio campo y conserva todo lo tipeado; el de la Product description queda además a la vista en el celular, arriba del botón fijo (`product-description.md`);
    - en una computadora, donde el formulario se dibuja cerca del principio de la página, al abrirlo se trae a la vista, y al cerrarlo o guardar la página vuelve a donde estaba;
    - salir con algo tipeado y sin guardar pregunta antes de descartar;
    - un guardado muestra el toast "Catalog saved";
    - la **Product description** es la última fila, con la etiqueta "Description" arriba del texto y a todo el ancho de la sección: el texto entero tal como está guardado, con sus saltos de línea, sin "see more", con los links y los `**` como texto plano. Sin una guardada no hay fila, etiqueta ni "—". Se muestra también en un Product oculto, agotado o sin precio, y se escribe, se cambia y se borra con "Edit" (`product-description.md`);
  - **Stock and entries**: los últimos 3 movimientos del Product (sus Stock entries y los
    Stock withdrawals que lo tocan, primero la fecha más nueva, después lo registrado más recientemente) y
    "See all", que abre `/varieties/{low}/entries`: la misma lista que "All
    entries", filtrada a este Product, con sus Stock withdrawals, donde cada Stock entry se puede
    editar o eliminar (`stock.md`). Cada cantidad va en la Unit de su fila de la respuesta de movimientos, con su abreviatura (GH-1378 parte 3). Una fila de Stock entry muestra su cantidad; un Adjustment negativo lleva su propio signo una sola vez. Una fila de Stock withdrawal muestra su fecha, "Promotion" u
    "Own use" y la cantidad de este Product como magnitud positiva con un solo signo menos U+2212 adelante (p. ej. "−5 g", "−2 kg"), nunca con un segundo signo, y abre el
    detalle del Stock withdrawal. El costo de una Stock entry, cuando lo tiene, nombra la Unit de su propio movimiento con su palabra ("$ 5.000 per unit", "$ 5.000 per gram"). "See all" y "All entries" conservan la forma con barra ("$ 5.000/u");
  - **Low stock warning**: el aviso actual, de solo lectura, con un interruptor de encendido y apagado y un
    link "Edit", y nada más (sin "See all"):
    - dice "Warn me below 15 g", "Warning: 18,5 g left" o "Warning off";
    - "Edit" abre un formulario chico: "Warn when below" en la Unit del Product, con los decimales que esa Unit admite, "Save the warning" y "Close". Un monto rechazado se muestra bajo el campo y conserva lo tipeado;
    - activar el interruptor abre ese mismo formulario (un aviso desactivado no conserva ningún monto); cerrarlo sin guardar deja el aviso desactivado;
    - desactivar el interruptor guarda de inmediato;
    - cada guardado, incluido el de desactivar, muestra el toast "Warning saved".
- **Cómo se ven las secciones** (GH-850, parte 2), en el celular y en los dos temas, solo con tokens:
  - cada sección es una tarjeta sobre el token de superficie, con radio de 16 px, 14 px de relleno y, si un token existente la da, una sombra suave; entre bloques hay 12 px. El título de cada sección va a 14 px y peso 600; las filas llevan una línea divisoria y los montos van en **Tabular figures** y en negrita;
  - las acciones propias de las secciones ("New price", "Edit catalog", "Edit warning" y la que ya muestre Stock and entries) comparten un mismo peso secundario, igual en cada sección, para no competir con las acciones de arriba de la página; "See all" es un link de texto discreto;
  - "Delete this price" y los controles de editar y eliminar de una Stock entry, donde se dibujan, son neutros y discretos; eliminar una Price entry no se dibuja como permanente porque vuelve a regir la anterior;
  - cada botón e interruptor de las secciones mide al menos 44×44 px, no deja seleccionar texto y no espera un doble toque. Cuando a 320 px o con el texto al 130 % no entra al lado de su texto, la fila crece o envuelve y el control conserva su tamaño y su etiqueta; nada se achica ni se recorta y la página nunca se desplaza de costado;
  - la página archivada usa las mismas tarjetas, sin ninguna acción agregada.
- **Una sola acción de quitar**, calculada a partir del historial cuando se lee la página, última en la página, debajo de las secciones y sin título (su nombre accesible dice lo que hace). El dibujo `ProductoDetalle` no la muestra; el dueño aceptó esa diferencia (GH-850, "Drawing 1: accept") y conserva su tratamiento de siempre:
  - sin historial: "Delete product", a través de un ConfirmDialog destructivo, después el
    toast "Product deleted" y de vuelta a Products (en el celular, en la vista Catalog).
    - El disparador en la página se dibuja como una acción visiblemente crítica: ícono + texto con el
      ícono `tacho`, su nombre accesible sin más cambio que la palabra, y nunca un botón relleno fuera de una
      confirmación. El botón crítico relleno es solo la respuesta de confirmar del ConfirmDialog.
    - Su tratamiento exacto es de diseño, dentro de los tokens existentes y del **Icon and text
      rule**; un estilo que le falta al design system se dibuja a partir de tokens antes de construirse.
  - con historial: "Archive product", a través de una confirmación cuya primera oración depende del Stock del Product, tomado de su fila de la respuesta de Stock con su Unit (parte 2 de GH-1582), seguida del texto de siempre "If you archive it, they stop showing on Home and in the lists, but the stock is kept.":
    - sin fila de Stock, con una cantidad que no es un número o con Stock en cero: solo "If you archive it, …", como antes;
    - Stock mayor que cero, con cifra y Unit legibles: "You have 2 kg left. If you archive it, …";
    - Stock menor que cero, con cifra y Unit legibles: "It has a shortfall of 1,5 kg. If you archive it, …";
    - Stock mayor que cero, con cifra o Unit ilegibles: "It still has stock. If you archive it, …";
    - Stock menor que cero, con cifra o Unit ilegibles: "It has a shortfall. If you archive it, …".

    La cifra se escribe como las cifras de stock de la página ("2 kg", "5 u", "1.250 g"), un Product en `gram` se lee como antes salvo el espacio no separable antes de "g", y nunca se supone gramos. Después, el toast "Product archived". Su disparador conserva un
    aspecto no destructivo, claramente distinto de "Delete product": archivar no pierde
    nada y se puede deshacer.
  - **Página vieja, eliminar**: si apareció historial después de que cargó la página, la eliminación se
    rechaza con su rechazo con código y la página se actualiza para mostrar "Archive product". La
    UI nunca ofrece una eliminación que sabe que va a ser rechazada.
  - **Página vieja, archivar**: si el historial desapareció después de que cargó la página, "Archive
    product" igual lo archiva, sin rechazo.

![La página de un Product en el teléfono](../assets/screens/VariedadDetalle.webp)

- **La página de un Archived product** es la misma página, de solo lectura, con la flecha de regreso
  "‹ Archived" (sin historial de navegación, volver lleva a Archived):
  - **Su cabecera** es solo el nombre, sin "Edit name".
  - **Su bloque de estado**, también de tres filas:
    1. su Stock, escrito en la Unit de su fila de la respuesta de Stock con su abreviatura (GH-1378 parte 3), como cifra aunque sea negativo, con "Archived" como un badge neutro (`Insignia`: una palabra, sin que ningún color lleve el estado, en los dos temas) en el lugar del Stock status;
    2. el Current price de hoy, escrito en la Unit del Product, o el monto solo cuando esa Unit falta o no es una de las siete (`product-unit.md`, "Cómo se escribe un precio con su Unit"), o "No price";
    3. "Hidden", en su propio estilo de texto, cuando se sabe que el Product está oculto; si no, una fila vacía que conserva su alto.

    No muestra marca de Stock status, línea de agotado ni Days left: esos avisan sobre vender y reponer, y un Archived product está afuera de toda lista, selector y de Home. Las reglas de carga y de fallas son las del bloque activo, con la fuente de Archived: si falla su lectura, la página igual se muestra, sin marca de Hidden y con la falla debajo de las secciones; una cantidad ilegible o una Unit desconocida lleva toda la página al estado de error genérico.
  - **"Restore"** es su única acción: una acción primaria de ícono + texto, en el lugar de las tres
    acciones de la página activa, justo debajo del bloque de estado, así en el celular
    se alcanza sin desplazarse más allá de ninguna sección. No hay nada al lado. Su ícono
    es un nombre de `NombreIcono`; si ninguno encaja, diseño dibuja uno bajo la Icon and text rule.
  - **Sus secciones, todas de solo lectura**, en el mismo orden que la página activa:
    - **Today's prices** (GH-991): la misma tarjeta que en la página activa, con las mismas reglas: el Current price de hoy si lo tiene, y "No price for today." solo cuando de verdad no tiene ninguno;
    - **Photo** (GH-2329): la misma sección que en la página activa, solo cuando el Product tiene foto (`product-photo.md`);
    - **Prices**: las últimas 3 Price entries, con "See all", siguiendo la misma regla de
      interruptores que la sección Prices activa (sin VIP price mientras Customer types está desactivado o sin VIP type) y la misma línea de Bulk en la Unit del Product (parte 2 de GH-1582);
    - **In the catalog**: los atributos guardados (mostrado u oculto en palabras, emoji,
      % indica, aroma/sabor y, última, la Product description, con las mismas reglas que en la página activa), dejando afuera un atributo que nunca se fijó; sin "Edit" y sin nota
      sobre el Catalog público;
    - **Stock and entries**: los últimos 3 movimientos, con "See all", con las mismas reglas de Unit y de signo que la página activa;
    - **Low stock warning**: solo la configuración guardada, "Warn me below N g" o "Warning
      off"; nunca el "Warning: N g left" en vivo; sin interruptor y sin "Edit".
  - **"See all" desde ahí** abre listas de solo lectura: la lista de precios no tiene eliminación de precio;
    en la lista de movimientos, las filas de Stock entry no tienen edición ni eliminación y no abren nada, mientras que
    las filas de Stock withdrawal siguen abriendo el detalle propio del Stock withdrawal (su regreso sigue el historial de navegación hasta
    esta lista, y sin historial va a Products). La flecha de regreso de cada lista nombra el
    Product y vuelve a su página archivada. Las Stock entries siguen pudiendo editarse y eliminarse desde
    "All entries", y los Stock withdrawals desde su propio detalle, así no se pierde nada.
  - sin "+ Entry", "Take from stock", "New price", eliminación de precio, interruptor de umbral,
    renombre, formularios Edit ni acción de quitar;
  - **Restore desde la página** muestra el toast "Product restored" y vuelve a
    Archived en un solo movimiento; la página nunca se convierte en el Product activo en el lugar, y no se
    duplica ningún paso del historial de navegación. En una computadora, el panel derecho de Archived selecciona entonces el
    siguiente Archived product por nombre, si no el anterior, reemplazando el paso actual del historial
    de navegación. Sin ningún Archived product restante, va a Products (en el celular, en la vista Catalog), así nunca se muestra un Archived vacío. El Product vuelve exactamente como estaba;
  - para eliminar un Archived product sin historial, quien vende primero lo restaura y después
    lo elimina. No hay un segundo camino.

![La página de un Archived product en el teléfono](../assets/screens/VariedadArchivada.webp)

- **Las listas "See all"** son tarjetas (navigation.md): la barra o la barra lateral y "‹ <product>",
  con el + de la barra en el celular; volver sin historial de navegación lleva a la página del Product. El historial completo
  de precios sigue la misma regla de interruptores que la sección Prices, y su línea de Bulk toma la Unit del Product de su propia lectura de `GET /api/products/{id}`, sin leer Stock (parte 2 de GH-1582). La lista de movimientos usa las mismas filas que "All entries" (`EntryRows`), con cada cantidad en la Unit de su Product y las mismas reglas de signo.
- **Renombrar** el Product se hace acá, con el botón "Edit name" de la cabecera.
- **Los formularios** que se abren desde acá (New price, + Entry, Take from stock, renombrar, el aviso de Stock bajo, los
  Catalog attributes) tienen "Close" y una confirmación al salir con algo tipeado;
  uno sin tocar se cierra de inmediato.
  - En el celular cada uno es una Sheet a pantalla completa dibujada por el único `Sheet` compartido (ADR-0062,
    "Disposición en el celular" de navigation.md), con su acción principal fija abajo del formulario.
  - El renombre, el aviso de Stock bajo y los Catalog attributes se abren como Sheets sobre esta
    página, que queda detrás, y comparten el único registro de cambios sin guardar de la página.
    Volver cierra primero la Sheet y nunca salta por encima de la página.
- **Eliminar una Price entry**: se confirma con "Before deleting" ("Delete…? / No, keep it /
  Yes, delete it"), y el texto dice qué toma el lugar de la Price entry:
  - con una Price entry anterior, el precio que vuelve a regir, en la Unit del Product, y su
    fecha, p. ej. "Back to $ 9.000 x u from 12/09" ("x g" en un Product en `gram`); si la Unit
    falta o es desconocida, "Back to $ 9.000 from 12/09";
  - para la primera Price entry, que no hay precio antes de la fecha de la siguiente;
  - para la única Price entry, que el Product queda "No price: cannot be sold".

  El texto nunca menciona las Sales.
- **Después de eliminar**, los precios de hoy se actualizan de inmediato en la página (la tarjeta Today's prices incluida) y en la lista.
- **Toasts**: "Product saved", "Price saved", "Price deleted", "Product deleted", "Product archived" y "Product restored", sin nombres ni montos
  (más "Warning saved", "Catalog saved" y el "Entry saved" del formulario de Stock entry).
- **Rechazos**, como un nombre duplicado, un nombre que tiene un Archived product, una
  fecha duplicada o un VIP price igual o mayor que el List price, se muestran en línea y conservan lo
  tipeado.
- **Un Product que ya no existe**, o el Product de otro Business (archivado o no) abierto por
  id, sigue la regla "That is gone." de accounts.md, con "Back to Products".
- Sin red se muestra "No connection"; un error del servidor muestra el reintento genérico (accounts.md).
- Todo funciona en celular y computadora, claro y oscuro; ningún estado se dice solo por
  color.

### En pantalla: el formulario de Price entry ("New price")

- **Tipo**: un formulario (navigation.md) en los dos dispositivos: sin barra y sin el +; "Close"; salir con algo tipeado pregunta antes de descartar, y un formulario sin tocar se cierra de inmediato. Volver sin historial de navegación lleva a la página del Product. Solo difiere cómo se dibuja en la computadora.
- **Campos**:
  - la fecha de vigencia y el List price;
  - el Bulk price y el Bulk minimum solo mientras Bulk price está activado, y "VIP price" solo mientras Customer types está activado y el Business tiene su VIP type (`GET /api/customer-types` lista un tipo con `is_vip`), cada uno opcional. Sin VIP type el campo no está, sin ningún lugar vacío; su etiqueta, su lugar, su línea de ayuda y su rechazo son los de siempre;
  - no dice nada sobre una regla desactivada ni sobre la falta de VIP type.
- **Montos en pesos**: el List price, el Bulk price y el VIP price muestran cada uno "$" antes del monto. El Bulk minimum, en gramos, nunca. El "$" es texto bajo la regla de contraste del README de diseño (ADR-0029), dibujado solo con tokens existentes. Estos campos son los campos de precio compartidos, así que el "$" también se muestra en el paso 1 del Onboarding (onboarding.md).
- **"Effective from", un chip de fecha**:
  - por defecto dice "Today dd/mm", como la fecha de New sale (sales.md);
  - tocarlo abre la elección de fecha; cómo se ve esa elección es de diseño, siempre que se llegue desde el chip;
  - un día elegido que no es hoy dice "dd/mm", o "dd/mm/aaaa" si es de otro año, sin "Today";
  - volver a hoy se hace desde el mismo chip, donde se encuentra "Today"; no hay un control aparte, y nunca lleva más que el chip y su elección;
  - registrar una Price entry que rige desde hoy nunca exige abrir un selector de fecha;
  - las reglas de fecha no cambian: se permite cualquier fecha, una Price entry por Product por fecha, y una fecha rechazada se rechaza como antes;
  - la fecha elegida se conserva cuando el guardado se rechaza por cualquier campo.
- **En el celular**: una Sheet a pantalla completa dibujada por el único `Sheet` compartido (ADR-0062, "Disposición en el celular" de navigation.md), con "Close" arriba y "Save the price" fijo abajo del formulario, por encima del teclado; los rechazos van arriba de él. No tiene afuera: "Close" y el gesto de volver del celular son sus salidas. Abierta por un link directo, se muestra sobre la página de ese Product, que queda inerte detrás. Cambiar el tamaño cruzando 900 px o rotar el celular conserva lo tipeado.
- **En una computadora**: un modal sobre la página del Product, sin cambios por el diseño en el celular (ADR-0044).
  - "Close" vuelve a esa página; un guardado exitoso también vuelve ahí, muestra el toast "Price saved", y la sección Prices muestra la Price entry nueva.
  - Un rechazo deja el modal abierto con todo lo tipeado, en línea en su campo.
  - Abierto por un link directo (`/varieties/{low}/prices/new`), muestra el modal sobre la página de ese Product.
  - Mientras el modal está abierto, no se puede usar la lista de Products de atrás.
- **Un Product archivado o que ya no existe** mientras el formulario está abierto sigue la regla "That is gone" de accounts.md, como antes.

### Rediseño de la página según ProductoDetalle

GH-850 lleva el marco de la página de un Product (activa y archivada) hacia `docs/product/design-system/pantallas/ProductoDetalle.dc.html` y su gemelo `ProductoDetalleOscuro.dc.html`. Esta definición escrita gana sobre el dibujo (**Drawing as guide**).

- **Parte 1, el marco**: la cabecera con el nombre y "Edit name", el bloque de estado de tres filas, las acciones justo debajo, el orden nuevo de las secciones y la acción de quitar al final, todo descrito en "En pantalla: la página de un Product". No agrega comportamiento, ruta, campo de la API ni clave del Copy module: cada texto ya existía, en inglés.
- **Parte 2, las secciones**: el aspecto propio de Prices (`VarietyPricesSection.tsx`), In the catalog (`VarietyCatalogSection.tsx`), Stock and entries (`VarietyStockSection.tsx`), Low stock warning (`VarietyThresholdSection.tsx`) y la acción de quitar (`VarietyRemoval.tsx`), con sus reglas en `web/src/styles/app.css`, descrito en "Cómo se ven las secciones". No agrega comportamiento, ruta, campo de la API, clave del Copy module ni token, y no cambia la acción de quitar más allá de su lugar y su objetivo táctil.
  - **Del dibujo se toma**: tarjetas sobre el token de superficie (el "blanco" del dibujo nunca es un color fijo) con radio de 16 px, 14 px de relleno y una sombra suave solo si un token existente la da; títulos de 14 px y peso 600; 12 px entre bloques; filas con línea divisoria y montos en Tabular figures y en negrita. Cuando ningún token coincide, se usa el más cercano y no se agrega ninguno.
  - **El dibujo no cubre**: la eliminación de fila, los botones propios de las secciones, "See all" y la acción de quitar; siguen esta definición. Los chips de Atributos con "+ Atributo" del dibujo no son "Edit catalog" y "Save the catalog"; gana esta definición.
  - **Diferencias a levantar**: una diferencia solo visual se corrige hacia el dibujo. Una diferencia visible que cambia lo que quien vende lee o hace no la decide quien construye: se lista en el PR para que el dueño la resuelva, y mientras tanto gana esta definición. Las omisiones de la Decisión 1 no se vuelven a listar.
- **La tarjeta de precios de hoy** (GH-991, pedida por #969): la tarjeta de precios del dibujo (líneas 23-25 de `ProductoDetalle.dc.html` y su gemelo oscuro) se construye como Today's prices, con su título, la fila del List price y la fila del Bulk price, en el estilo y los tokens de las demás secciones, claro y oscuro. Diferencias con el dibujo, ya decididas por el dueño: las etiquetas son las palabras de pantalla del glosario, "Price per {Unit}" (o "Price" si la Unit falta o es desconocida; `product-unit.md`) y "Bulk price", nunca "Minorista" ni "Mayorista" (el glosario evita "wholesale price"); la fila del Bulk price no muestra el Bulk minimum y no aparece sin Bulk price o con la opción desactivada; un día sin Current price lleva una sola línea, "No price for today." (regla del dueño: un estado que el dibujo no muestra lleva una línea, sin controles agregados); la fila de costo y la línea de margen quedan para #969, sin lugar reservado. Va como primera sección, después de las acciones, y no en el lugar del dibujo entre la tarjeta del nombre y los atributos, para no empujar las acciones fuera de la pantalla (criterio 38). Diferencias solo visuales que no cambian lo que quien vende lee: la tarjeta reusa `.seccion-variedad` tal como está (radio `--radio-campo`, sin sombra); la línea divisoria es `--linea`, no el color fijo del dibujo, y no hay línea bajo la última fila; la línea "No price for today." va en la tinta y el tamaño del valor de las secciones (`.seccion-variedad__valor`), no en el color atenuado.
- **Lo que el dibujo tiene y la página no** (Decisión 1 del dueño): la categoría, la unidad de venta, el bloque de costo y margen, el Save de toda la página y los chips de atributos libres. No se pone nada en su lugar: ni un marcador, ni un sustituto deshabilitado, ni un "coming soon". No son diferencias a levantar: ya las decidió el dueño. Desde GH-991, la parte de precios de ese bloque es la tarjeta Today's prices; el costo y el margen siguen afuera hasta #969.
- **Lo que la página tiene y el dibujo no**: la acción de quitar ("Delete product" o "Archive product"). El dueño aceptó la diferencia ("Drawing 1: accept"): queda última, sin título y con su tratamiento de siempre, sin ningún estilo visual nuevo.
- **Estilo**: el CSS de la página usa solo tokens, en claro y oscuro; el alto mínimo de cada fila del bloque y de su barra de carga sale de los tokens de fila (`--interlineado-fila`, `--tamano-fila`). Cada botón e interruptor rediseñado mide al menos 44×44 px, no deja seleccionar texto y no espera un doble toque (`touch-action: manipulation`, `user-select: none`).
- **Lo que la parte 1 deja como está**: el bloque de estado se dibuja como una lista sobre el fondo de la página, sin la tarjeta del dibujo, y la cifra de Stock va al tamaño de la fila, no en grande. Ninguna de las dos cambia lo que quien vende lee o hace (**Drawing as guide**).
- **La computadora** conserva la misma página, sin pulido dedicado (**Phone first**); la tarjeta Today's prices aparece en ella igual, sin trabajo propio.
- **Parte posterior de GH-850**: el registro y la evidencia de la página archivada (parte 3). La Design capture no es criterio de las partes 1 y 2.

### Evidencia de diseño de las páginas archivadas

- **Dibujos**: `docs/product/design-system/pantallas/` dibuja la página del Archived product
  y Archived, en celular y computadora, en claro y oscuro; en una computadora, Archived son
  dos paneles con el primer Archived product por nombre seleccionado. Cubren la línea de resumen,
  el badge "Archived" y "Hidden", las secciones de solo lectura y Restore. También se dibuja el
  disparador crítico "Delete product" de la página activa.
- **Registro** (`scripts/design/screens.json`): las filas existentes `VariedadArchivada` y
  `VariedadArchivadaOscuro` apuntan al dibujo nuevo y al Archived product sembrado,
  nunca duplicadas; se agregan los gemelos de computadora y las filas de Archived (celular y computadora,
  claro y oscuro). Cada fila llega a su pantalla como lo hace quien vende y
  captura su sección entera (design-capture.md). Los ids del registro no cambian con la palabra de pantalla.
- **App de ejemplo** (`scripts/design/sample_app.py`): siembra exactamente un Archived product,
  oculto, cuyo único historial es una Stock entry de Opening stock registrada sin costo, con fecha en o
  después del **First record** del Business de ejemplo (ninguna Sale, ningún Stock withdrawal), con un Low-stock
  threshold, Catalog attributes (emoji, % indica, Aroma) y una Price entry vigente. Cada
  cifra de período en Home, Sales y Analysis queda como la tiene `muestra.md`; `muestra.md`
  gana solo las filas propias de ese Product, recapturadas por el script (ADR-0035).
- **Guard de muestra**: controla los gramos propios del Archived product, "Archived" y "Hidden"
  en sus pantallas, no solo literales de una lista de prohibidos.
- **Dibujos que todavía dicen "Variety"**: bajo el **Drawing as guide**, la definición escrita gana; cada dibujo de `pantallas/` que todavía muestra "Variety" o "Varieties" se lista en el PR como un defecto conocido del dibujo, que diseño corrige en su propio trabajo. El dibujo del formulario de precio no tiene el campo "VIP price": se juzga contra este texto.

### Evidencia de diseño del bloque de título del celular

- **Registro** (`scripts/design/screens.json`): las filas `Productos` y `ProductosOscuro` apuntan a la pantalla viva del celular, con `route` y `path` `/varieties` (el path dejó de ser `/products` porque `routes.test.ts` exige que route y path coincidan) y `design_viewport` [414, 844]. La fila `Variedades` sigue. Las tres recorren la misma pantalla viva, así que un infractor futuro de esa pantalla se lista bajo cada nombre que lo informe. GH-1182 no cambió estas filas ni su WalkState: el recorrido encuentra la acción por su nombre accesible, que no cambió.
- **Diferencias con el dibujo, ya decididas**: el botón redondo de Publish del dibujo es un hueco vacío (una parte posterior); la píldora "Producto" de 36 px del dibujo es el botón redondo neutro solo con ícono "New product" de 44×44 px, el dibujado en Clientes.dc.html, porque la píldora no entra en la fila (decisiones del dueño del 2026-11-24 y del 2026-11-26; ninguna de las dos formas se aparta de un dibujo aprobado). El disco del avatar sigue en 36 px, dentro de un objetivo de 44 px. El segmento llegó con GH-898; la búsqueda, el "···" ("compartir lista de precios", nunca construido), Promos y los filtros del dibujo siguen afuera.
- **Medición**: la tabla de 320 y 246 px, claro y oscuro, antes de construir y sobre `/varieties` viva, está en docs/evidence/GH-548-design-capture.md para GH-903 (con la palabra "New product"). La medición de GH-1182, con la píldora "Product" (a 246 px necesita 247,8 px y hay 198; a 320 px con el texto al 130 % necesita 292,8 px y hay 272), y la forma que eligió se registran en su PR, junto con las Design captures claras y oscuras a 320, 375 y 430 px contra `Productos` / `ProductosOscuro`.

### Evidencia de diseño del segmento Catalog · Stock (GH-898)

- **Registro** (`scripts/design/screens.json`): las filas `ProductosStock` y `ProductosStockOscuro` (con el dibujo de `Productos` y `ProductosOscuro`) recorren la pantalla viva del celular, tocan "Stock" y esperan la etiqueta "Stock entry"; se recorren como el WalkState `products/stock`. `Productos` y `ProductosOscuro` muestran la vista Catalog. Ninguna fila se marca not-captured.
- **Estados del recorrido móvil**: un WalkState por vista en `web/src/mobile-standard/states*.ts`.
- **Comparación**: la Design capture de las cuatro filas se adjunta al PR y se juzga con el Drawing as guide; una diferencia visible con el dibujo, filas incluidas, se lista en el PR. Ningún texto en español del dibujo se publica.
- **Diferencias con el dibujo, ya decididas**: el dibujo pone una lista de tres pestañas con borde debajo de la búsqueda, en el encabezado; la app muestra dos píldoras que se desplazan con el contenido. El dibujo no tiene un bloque para publicar el Catalog (lo comparte desde el "···"); la app pone el botón "Publish catalog" (`PublishCatalog`, que maneja `usePublishFromProducts`) arriba del cuerpo de la lista: en el celular solo en la vista Catalog (`CatalogBody`, en `ProductsPhoneBodies.tsx`) y en la computadora en `ProductsBody`. Lo que hace el botón está en [pinned-catalog.md](pinned-catalog.md). La vista Stock del dibujo pone las acciones primero y después "Lo que tenés" y "Últimos movimientos"; la app conserva el orden y las filas de siempre, con "Archived (N)" al final. La píldora no toma las proporciones de `.inicio-segmentos` de Home, así que los dos segmentos se ven apenas distintos.

### Restricciones

- Cada ruta, incluidas las de eliminar, archivar y restaurar, entra en el barrido de aislamiento
  y en el test de rutas protegidas (ADR-0004). Toda lectura y escritura de Customer-type prices filtra por el Business de la sesión, y el barrido de aislamiento siembra filas de otro Business.
- Códigos de rechazo en `contract.json` (ADR-0008): una eliminación con historial; un nombre que tiene un
  Archived product; un Archived product referenciado para un registro nuevo (inexistente); un VIP price no menor que el List price (`variety.vip_price_not_below_list`, el código de `CustomerTypePriceNotBelowList`). Archive no tiene
  rechazo propio. Ninguno repite un nombre ni un monto (ADR-0005).
- **Columnas congeladas** (ADR-0059): ningún módulo fuera de las migraciones, sus tests y las definiciones de tabla lee ni escribe `price_entry.vip_price` ni `customer.is_vip`; un test de arquitectura lo controla.
- **Una fuente por mensaje compartido**: en el front, "Check the grams entered" (que muestran los formularios de precio, de Stock entry y de Stock withdrawal) y el toast "Price saved" se definen cada uno una sola vez y se leen de ahí; ninguna pantalla repite ninguno de los dos como literal propio.
- **Diseño en el celular (GH-319)**: la rama de celular del formulario de precio, New product y las tres ediciones en línea los dibuja el único `Sheet` compartido; la rama de diálogo `PriceFrame` de ADR-0044 no se edita, y se conservan las claves del registro `VariedadRenombrar`, `VariedadUmbral` y `CatalogoAtributos`.
- **Sin palabra configurable**: ninguna ruta, campo de esquema ni columna guarda ni sirve una palabra elegida por el Business para lo que vende. La palabra de pantalla vive solo en el Copy module (docs/adr/0075-the-screen-word-is-always-product-and-no-product-word-setting-exists.md).
- **Piezas de la lista separadas en dos disposiciones** (GH-897 y GH-903): `web/src/screens/Variedades.tsx` conserva su ruta y sus lecturas (`FIRST_RUN_READERS` sin cambios) y dibuja `ProductsComputer` en la computadora (900 px y más) o `ProductsPhone` en el celular, según el único valor `computer` de `useViewport()`, que pasa también como `view.computer`; no hay ningún otro control de ancho. El botón "Publish catalog" (`PublishCatalog`), los links "+ Stock entry" y "Take from stock" (`StockActions`), la línea de resumen (`ProductsSummary`), el estado vacío (`ProductsEmpty`), las filas (`VarietyRows`), el cuerpo común (`ProductsBody`, con su lugar `newProduct`, que el celular deja en `null`) y `ProductsPhone` viven en `web/src/screens/varieties/` con el marcado y las clases de siempre. Ninguno de esos archivos importa un valor (solo tipos) de `../Variedades` ni ningún módulo `api/*`, y todos están en `PRODUCTS_FILES`; un test de arquitectura (`web/src/architecture/productsFiles.test.ts`) lo controla sobre esa lista explícita.
- **Los cuerpos del celular** (GH-898): `web/src/screens/varieties/ProductsPhoneBodies.tsx` tiene `ProductsNotices` (aviso o "That is gone", después la falla, después Loading, una sola vez), `CatalogBody` y `StockBody`; la regla de datos listos (`showsData`: lista y sin falla) vive en su propio módulo. El celular usa este orden nuevo y la computadora sigue con `ProductsBody`, sin editar. Los dos archivos están en `PRODUCTS_FILES`.
- **El modelo de la fila del Catalog** (GH-846, parte 1): `web/src/screens/varieties/catalogRow.ts` es puro: sin React, sin hooks, sin ningún import de `api/*` y sin ningún import de valor de `screens/Variedades`. Está en `PRODUCTS_FILES`, así que el test de arquitectura lo controla, y tiene su propio archivo en `web/scripts/docs/front-exclude/` hasta que la parte que lo conecta a una pantalla borre ese archivo (D-62e6dc23). No agrega ninguna unidad, símbolo de moneda ni decimales literales: el precio pasa por el `money` recibido y por `priceWithUnit`, con la Unit que recibe.
- **La tarjeta Today's prices** (GH-991): dos piezas en `web/src/screens/varieties/`.
  - `todayPriceRows(price, unit, bulkOn, money, t)` (`todayPriceRows.ts`) es un armador puro: con el Current price de hoy en `null` devuelve `null`; si no, devuelve filas `{label, value}`: la del List price (la etiqueta sale de `listPriceLabel(unit, t)`, con `unit` la Unit propia del Product y nunca la de su fila de Stock, según `product-unit.md`; el valor por `money.keepTogether(money.money(list_price))`) y la del Bulk price (`common:bulkPrice`) solo cuando `bulkOn` y `bulk_price` no es `null`, la misma regla que `catalogRow`. Nunca incluye el Bulk minimum. #969 agrega acá sus filas de costo y de margen, sin reestructurar la tarjeta.
  - `TodayPricesCard` (`TodayPricesCard.tsx`) es de presentación, sin ninguna lectura ni control: recibe las filas (o `null`) y dibuja `<section className="seccion-variedad">` con su `h2.seccion-variedad__titulo`, y después un `<dl className="seccion-variedad__precios-hoy">` con un `<div>` por fila (`<dt>` la etiqueta, `<dd className="cifra-n">` el valor), o un solo `<p>` con `emptyStates:todayPricesNone`. Es un `dl` y no una lista, así que `getByRole('list').first()` de `productPage.spec.ts` sigue encontrando el bloque de estado.
  - `VarietyPage` la monta una sola vez, entre las acciones y `VarietyPricesSection`, así que la tienen la página activa y la archivada. Lee el Current price de `variety.current_price` (de `GET /api/products/{id}`, el mismo que lee el bloque de estado) y el interruptor de `pricingSettingsQueryOptions()`, que comparte su clave con la lectura que ya hace `PriceRows`, sin pedido nuevo. Su guardia de Loading espera también esa lectura; con la lectura fallida, Bulk price cuenta como desactivado (`retry: false` es global, así que una falla se asienta enseguida).
  - **Copy**: `products:todayPrices.title` ("Today's prices") y `products:todayPrices.listLabel` ("Price per {{name}}", una clave propia porque `common:pricePerGram` es un texto de precio y no una etiqueta) y `products:todayPrices.listLabelNoUnit` ("Price") en `web/src/copy/locales/en/products.json`, y `todayPricesNone` ("No price for today.") en `emptyStates.json`, registrada en `web/src/copy/emptyStates.ts` con tipo `emptyLine`; "Bulk price" reusa `common:bulkPrice`. Cada clave nueva tiene su gemelo en-XA generado.
  - **CSS** (`web/src/styles/app.css`, junto a `.seccion-variedad__fila`): `.seccion-variedad__precios-hoy` y sus filas (flex, `space-between`, 10 px de relleno vertical, 14 px, línea `--linea` salvo en la última, `dd` en peso 600). Solo tokens existentes, ningún valor hex en un componente y ningún color de estado, así que no hace falta ninguna entrada en colorCensus.
  - No agrega ninguna unidad, símbolo de moneda ni decimales literales. `VarietyPricesSection.tsx` sigue funcionando exactamente como después de #965.
- **La vista del celular, un solo lector y escritor** (GH-898): `web/src/screens/varieties/productsSegment.ts` es lo único que lee y escribe la vista, y solo `ProductsPhone` la lee. `readSegment(state)` lee solo la clave `productsSegment`, con control de forma, y responde `'catalog'` cuando falta o es inválida; `withSegment(state, segment)` devuelve el estado con `productsSegment` fijado, conservando `inApp`, `from` y cualquier clave de aviso. Su comentario de documentación dice que es un escritor del estado del historial junto a `feedback.ts` e `inAppState.ts`. Las opciones salen solo de `PRODUCTS_SEGMENTS` (con motivo no vacío, en `FIXED_SETS`). La disposición de la computadora nunca importa `productsSegment.ts`: un barrido de arquitectura (`web/src/architecture/productsLeaves.ts`) sigue los imports relativos desde `ProductsComputer.tsx` y falla ante un import de valor; un `import type` no lleva código a la computadora y se admite, y un test lo fija en los dos sentidos. Otro barrido falla ante una entrada vieja en `web/scripts/docs/front-exclude/` para un módulo de `src/screens/varieties/` que ya se importa.
- **La redirección de la computadora conserva el estado** (GH-898, decisión 2 del humano): la redirección de `web/src/screens/varieties/VarietiesIndex.tsx` conserva cada clave del estado de la entrada del historial y solo agrega su marca de redirección seguida (`followedRedirectState`, junto a `FOLLOWED_REDIRECT`), así que pasar de Stock en el celular a la computadora y volver sigue en Stock; `VarietiesIndex.tsx` no importa `productsSegment.ts`.
- **El aspecto de píldora de Pestanas** es opcional (`ajuste="pastilla"`), con CSS en `web/src/styles/app.css` solo con tokens (el radio de píldora, `--acento-suave`, `--tinta`, `--tinta2`); cada uso existente de Pestanas queda igual.
- **Textos del segmento y de la fila**: el namespace `products` de `web/src/copy/locales/en/` (`segment.catalog`, `segment.stock`, `segment.label`, y desde GH-846 `badge.soldOut`, `badge.low`, `row.hidden`, `row.noPrice`, `row.noPriceHint`, `row.bulk` y `row.a11yName`; desde GH-991 `todayPrices.title` y `todayPrices.listLabel`, y desde GH-2263 `todayPrices.listLabelNoUnit`), registrado como los demás, con su en-XA y sus tipos generados.
- **El botón "New product" del celular** (GH-1182) es `BotonLink variant="icon" action="add"`, un link a `VARIETY_NEW` con nombre accesible "New product" (la clave existente `common:newVariety`), con la clase `boton-icono boton-icono--contorno` (`OUTLINED_ICON_ONLY_CLASS` de `web/src/components/botonVisual.tsx`). `.boton-icono--contorno` agrega solo un borde de 1 px en `--linea`; el fondo `--superficie` y la tinta `--tinta` son los de la base `.boton-icono`, que no cambia. Son los tokens existentes del botón redondo neutro de Clientes.dc.html, sin ningún token nuevo. La clase de relleno verde `boton-icono--lleno` y `FILLED_ICON_ONLY_CLASS` ya no existen. Nunca usa la clase del botón de New sale, el componente de la barra ni la clave "Vender". No hay ninguna media query ni cambio por ancho para esta acción.
- **Landmarks del e2e** (D-69509906): el paso de clic del recorrido móvil (`web/e2e/mobile/walk.ts`) y cada spec encuentran la acción por su nombre accesible "New product", que no cambió, así que GH-1182 no tuvo que migrar ningún localizador: ninguno usaba `boton-icono--lleno`, y ningún elemento viejo se conserva, visible u oculto, para satisfacer un localizador. Desde GH-898, el helper `openStockSegment(page)` de `web/e2e/helpers/` (un clic real en "Stock" dentro del grupo "Products view", que espera `aria-pressed`; en la computadora no hace nada) es el camino de todo spec del celular que llega a "+ Stock entry", "Take from stock", "All entries", "Archived (" o la línea de resumen; ninguno se vuelve a poner en la vista Catalog para satisfacer un localizador. En vitest, los tests del celular tocan "Stock" primero con el helper de `renderVarieties.tsx`. GH-991 sigue la misma regla: ningún localizador del e2e apuntaba a `.seccion-variedad` ni al primer `h2`, y la única migración fue en vitest: en `VarietyPage.test.tsx`, una búsqueda `/No price/` se acotó a `/No price: cannot be sold/`, porque la línea nueva "No price for today." también coincidía. GH-1378 parte 3 sigue la misma regla: el espacio no separable entre la cifra y su abreviatura movió los localizadores de `web/e2e/withdrawals.spec.ts` de `/−N g/` a `/−N\sg/`, y ningún texto viejo se volvió a poner. La parte 2 de GH-1582 sigue la misma regla para todo localizador que buscaba la oración de archivar o la línea de Bulk con un espacio común antes de "g".
- **El bloque de estado** (GH-850): `ProductStateBlock` es un componente de presentación en `web/src/screens/varieties/`, sin ninguna lectura propia, que recibe una unión discriminada: `{kind:'active', quantity, unit, productUnit, status, daysLeft: number|null, price: current price|null, hidden: boolean|null}` o `{kind:'archived', quantity, unit, productUnit, price, hidden: boolean|null}`, y `ProductStateBlockLoading` es su forma de carga; las dos se dibujan con el mismo marco de tres filas (`ul.product-state`), así sus altos no pueden separarse. `productUnit` es la Unit del precio y sale de `variety.unit`; `unit` es la de la fila de Stock y sirve solo para la cifra de Stock. Desde la parte 3 de GH-1378, la cifra se escribe con `checkedQuantityText(quantity, unit)` y `VarietyPage` toma `unit` de la fila de Stock (`row.unit`), nunca del Product leído aparte ni de un valor por defecto. `VarietyPage` arma la unión solo cuando se asentaron el Product, su fila de Stock y la fuente de su tipo (`catalogQuery` para uno activo, `archivedCatalogQuery` para uno archivado); una lectura del Catalog fallida da `hidden: null`, y esa falla ya no reemplaza a la página archivada. Una lectura de movimientos rechazada por ilegible también cuenta como falla de la página. Reemplaza a los bloques `variedad-resumen` y a `.variedad-marcas` de la página; `ArchivedVarieties` conserva `.variedad-marcas` para sus filas.
- **Cifras de stock en la Unit de su Product** (GH-1378 parte 3): `VarietyRows` (`figuresOf`), `VarietyStockSection`, `ProductStateBlock` y `EntryRows` de `EntriesList` escriben cada cantidad con `checkedQuantityText` de `format/quantity.ts` y la Unit de su propia fila, después del rechazo de `api/stock.ts` (`refuseUnreadable`), así que no tienen rama `null` ni ninguna cifra de la API puede hacer fallar el dibujo. Ningún código lee una Unit faltante como gram (ni `?? 'gram'` ni vuelta a `formatGrams`). El agrupado de miles lo decide solo `withThousands`. `web/src/architecture/quantityImports.test.ts` lo controla:
  - `QUANTITY_FILES` (VarietyRows, VarietyStockSection, ProductStateBlock) solo puede crecer, y ninguno importa `formatGrams` ni `formatQuantity` de `format/money`;
  - el barrido de `src/screens/varieties/` falla ante esos imports fuera de `ALLOWED_UNTIL`, que solo puede achicarse: VarietyThresholdSection hasta #1377 (VarietyRemoval y PriceRows salieron con la parte 2 de GH-1582), y cada entrada tiene que seguir importando uno de esos nombres o se quita;
  - `EntriesList.tsx` queda fijado a exactamente un import y una llamada de `formatGrams`, la de su confirmación de eliminar (#1376).
- **Quitar y filas de precio en la Unit del Product** (parte 2 de GH-1582): `web/src/screens/varieties/productQuantityLines.ts` es puro y tiene dos funciones; toda cifra pasa por `quantityText(value, unit)` de `web/src/stock/quantityText.ts`, que da `null` para una Unit fuera de las siete o una cifra ilegible, y nada usa `formatGrams`, una abreviatura literal ni un `gram` por defecto.
  - `archiveDetail(stock: {quantity: unknown; unit: unknown} | null)`, con la cola `VARIETIES_TEXT.dejanDeVerseEn`: `siLaArchivas0(tail)` sin Stock, con una cantidad que no es número o en 0; `teQuedan0Si(text, tail)` mayor que 0 con texto; `tieneUnFaltanteDe(quantityText(-q, unit), tail)` menor que 0 con texto; `VARIETIES_TEXT.stillHasStock(tail)` mayor que 0 sin texto; `VARIETIES_TEXT.hasShortfall(tail)` menor que 0 sin texto.
  - `bulkLineText(entry: PriceRow, unit: unknown, money: MoneyFormatter): string | null`: `null` cuando `bulk_price` o `bulk_minimum` es `null`; `VARIETIES_TEXT.desde + quantityText(bulk_minimum, unit) + OUT_OF_DATE_JOINER + money.keepTogether(money.money(bulk_price))` con Unit conocida y mínimo legible; si no, `VARIETIES_TEXT.bulkPriceLabel` ("Bulk price: ") seguido del precio.
  - `VarietyRemoval.tsx` recibe `stock: {quantity, unit} | null` en lugar de `grams`; `VarietyPage` le pasa `null` sin fila de Stock o `{quantity: row.quantity, unit: row.unit}`. `PriceRows.tsx` recibe `unit: unknown` obligatorio y ya no importa `formatGrams`; se lo pasan `VarietyPricesSection.tsx` (desde `variety.unit` de `VarietyPage`, también en la página archivada) y `PriceHistory.tsx` (desde su propia lectura de `/api/products/{id}`, sin leer `/stock`).
  - **Copy** (`web/src/copy/varieties.ts`): `teQuedan0Si` y `tieneUnFaltanteDe` reciben `quantity` en lugar de `grams`; se agregan `stillHasStock` ("It still has stock. If you archive it, …"), `hasShortfall` ("It has a shortfall. If you archive it, …") y `bulkPriceLabel` ("Bulk price: "), registradas en el registro de argumentos de muestra y con su gemelo en-XA.
- **Landmarks quitados por el rediseño** (D-69509906): cada uso en el e2e, los nombres de rol, vitest, `web/src/mobile-standard/states*.ts`, `web/src/architecture/` y `scripts/design/screens.json` de una clase o nombre accesible quitado o renombrado (por ejemplo `.variedad-resumen--archivada + .variedad-marcas` en `web/e2e/archivadas.spec.ts`, ahora el texto "Archived" dentro de la lista nombrada por el Archived product; en la parte 2, entre otras, `.precio-chip` y `.catalogo__vista-previa`) se migra en el mismo cambio, a una búsqueda por rol o texto dentro de su bloque. Ningún elemento quitado se vuelve a poner, visible u oculto, y el PR cita la búsqueda sin coincidencias.
- **Infractores del Mobile check** (GH-850, parte 2): cada celda de `touch-action` que ahora pasa se borra bajo cada pantalla que la lista, `VariedadDetalle` y `VariedadRenombrar` incluidas; nunca se agrega una entrada ni se agranda una lista o tolerancia.
- **Archivos que las partes 1 y 2 de GH-850 no tocan**: `scripts/design/screens.json`, `web/src/routes.test.ts`, `ProductsComputer.tsx`, `VarietiesLayout.tsx`, `SendCatalog.tsx`, `PriceNew`, `PriceFrame`, `PriceForm`, `PriceFields`, `settingsRows.ts` y `fixedSets.ts`.

## Métricas

- **Current price (criterio 1)**: tests sobre el historial responden la última Price entry en un día o
  antes, y ninguna antes de la primera. 100% en verde.
- **Pasado intacto (criterio 2)**: eliminar una Price entry vuelve a hacer vigente la anterior,
  cubierto por tests a través de la API y del front.
- **Nombres únicos (criterio 3)**: los duplicados dentro de un Business, sin importar mayúsculas, minúsculas ni
  espacios, son 0, incluidos los Archived products.
- **Validación del VIP price**: 100% en verde.
  - Igual o mayor que el List price se rechaza con su propio código, que está en `contract.json` y lo controla `tests/test_refusal_codes.py`.
  - Se aceptan un VIP price sin Bulk price y un Bulk price sin VIP price.
  - Ningún rechazo contiene el monto.
- **El VIP price en su fila (criterio 26)**: tests con TestClient muestran que un VIP price tipeado en un Business con VIP type se guarda como una fila del VIP type atada a su Price entry, con `price_entry.vip_price` vacío, y se responde igual en la Price entry y en el historial; con cents en un Business de dos decimales, se responde como se tipeó. Sin VIP type, o con Customer types desactivado, no se guarda ninguna fila ni hay rechazo. Eliminar la Price entry o el Product deja 0 filas suyas, y vuelve a regir el VIP price de la anterior.
- **Las reglas desactivadas no guardan nada (criterio 15)**: una Price entry enviada con valores de Bulk o de VIP mientras esa regla está desactivada no guarda ninguno; los valores de las Price entries anteriores no cambian.
- **Interruptores en pantalla (criterio 15)**: tests del front muestran el formulario de precio, la sección Prices y el historial completo sin campos de Bulk mientras Bulk price está desactivado y sin VIP price mientras Customer types está desactivado o el Business no tiene su VIP type, y cada valor guardado de vuelta una vez activados.
- **Sin curl (criterio 4)**: la corrida de punta a punta del front agrega un Product, agrega un precio desde su
  página (con un VIP price cuando Customer types está activado y hay VIP type), renombra el Product, elimina una Price
  entry, fija un Low-stock threshold con "Edit", lo desactiva y lo vuelve a activar con el
  interruptor, y edita los Catalog attributes del Product con "Edit" y "Save the
  catalog", todo desde su página, y registra un Stock withdrawal desde su página. También elimina un
  Product nuevo, archiva uno con una Sale, lo encuentra en Archived, abre su página de solo lectura
  y lo restaura.
- **Estado a la vista (criterio 5)**: la lista y la página muestran la marca y la palabra de
  cada estado, "Hidden" junto al (nunca en lugar del) estado de un Hidden product, y la
  línea de resumen sin Products, todo ok y una mezcla; nunca solo por color; cubierto por los
  tests del front y revisado a ojo en los dos temas.
- **Una página (criterio 6)**: ninguna otra pantalla ofrece editar los precios de un Product,
  la vista por Product de sus Stock entries, el umbral ni los Catalog attributes; revisado contra los docs
  y el diseño. Los tests del front muestran que solo Stock and entries y Prices llevan sus últimas 3
  filas y "See all". Las filas de Stock withdrawal en la página se distinguen de las Stock entries por palabra y
  signo, cubierto por tests del front.
- **Guardado, nunca adivinado (criterio 6)**: tests del front muestran:
  - Low stock warning e In the catalog de solo lectura hasta "Edit";
  - activar el aviso abre el formulario del umbral, y "Close" lo deja desactivado;
  - desactivarlo guarda de inmediato con "Warning saved";
  - un Aroma demasiado largo rechazado bajo su campo, con todo lo tipeado conservado;
  - salir del formulario del Catalog con texto sin guardar pregunta primero, y un formulario sin tocar se cierra de
    inmediato.
- **Toques fijos (criterio 7)**: `web/e2e/tapBudget.spec.ts`, en viewports de celular y computadora, cuenta los
  toques desde cada Tab root, contando el toque en "Stock": hasta "Publish catalog", 2 (1 desde Products); hasta el formulario de Stock entry y el de Stock withdrawal, 3 en el celular y 2 en la computadora; una computadora nunca más que el celular. 100% dentro del presupuesto. Una Stock entry desde la página de un Product tiene el Product
  elegido y "Initial stock" preseleccionado solo sin Stock entries.
- **Dos paneles**: en un viewport de computadora, sin nada seleccionado se muestra el primer Product sin archivar
  por nombre; sin Products el panel derecho queda sin ninguna cifra; archivar o
  eliminar el Product seleccionado selecciona el siguiente, si no el anterior, si no el estado
  vacío; en el celular la lista nunca abre un Product.
- **El bloque de título del celular (criterios 27 a 30, GH-903)**:
  - **Medición de GH-903 (criterio 27)**: antes de construir, con la palabra "New product" la fila necesitaba 317,3 px y había 272 px a 320 y 198 px a 246, así que la medición se detuvo y el dueño decidió el botón solo ícono. Con el ícono, la fila es una línea en las cuatro celdas (320 y 246 px, claro y oscuro), con objetivos de 44×44 px, separaciones de 8 px o más, sin recortes ni desplazamiento lateral, y 8,9 px de sobra a 246 px; la medición sobre `/varieties` viva da lo mismo (docs/evidence/GH-548-design-capture.md).
  - **Tests del front a ancho de celular** (`web/src/screens/Variedades.test.tsx`): el bloque es un `div`, no un `header`, y su posición no es fija ni pegajosa; tiene exactamente 3 hijos en orden (título "Products", link "New product" a `VARIETY_NEW`, link "Settings"); la fila de acciones del cuerpo tiene `['A','A','A']` y ningún "New product"; el bloque está en los estados vacío y solo archivados.
  - **Uno de cada uno (criterio 28)**: en los dos anchos, exactamente un título "Products" y exactamente un link "New product".
  - **Cruce de 900 px (criterio 30)**: `screens/varieties/VarietySheet.test.tsx` ("a flip across 900 px keeps what was typed, on the same input") sigue en verde sin editar.
  - **Diseño (criterio 29)**: la Design capture de `Productos` y `ProductosOscuro` a 414×844 se lee como la fila dibujada, con el botón redondo neutro y el hueco de Publish vacío; el proyecto móvil no suma ninguna entrada de infractor. La captura de 900 px, antes y después, es idéntica byte por byte en los dos temas.
- **La forma de la acción (criterios 27, 35 a 37, GH-1182)**:
  - **Medición**: antes de construir, la fila con la píldora "Product" se midió en seis celdas (320, 246 y 320 con el texto al 130 %, en claro y oscuro) y no entró (49,8 px de menos a 246 px y 20,8 px a 320 px con el texto al 130 %); el PR registra el ancho necesario y el disponible en cada celda y la forma elegida. Con el botón redondo neutro, la fila es una línea en las seis celdas, con objetivos de 44 px o más y separaciones de 8 px o más, sin envolver, achicar, recortar ni desplazarse de costado.
  - **Tests del front**: en vitest (`web/src/screens/varieties/ProductsPhone.test.tsx`), la acción se encuentra por rol y nombre accesible "New product" y lleva a `VARIETY_NEW`, sin ninguna aserción de clase. En e2e, `web/e2e/productsHeader.spec.ts` mide las seis celdas, cada una en su propio contexto, y en cada una comprueba la fila (título, acción y avatar en una sola línea, separaciones de 8 px o más, acción y avatar de 44×44 px o más, título sin recorte, sin desplazamiento lateral) y fija el botón por estilo calculado, no por clase: resuelve `--linea`, `--superficie`, `--tinta` y `--boton` en un elemento de prueba y comprueba un borde de 1 px en `--linea`, fondo `--superficie`, tinta `--tinta` y un fondo distinto de `--boton`. Cada celda adjunta su tabla de medidas. Ningún localizador de e2e ni de vitest usa la clase verde vieja, y no queda ningún elemento viejo para un localizador.
  - **Sin verde junto al avatar (criterio 35)**: la Design capture, juzgada a ojo en los dos temas, muestra el verde solo en el avatar y el botón redondo neutro de Clientes.dc.html.
  - **Evidencia (criterio 37)**: las Design captures claras y oscuras a 320, 375 y 430 px contra `Productos` / `ProductosOscuro` se adjuntan al PR y muestran el mismo bloque de título; ninguna fila del registro se marca not-captured.
  - **Copy (criterio 36)**: no hay ninguna clave nueva; el barrido de una sola palabra (criterio 22) y `copyLimits.test.ts` siguen en verde; ningún texto en español del dibujo está en el Copy module.
- **El segmento Catalog · Stock (criterios 31 a 34, GH-898)**: tests del front, 100% en verde, muestran:
  - las reglas de `readSegment` (falta o inválida da `'catalog'`, solo lee `productsSegment`) y de `withSegment` (conserva `inApp`, `from` y las claves de aviso);
  - un toque en una píldora: `aria-pressed`, el cuerpo que corresponde y el largo del historial sin cambios; con el segmento a la vista no hay ninguna llamada de desplazamiento;
  - cada camino de vuelta (un formulario, la página de un Product, All entries, Archived) conserva Stock;
  - un toque en la pestaña Products estando en Stock da Catalog con el largo del historial sin cambios;
  - celular en Stock → computadora → celular sigue en Stock;
  - Delete y el Restore del último Archived product caen en Catalog;
  - con la API retenida no aparece ninguna palabra de vacío ni cifra, ni "Archived (N)", en ninguna de las dos vistas; con la API fallando la falla se ve una sola vez; un aviso se ve una sola vez a través de un cambio de vista;
  - las píldoras se llaman "Catalog" y "Stock" y llevan `aria-pressed`; cada vista muestra solo sus bloques;
  - en la computadora, con `firstRun` retenido, "Publish catalog" se ve de inmediato y no hay píldoras;
  - los barridos de arquitectura: ningún import de valor de `productsSegment.ts` desde la computadora (un `import type` pasa) y ninguna entrada vieja en `front-exclude.json`.
  - Un e2e: Stock → "+ Stock entry" → guardar → sigue en Stock con "Entry saved" y sin "Publish catalog". El proyecto móvil del e2e pasa sin ningún infractor nuevo, y la captura de 900 px de Products no cambia.
- **El modelo de la fila del Catalog (criterio 35, GH-846 parte 1)**: tests unitarios de `catalogRow` sin React, sobre el copy real en inglés, 100% en verde, muestran:
  - el precio en la Unit del Product (`priceWithUnit`), con `unit`, `gram` y una Unit desconocida, con y sin Bulk price, en la línea y en el nombre accesible;
  - la parte Bulk presente, y ausente sin `bulk_price` y con `isBulkPricing` falso aunque haya `bulk_price`;
  - "No price" con su ayuda;
  - la marca para `sold_out` y `low`, y ninguna para `ok`, `no_entries` ni un estado faltante;
  - `hidden` tal como llega;
  - el orden del nombre accesible, con las partes ausentes y sus separadores afuera;
  - la combinación "No price", una marca y Hidden.

  `tsc` estricto, oxlint y los tests de arquitectura pasan sin silenciar nada; `catalogRow.ts` está en `PRODUCTS_FILES` y en `front-exclude.json`, y no agrega ninguna unidad, símbolo de moneda ni decimales literales. Que la fila sirva al job se mide en la parte 2, donde aparece en pantalla.
- **La lista fijada en los dos anchos** (GH-897): tests del front con ancho de celular y de computadora fijan el marcado de la lista (título y avatar, línea de resumen, acciones con "Publish catalog" (un botón que nunca se deshabilita), "+ Stock entry" y "Take from stock", y en la computadora "New product" (en el celular lo trae el bloque de título), estado vacío solo cuando está lista sin falla ni filas, filas con `replace` solo en la computadora, "All entries" y "Archived (N)"). Se escribieron antes de separar las piezas; las únicas aserciones editadas después son las de ancho de celular que GH-903 cambió por el bloque de título y las que GH-898 hace pasar primero por "Stock", listadas en sus PRs, y ninguna de ancho de computadora. 100% en verde.
- **Nada perdido (criterio 8)**: cada ruta vieja de Stock, Products y Catalog responde como una
  dirección desconocida (navigation.md, Direcciones retiradas, criterio 52), `/mi-stock/entradas/{id}` incluida; cada acción
  vieja tiene un lugar en las pantallas nuevas; ningún link apunta a una pantalla que falta; recargar
  `/varieties/{low}/entries`, `/varieties/entries/{id}` y `/varieties/archived`
  abre la pantalla.
- **Acción ofrecida (criterios 9, 12)**: una matriz, 100% en verde. La página ofrece "Delete
  product" exactamente cuando el Product no tiene historial y "Archive product" en el resto de los casos,
  con historial de cada fuente sola (una Sale line a List price, un Gift, un Special price, una Stock entry de
  cada origen, Adjustments de los dos signos). Las Price entries, un umbral y los Catalog attributes
  solos dejan ofrecido Delete. Eliminar la última Sale o Stock entry vuelve a ofrecer Delete. El
  dominio rechaza una eliminación con historial con su código a través de la API, muestre lo que muestre la UI.
  Archivar un Product cuyo historial se eliminó después de que cargó la página funciona;
  después de restaurarlo, su página ofrece Delete.
- **Sin huérfanos (criterio 12)**: un test de repositorio sobre SQLite real hace competir una eliminación con una
  Sale line y con una Stock entry: o bien se rechaza la eliminación o bien el registro se rechaza
  como inexistente; 0 filas referencian un Product que falta.
- **Libros sin cambios (criterio 10)**: sobre un historial sembrado, `GET /analysis` para cada
  semana, mes y la ventana de todo el período, las cifras de período de `GET /panel`, el
  detalle de cada Sale, el Balance y la cuenta de cada Customer, y el Stock, el Cost of goods sold y los gramos
  pendientes por Product, capturados antes de archivar, después de archivar y después de restaurar: 0
  diferencias.
- **Afuera de toda lista y selector (criterio 9)**: tests del front y de la API muestran un Archived
  product ausente de la lista y la línea de resumen de Products, de What you have left, de las opciones de New sale,
  del formulario de Stock entry y del formulario de precio, del texto del Catalog, de su lista "Lo que no sale" y
  del texto del Pinned catalog; el Upkeep edita el Pinned catalog al archivar y
  restaurar exactamente cuando cambia el texto. 100% en verde.
- **Vuelve entero (criterio 11)**: después de restaurar, los precios, el Stock, las Stock entries, el
  umbral, los Catalog attributes y la marca de Hidden product (probada oculta y mostrada) son iguales a lo que
  eran antes de archivar. 100% en verde.
- **Nombres**: el nombre de un Archived product, con cualquier combinación de mayúsculas, minúsculas o espacios, se rechaza al agregar y al
  renombrar con su propio código; el nombre de un Product eliminado se acepta de inmediato.
- **Nada nuevo**: una Sale line, Stock entry o Price entry nueva contra un Archived product
  se rechaza como inexistente; una edición de Stock entry conserva su propio Archived product y se rechaza si la pasa
  a otro Archived product; editar y eliminar esa Stock entry, eliminar una Sale que lo contiene
  (Undo incluido) y Assign customer siguen funcionando.
- **Se encuentra (criterio 13)**: "Archived (N)" muestra el conteo correcto y no aparece cuando no hay
  ninguno; restaurar lleva 1 toque desde la tarjeta y desde la página archivada; la página archivada
  no ofrece ninguna acción salvo "Restore".
- **Toques (criterio 9)**: a través del front en un viewport de celular, archivar o eliminar
  lleva la acción más su confirmación desde la página del Product; una computadora no lleva
  más.
- **Aislamiento (criterio 14)**: el Product o la Stock entry de otro Business, archivado o no,
  abierto por id muestra "That is gone."; cada ruta, incluidas eliminar, archivar y restaurar,
  está en el barrido y en el test de rutas protegidas; después de una corrida completa del front, la consola
  y el almacenamiento del navegador no tienen nombres ni montos, y ningún rechazo ni toast lleva un nombre o
  un monto.
- **Se lee como archivado (criterio 19)**: tests del front sobre la página de un Archived product, oculto
  y mostrado, muestran "Archived", más "Hidden" cuando está oculto; su Stock y su precio sin marca de estado
  y sin Days left; las cuatro secciones de solo lectura, el umbral como una frase guardada
  y nunca "Warning"; y ninguna acción salvo "Restore". Las filas de Archived muestran "Archived"
  y, cuando está oculto, "Hidden". Ningún estado se dice solo por color, en los dos temas. El
  guard de muestra controla los gramos, "Archived" y "Hidden" del Archived product sembrado.
- **Peso justo (criterio 20)**: tests del front muestran el disparador "Delete product" como
  ícono + texto con `tacho`, nunca un botón relleno, y el botón crítico relleno solo en
  su ConfirmDialog; "Archive product" no dibujado como destructivo; Restore con ícono + texto,
  primario en la página y secundario en una fila de Archived, sin confirmación.
- **Destino de Restore**: tests del front muestran que Restore desde la página archivada muestra "Product
  restored" y llega a Archived en un solo movimiento; en una computadora, seleccionado el siguiente Archived
  product por nombre, si no el anterior; Products cuando no queda ninguno; ningún paso del historial de navegación
  duplicado; la página nunca convertida en el Product activo en el lugar; el restore de la fila de
  Archived sin cambios.
- **Listas de solo lectura**: tests del front muestran las listas "See all" de la página archivada sin eliminación
  de precio y sin editar, eliminar ni abrir Stock entries; las filas de Stock withdrawal siguen abriendo su detalle;
  la flecha de regreso de cada lista vuelve a la página archivada.
- **Sin regresiones (criterios 19–21)**: las suites existentes de Products pasan sin ninguna
  aserción editada, incluidas las métricas de los criterios 10 y 11, salvo las que fijaban la vieja eliminación solo
  con ícono, las viejas omisiones de la página archivada o el viejo destino de restaurar en el lugar (que
  el criterio 1 de la restauración revierte), y las búsquedas por texto que cambian de "Variety" a "Product"; el PR lista cada una.
- **Aprobado con evidencia (criterio 21)**: los cuatro dibujos existen para la página
  archivada y para Archived; `screens.json` los lista junto con sus gemelos sin ninguna clave duplicada
  (`assertScreens`); la app de ejemplo siembra un Archived product y `muestra.md` cambia
  solo en sus filas; las capturas de antes y después de un mismo script y una misma instalación, en el mismo
  día de Argentina, con la versión de fontsource registrada (ADR-0042), se adjuntan al PR
  con cada diferencia listada. El disparador de eliminar se juzga por su test del front y el
  dibujo, y por una captura solo donde una fila del registro ya llega a un Product sin
  historial.
- **Diseño**: `scripts/design/compare.sh` corre antes y después para la lista, la página,
  Archived y la página archivada, en celular y computadora, en los dos temas, adjunto al PR y
  juzgado a ojo. El PR lista las dos diferencias acordadas con el dibujo (los
  formularios "Edit" de Low stock warning y de In the catalog), y la palabra "Variety" de los dibujos como defecto conocido del dibujo.
- **El formulario de precio se ve como se diseñó (criterio 16)**:
  - `scripts/design/compare.sh` corre antes y después para el formulario de precio, en celular y computadora, en los dos temas, y para el paso 1 del Onboarding, adjunto al PR y juzgado a ojo; cada diferencia entre diseño y docs se lista en el PR;
  - `scripts/design/screens.json` tiene los gemelos oscuros del formulario de precio (celular y computadora), según la convención de gemelos oscuros, y el paso de precio del Onboarding, y `compare.sh` los mide.
- **Alcance del "$" (criterio 16)**: tests del front muestran el "$" en el List price, el Bulk price y el VIP price, nunca en el Bulk minimum, y lo mismo en el paso 1 del Onboarding, que no muestra chip de fecha.
- **Chip de fecha (criterio 17)**: tests del front muestran "Today dd/mm" por defecto y "dd/mm" para otro día ("dd/mm/aaaa" si es de otro año), volver a hoy desde el chip, la fecha elegida conservada después de un guardado rechazado, y ningún input de fecha nativo abierto para registrar un precio desde hoy.
- **Modal (criterio 16)**: tests del front a través de las rutas reales muestran el modal en un viewport de computadora y una Sheet a pantalla completa en el celular, un link directo que dibuja el modal sobre su Product, la lista de atrás inerte, y los flujos de cerrar, guardar ("Price saved", la Price entry nueva en Prices) y descartar. Un test de cambio de viewport (de celular a computadora y de vuelta) conserva lo tipeado (GH-319).
- **Sheets en un Product (GH-319)**: tests del front muestran el foco en el primer campo y exactamente un "Close" en New product y en las Sheets de renombre, de aviso de Stock bajo y de Catalog attributes; una dirección directa a New product la muestra sobre Products; una corrida e2e muestra la acción de la Sheet de renombre dentro de `--inset-abajo` del borde inferior de la Sheet.
- **Una fuente (criterio 18)**: un test muestra "Check the grams entered" y "Price saved" definidos una sola vez cada uno, y el texto que se dibuja en cada pantalla que los muestra sin cambios.
- **Marco probado por comportamiento** (navigation.md, criterio 5): un test del Shell muestra el + de la barra en un Tab root, en una tarjeta y en un detalle, y ausente en un formulario.
- **Sin regresiones (criterios 16–18)**: las suites existentes pasan; los únicos tests editados son los que encontraban el input de fecha nativo o la disposición de la página, cada uno listado en el PR; el guard de contraste (ADR-0029) pasa sin cambiar ningún token.
- **Una sola palabra (criterio 22)**: un barrido permanente, 100% en verde y sin depender del calendario ni del orden de los tests:
  - en vitest (`web/src/copy/productWord.test.ts`), cada valor del Copy module, en cada Language con textos y en el **Test locale**, y cada nombre accesible no contiene "variety", "varieties", "variedad" ni "variedades", sin importar mayúsculas; no se barren claves, ids del registro ni rutas;
  - en pytest con TestClient (`tests/test_product_word_sweep.py`), los mensajes de la API que llegan a una pantalla, las líneas fijas del Catalog y del bot, las etiquetas de informes y la salida de los scripts del Operator no contienen ninguna de esas palabras;
  - las únicas excepciones están listadas explícitamente y son texto citado de la planilla o datos de quien vende, nunca copy del producto. Objetivo: 0 apariciones fuera de la lista.
- **Ninguna palabra que elegir (criterio 23)**: tests del front muestran Settings y el Onboarding sin "What you sell"; ninguna ruta, campo de esquema ni columna guarda ni sirve una palabra del Business.
- **Datos intactos (criterio 24)**: un Business existente muestra "Product" / "Products" sin ninguna acción; un Business cuyo Catalog header and footer guardado o cuyos nombres de Product contienen "variety" los conserva byte por byte, y el barrido no los marca. Un Pinned catalog publicado no recibe ningún mensaje nuevo por este cambio.
- **El celular no paga nada (criterio 25)**: las corridas e2e existentes con presupuesto de toques (registrar una venta, dos toques al Catalog y, desde GH-898, tres a la Stock entry y al Stock withdrawal en el celular) pasan; el **Mobile check** sigue en verde y sus listas de excepciones solo se achican.
- **De un vistazo, sin desplazarse (criterio 38)**: en el proyecto `mobile` del e2e (`web/e2e/productPage.spec.ts`), a 320×568, 375×812 y 430×932, en claro y oscuro, con el tamaño de texto por defecto y sin desplazarse, el bloque de estado empieza debajo de la cabecera del celular y la fila de acciones termina encima de la barra de abajo, en la página activa y en la archivada. 100% en verde, también con la tarjeta Today's prices de GH-991 en la página.
- **Los casos del bloque (criterios 38 y 40)**: tests del front a través de la página, con `fetch` simulado por `renderVarieties.tsx`, y del propio componente (`ProductStateBlock.test.tsx`) muestran exactamente tres filas (`listitem`) en cada caso: oculto; sin precio, con "No price"; `days_left` nulo, sin Days left; los dos ausentes (la tercera fila vacía); archivado y oculto; archivado y no oculto; `hidden: null` sin "Hidden". 100% en verde.
- **Estructura fija de la página (criterio 39)**: un test del front (`VarietyPage.structure.test.tsx`) que las partes posteriores conservan sin editar muestra que los `h2` del contenido principal son exactamente, en orden, Today's prices (desde GH-991), Prices, In the catalog, Stock and entries y el título del aviso de Stock bajo (ese test cubre un Product sin foto: cuando tiene una, Photo va entre Today's prices y Prices, `product-photo.md`, y lo muestra `VarietyPage.photo.test.tsx`); y que los nombres accesibles de los botones y links fuera de esas secciones son exactamente edit name, Entry, New price, Take from stock y uno de "Delete product" o "Archive product" en la página activa, y solo Restore en la archivada. Otros tests muestran exactamente una de las dos acciones de quitar. GH-991 es la única edición de este test: agrega "Today's prices" primero, listada en su PR.
- **Sin salto, sin marcas sin respaldo (criterio 40)**:
  - con la respuesta del Catalog retenida, el bloque está `aria-busy`, tiene tres filas, no muestra ningún dígito y nunca muestra "Hidden" primero;
  - con la lectura del Catalog fallida, en la página activa y en la archivada, un Product oculto en el servidor no muestra "Hidden" y se ve la falla;
  - con la fila de Stock fallida, se ve "No connection" o el reintento genérico, sin bloque `aria-busy` y sin cifra de relleno.
- **Ninguna palabra nueva (criterio 41)**: el cambio no agrega ninguna clave al Copy module y el barrido de una sola palabra sigue en verde. Ningún elemento quitado queda en el marcado, visible u oculto: el PR cita la búsqueda sin coincidencias de cada clase quitada (D-69509906). Las únicas aserciones existentes editadas son las que encontraban una clase quitada o el orden viejo de las secciones, cada una listada en el PR. El proyecto `mobile` del e2e no suma ningún infractor, y los archivos de infractores solo pierden entradas cuya celda ahora pasa. `tsc` y `oxlint` quedan limpios.
- **Cada sección, su propio bloque (criterio 42, GH-850 parte 2)**: `VarietyPage.structure.test.tsx` pasa sin editar (los `h2` en orden y las acciones de arriba); `VarietyPage.test.tsx`, `VarietyRemoval.test.tsx`, `EntradaStock.test.tsx` y `PriceHistory.test.tsx` pasan, y sus únicas ediciones son migraciones de localizadores, cada una listada en el PR; el CSS nuevo de las secciones usa solo tokens (ningún color, sombra ni radio literal fuera de un token) y se revisa a ojo en el celular, en claro y oscuro, en la página activa y en la archivada. 100% en verde.
- **Al alcance del pulgar (criterio 43, GH-850 parte 2)**: el proyecto `mobile` del e2e queda en verde sin ninguna entrada de infractor nueva ni lista o tolerancia agrandada; cada celda de `touch-action` de las secciones que ahora pasa (p. ej. "Archive product", "Delete this price", "Edit warning", "Edit catalog", "Warn when running low") se borra bajo cada pantalla que la listaba, `VariedadDetalle` y `VariedadRenombrar` incluidas. Objetivo: 0 infractores agregados; las listas solo se achican.
- **El peso justo en cada sección (criterio 44, GH-850 parte 2)**: las métricas del criterio 20 pasan sin editar ("Delete product" ícono + texto con `tacho`, nunca relleno fuera de su ConfirmDialog; "Archive product" no destructivo), y "Delete this price" y los controles de fila de Stock entry no usan el estilo crítico.
- **Nada cambia en lo que se puede hacer (criterio 45, GH-850 parte 2)**: ninguna clave nueva en el Copy module ni token nuevo; el barrido de una sola palabra, `tsc` y `oxlint` en verde; `vitest` en verde. El PR cita la búsqueda sin coincidencias de cada clase o nombre accesible quitado o renombrado, `.precio-chip` y `.catalogo__vista-previa` incluidas (D-69509906), y lista cada diferencia visible con el dibujo que cambia lo que quien vende lee o hace.
- **El precio de hoy, sin leer el historial (criterio 47, GH-991)**: 100% en verde.
  - **El armador** (`todayPriceRows.test.ts`, sin React): con Bulk price activado y un Bulk price, la fila del List price y después la del Bulk price; con Bulk price desactivado, la del List price sola aunque haya un Bulk price guardado; con `bulk_price` en `null`, la del List price sola; sin Current price, `null`; ninguna fila con el Bulk minimum; la etiqueta del List price en `unit`, en `gram` y con una Unit desconocida, sin Unit en la fila del Bulk price.
  - **La etiqueta** (`priceWithUnit.test.ts`): `listPriceLabel` en las siete Units, y "Price" con `undefined`, `null` y una Unit desconocida.
  - **La página** (`TodayPrices.test.tsx`, con Testing Library a través de `renderVarieties` y `fetch` simulado):
    - la tarjeta "Today's prices" con el List price y el Bulk price en el Money format del Business, y sin Bulk minimum;
    - la fila del List price sola con Bulk price desactivado aunque haya uno guardado, y sola cuando la Price entry no tiene Bulk price;
    - con `/pricing-settings` respondiendo 500, la página se muestra con la fila del List price sola;
    - con `/pricing-settings` retenido, se ve Loading y no el título "Today's prices";
    - sin Current price hoy, la única línea "No price for today.", sin ningún dígito, símbolo de moneda ni control dentro de la tarjeta;
    - un Archived product con precio muestra sus filas, y uno sin precio la única línea;
    - la fila de precio del bloque de estado tiene el mismo texto de dinero que el valor del List price de la tarjeta;
    - con el Product en `unit` y la fila de Stock en `gram`, la etiqueta es "Price per unit" en la página activa y en la archivada, y con el Product en una Unit desconocida y la fila de Stock en `gram`, es "Price".
    - con la fila de Stock en `gram` y el Product en `unit`, activo y archivado, el bloque de estado muestra el Stock en "g" y el precio con "x u"; con una Unit desconocida en el Product, el precio es el monto solo (`product-unit.md`, "Cómo se escribe un precio con su Unit").
  - **El orden**: la tarjeta va después de las acciones y antes de Prices, fijado por el test de estructura del criterio 39, cuya única edición es agregar "Today's prices" primero.
  - **Sin regresiones**: los tests existentes de New price, del historial de precios y de "See all" pasan sin editar. La única otra aserción editada es una migración de localizador en `VarietyPage.test.tsx` (`/No price/` acotado a `/No price: cannot be sold/`), listada en el PR.
  - **Los invariantes**: las claves nuevas tienen su gemelo en-XA y `copyLimits.test.ts` y el barrido de una sola palabra siguen en verde. No hay ningún valor hex en un componente ni ningún color de estado nuevo. El proyecto `mobile` del e2e no suma ningún infractor ni agranda ninguna lista o tolerancia. CI `ci-ok` en verde.
- **Cada cifra de stock en la Unit de su Product (criterio 48, GH-1378 parte 3)**: 100% en verde.
  - **Las pantallas** (`web/src/screens/varieties/stockUnits.test.tsx`, con Testing Library a través de las rutas reales y `fetch` simulado, con un Product en `kilogram`, uno en `unit` y uno en `gram`): en la lista de Products (vista Stock del celular y computadora), en la sección de stock de la página, en la página archivada, en "See all" y en "All entries", la abreviatura en cada cifra y nunca "g" para `kilogram` ni `unit`; el Stock negativo y en cero; una fila de retiro con exactamente un U+2212 y ningún segundo signo, y un Adjustment negativo con un solo signo; "Out" y "Out since dd/mm" solo en la lista, y ninguna línea de agotado en la página activa ni en la archivada; la lectura en gramos sin cambios, "No grams since" incluido; el estado de error genérico ante una cantidad ilegible (como 0.1 + 0.2) y ante una Unit desconocida. Las cifras esperadas salen de `formatQuantity`, nunca escritas a mano con puntos.
  - **New sale**: una fila de Stock con una Unit desconocida deja el formulario usable, sin avisos de stock, igual que una cantidad ilegible.
  - **Los imports**: `web/src/architecture/quantityImports.test.ts` en verde, con sus casos de prueba (un import de `format/quantity` pasa; el mismo nombre de `format/money`, o un `formatGrams` con alias, falla).
  - **El e2e** completo en verde, con los localizadores de `web/e2e/withdrawals.spec.ts` migrados a `/−N\sg/` y ningún texto viejo vuelto a poner (D-69509906). El proyecto `mobile` no suma ningún infractor. `^src/format/quantity\.ts$` y `^src/domain/units\.ts$` salieron de `web/scripts/docs/front-exclude.json` (D-62e6dc23).
- **Quitar y precios en la Unit del Product (criterio 49, parte 2 de GH-1582)**: 100% en verde.
  - **El módulo** (`productQuantityLines.test.ts`, sin React): cada rama de `archiveDetail` (sin Stock, cantidad que no es número, cero, mayor y menor que cero con cifra legible, mayor y menor que cero con Unit o cifra ilegibles) y de `bulkLineText` (sin Bulk price, mínimo `null` con una Unit conocida, que no da línea, Unit y mínimo legibles, Unit desconocida, mínimo ilegible); ningún resultado contiene "g" salvo para `gram`, y ninguno de los textos de respaldo contiene un dígito de cantidad.
  - **La página** (Testing Library con `fetch` simulado): la confirmación de archivar y las filas de precio con un Product en `kilogram`, en `unit`, en `gram` (el texto de hoy, con U+00A0) y con una Unit desconocida; un caso de fila de precio en la página archivada y otro en el historial de precios, que no pide `/stock`; la línea de Bulk ausente con Bulk price desactivado.
  - **Los imports**: `quantityImports.test.ts` en verde con `VarietyRemoval` y `PriceRows` fuera de `ALLOWED_UNTIL`.
  - **El e2e**: el proyecto `mobile` en verde sin ningún infractor nuevo; uno nuevo se corrige en la disposición, nunca se lista. CI con checks, web, vitest, docs y e2e en verde.
- **Velocidad**: Products responde en menos de 300 ms con unas pocas docenas de Products.

## Fuera de alcance

- Las reglas de los Catalog attributes: la capacidad del Catalog (se editan acá).
- Las reglas de los Stock withdrawals: la capacidad del Stock (se inician y se ven acá).
- Eliminar un Product con historial, por cualquier camino.
- Eliminar un Archived product sin restaurarlo primero.
- Rechazar un archivado porque el Product no tiene historial.
- Fusionar Products, o tomar el nombre de un Archived product.
- Eliminar, archivar o restaurar varios Products a la vez; archivar o eliminar desde
  la propia lista.
- Una etiqueta "Archived" en los registros pasados.
- Pasar una Stock entry a un Archived product.
- Actualizaciones en vivo entre socios mientras una pantalla está abierta.
- **Settings** y sus grupos, incluidos los interruptores de precio (pricing-settings.md).
- Editar los Catalog attributes o el umbral en el lugar, sin un formulario y un guardado.
- Editar una Price entry, su VIP price incluido (ADR-0003).
- Copiar los precios de una regla oculta a una Price entry nueva.
- Un campo de precio en la Price entry para los Customer types que no son el VIP type, o una pantalla para fijar precios por tipo fuera de una Price entry: los entrega la parte de la pantalla de precios por tipo (pricing-settings.md).
- Un aviso cuando un List price posterior queda igual o por debajo de un VIP price.
- Otras reglas de precio por tipo (un porcentaje sobre el List price).
- Precios promocionales por fecha: los va a revertir la parte promotions (docs/adr/0060-the-applied-promotion-snapshot-is-typed-sale-promotion-rows-recorded-as-the-sale-stood-when-saved-and-never-recomputed.md; ver `sales.md`).
- Documentar la diferencia del formulario de precio con el diseño en lugar de alinearlo.
- Una elección de fecha en el paso 1 del Onboarding; cualquier cambio en las reglas de fecha de una Price entry.
- Un token nuevo o un cambio en el valor de cualquier token para el formulario de precio.
- Rehacer la flecha de regreso de la página archivada (navigation.md, ADR-0045).
- Un Stock status en vivo, Days left o un aviso "Warning" en un Archived product.
- Editar cualquier cosa desde la página de un Archived product o sus listas "See all".
- Un rechazo por choque de nombre o un estado de error para Restore.
- Métricas de uso de las páginas archivadas.
- Una palabra configurable para lo que vende un Business, en cualquier forma: configuración, columna, campo de la API o paso del Onboarding.
- Renombrar las rutas del front `/varieties/*`, las columnas `variety_id` (mientras no se renombre la tabla `variety`), los identificadores del código, los nombres de los hexágonos, los ids del registro de diseño o el nombre de este archivo.
- Las demás palabras propias de un solo tipo de negocio (gramos, "g", Indica share, Aroma, 🌿): #420 y #390.
- En la parte 3 de GH-1378: elegir la Unit de un Product en una pantalla; cualquier texto nuevo más allá de "Out" y "Out since dd/mm"; una línea de agotado en la página de un Product; un signo U+2212 en un Stock negativo o en un Adjustment negativo (siguen con el guion de `formatQuantity`); y los lugares que siguen en gramos: la confirmación de eliminar una Stock entry (#1376), y el aviso de Stock bajo y el panel de Home (#1377). El texto de quitar y el Bulk minimum de las filas de precio los pasó a la Unit del Product la parte 2 de GH-1582.
- En la parte 2 de GH-1582: las cifras de stock de otros lugares, el aviso de Stock bajo y Home (#1376, #1377); todo otro lugar que todavía escribe gramos, como Analysis y el formulario de Stock entry; elegir o cambiar la Unit de un Product; cualquier cambio en el texto del Catalog; mostrar el Bulk minimum en la tarjeta Today's prices o en la fila de la vista Catalog.
- El copy en español "producto" / "productos": llega con #317.
- Corregir los dibujos de `pantallas/` que todavía dicen "Variety": diseño lo hace en su propio trabajo.
- **El botón "Publish catalog" del bloque de título del celular**: lo trae una parte posterior. Hasta entonces su lugar no dibuja ningún elemento.
- En el segmento Catalog · Stock: los chips, los filtros, Promos, compartir y el "···" del dibujo; filas distintas por vista; un segmento fijo o pegajoso; guardar la vista en un path, una consulta o el almacenamiento del dispositivo; cambiar cuándo se habilitan las acciones de Stock; que la pestaña Products, Delete o Restore recuerden la vista Stock; un paso del historial por cambio de vista.
- En la fila de título del celular: mostrar la píldora "Product" o la palabra "New product", acortarla, achicar el título o el avatar, bajar las separaciones de 8 px o el objetivo de 44 px, cortar con puntos suspensivos o envolver la fila (D-8ecb8c1d).
- Cambiar en vivo, según el ancho de cada celular, entre la píldora y el botón redondo.
- Un botón redondo verde junto al avatar de Settings.
- Los demás encabezados del celular (Customers, Sales y otros) con el mismo choque de círculos verdes: cada uno con su propio issue.
- El + de la barra del celular, que abre New sale.
- Un bloque de título fijo o pegajoso, o un `header`, en el celular.
- Cualquier cambio en la disposición de la computadora (900 px y más).
- En el modelo de la fila del Catalog (GH-846, parte 1): conectarlo a una pantalla o cambiar la fila de hoy (parte 2); el Bulk minimum en la fila; una palabra para el estado "no entries"; cualquier entrada de archivado; lógica de unidad propia.
- **Lo que el dibujo `ProductoDetalle` tiene y la página no** (Decisión 1 del dueño, GH-850): la categoría, la unidad de venta, el bloque de costo y margen, el Save de toda la página y los chips de atributos libres, y cualquier marcador, sustituto deshabilitado o "coming soon" en su lugar. Desde GH-991, la parte de precios de ese bloque es la tarjeta Today's prices.
- En la parte 1 de GH-850: comportamiento, rutas, campos de la API o claves del Copy module nuevos; pulido dedicado de la computadora; la Design capture como criterio; el rediseño propio de cada sección (parte 2) y el registro y la evidencia de la página archivada (parte 3).
- En la parte 2 de GH-850: comportamiento, rutas, campos de la API, claves del Copy module o tokens nuevos; agregar o quitar una acción de una sección; un estilo nuevo para la acción de quitar; volver solo ícono un control de fila (D-8ecb8c1d rige solo las filas de título); pulido dedicado de la computadora; la Design capture como criterio; tocar los archivos prohibidos; y el registro y la evidencia de la página archivada (parte 3).
- En la tarjeta Today's prices (GH-991): la fila de costo y la línea de margen (#969), y cualquier lugar reservado para ellas; el Bulk minimum en la fila; una línea "no bulk price"; una fila de VIP price o de Customer-type price; cualquier acción, botón o link dentro de la tarjeta; una lectura propia de la API; cambiar el historial de precios, New price, "See all" o la fila de precio del bloque de estado; las etiquetas "Minorista" / "Mayorista" del dibujo; pulido dedicado de la computadora.

## Planned in GH-318

Todavía no está construido. Hasta que salga la parte nombrada, las secciones de arriba son lo que hace la app.

El epic permite que un Business describa lo que vende a su manera. Cada pasaje nombra el ADR que lo decide, la parte que lo va a entregar y la oración actual que va a reemplazar. La parte que entrega un pasaje lo quita de acá y edita Comportamiento y Fuera de alcance en el mismo diff.

### Categorías, subcategorías y atributos

Decidido en docs/adr/0055-configuration-is-stored-per-business-in-hexagons-split-by-reason-to-change-with-frozen-shared-values-read-through-each-reader-s-own-protocol.md; lo entrega la parte categories.

- Los Products se van a agrupar en categorías y subcategorías, de dos niveles, y cada Product va a pertenecer a exactamente una subcategoría. La lista, los selectores y los filtros van a agrupar por categoría y subcategoría.
- Una subcategoría se va a poder archivar solo cuando no tenga ningún Product sin archivar; una categoría, solo cuando ninguna de sus subcategorías esté sin archivar; la última subcategoría sin archivar del Business, nunca. Restaurar un Product cuya subcategoría está archivada se va a rechazar hasta que se restaure esa subcategoría.
- Los atributos se van a definir por subcategoría (nombre, tipo, obligatorio o no, se muestra en el Catalog o no). Un atributo para el que ningún Product tenga valor se va a poder eliminar; uno con algún valor solo se va a poder archivar, y se va a conservar cada valor.
- Pasar un Product a otra subcategoría va a conservar los valores de los atributos que comparten las dos subcategorías y le va a decir a quien vende, antes de confirmar, qué valores pierde el Product. La marca de Hidden product va a quedar en el Product, nunca como atributo.
- Va a reemplazar: "sus **Catalog attributes** (`catalog.md`)." en la lista de lo que reúne la página, y los atributos fijos de "### Catalog attributes, por Product" de catalog.md (citados en la propia sección "Planificado en GH-318" de `catalog.md`).

### Units y cantidades

Decidido en docs/adr/0056-a-stored-quantity-is-a-whole-number-of-hundredths-whatever-the-unit-and-decimals-only-validate-and-display.md; lo entrega la parte units.

- Cada Product va a tener una **Unit** con un nombre, una etiqueta corta y de 0 a 2 decimales, que se usa para su Stock, su precio, la cantidad vendida, el Bulk minimum y el Low-stock threshold. La Unit se va a elegir por Product al crearlo, de la lista propia del Business (#390), y nunca se va a preguntar en el Onboarding. Un Business va a poder mezclar Units. La Unit se va a bloquear una vez que el Product tenga historial.
- Una cantidad se va a guardar como un número entero de centésimos, cualquiera sea la Unit; los decimales de la Unit solo van a validar lo ingresado y decidir cómo se muestra (ADR-0056). Las cantidades de Units distintas nunca se van a sumar: una cifra que totaliza cantidades va a mostrar un monto por Unit.
- Va a reemplazar: "un List price por gramo en pesos enteros", "un Bulk price por gramo con su Bulk minimum en gramos (hasta dos decimales)" y "**Low-stock threshold**: gramos opcionales, mayores que cero, de hasta dos decimales". La línea de precio del modelo `catalogRow` ya escribe el precio en la Unit que recibe, con `priceWithUnit`, igual que la fila de la lista.

### Dinero

Decidido en docs/adr/0058-money-crosses-the-wire-in-currency-units-as-decimal-and-is-stored-per-business-at-scale-0-or-2-behind-one-adapter-helper.md; lo entrega la parte money.

- Los precios van a viajar en unidades de moneda, interpretados como Decimal, y se van a guardar en la escala propia del Business, 0 o 2. El Business va a tener su propio símbolo de moneda y sus decimales de dinero (de 0 a 2).
- Va a reemplazar "pesos enteros" en todos los lugares donde este archivo lo dice, y "Todo monto es mayor que cero." sigue rigiendo.

### El día del negocio

Decidido en docs/adr/0057-the-business-time-zone-replaces-argentina-days-today-is-worked-out-per-business-and-upkeep-is-due-when-its-last-check-was-not-on-the-business-s-own-today.md; lo entrega la parte time-zone.

- Cada Business va a tener una zona horaria, y "hoy" se va a calcular por Business. Las fechas registradas nunca se van a reescribir.
- Va a reemplazar: "Hoy es el día del negocio en hora de Argentina."

### Existing businesses

Decidido en docs/adr/0055-configuration-is-stored-per-business-in-hexagons-split-by-reason-to-change-with-frozen-shared-values-read-through-each-reader-s-own-protocol.md; lo entregan las partes que construyen cada configuración, cada una sembrando en los Businesses existentes su propio valor por defecto.

- Cada Business existente se va a migrar, sin reescribir ninguna fila guardada, a una categoría y una subcategoría que tengan emoji, Indica share y Aroma como atributos; la Unit "grams" / "g" con 2 decimales; "$" con pesos enteros; y VIP como Customer type. La marca de Hidden product va a quedar en cada Product. Va a poder agregar categorías y subcategorías; no se le va a imponer nada más. La palabra de pantalla no se migra: es "Product" / "Products" para todos y ya rige (docs/adr/0075-the-screen-word-is-always-product-and-no-product-word-setting-exists.md).
