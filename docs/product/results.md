## Jobs

**Cuando** abro la app, o paro entre pedidos o al final del día para ver cómo va hoy, esta semana o este mes, **quiero** ver en una sola pantalla qué vendí, cuánto me costó, cuánto gasté, cuánto gané (Profit), la plata que realmente se movió (Cash), quién me debe y cuánto me queda de cada Product, **para** saber si estoy ganando plata y cuánta tengo de verdad, y saber si tengo que reponer o cobrar una deuda, sin abrir Sales, Customers y Products una por una ni hacer ninguna cuenta.

El Profit y el Cash no existen en ningún otro lugar del producto, y son la razón de ser del Panel. El Panel de la planilla calculaba mal el Profit: bajaba la semana en que se compraba Stock. Mostrar la deuda y el stock en la misma pantalla es una comodidad que se suma a eso.

**Cuando** abro la app entre pedidos o al final del día, **quiero** ver qué vendí hoy, quién me debe y qué se está terminando, y actuar enseguida (cobrarle a un deudor, abrir un Product que está bajo, arreglar lo que me dice un aviso), **para** volver al Customer sin pasar por Customers y Products una por una ni hacer cuentas.

Este job afina el job del Panel de arriba y el job de navegación para Today (GH-45); no es un job nuevo. Su protagonista es el vendedor, en el teléfono y con poco tiempo. Week y Month son para la mirada semanal o mensual, y Analysis para todo lo más profundo. Antes, el vendedor entraba a Customers para cobrar y a Products Product por Product.

**Cuando** abro la app a mitad del día, **quiero** ver lo que vendí hasta ahora al lado de lo que había vendido a esta misma hora el mismo día de la semana pasada, **para** darme cuenta de un vistazo si hoy va mejor o peor que de costumbre y actuar mientras el día sigue. (Parte 1 de GH-497: afina el job del Panel para Today. Acá lo sirve, por ahora solo en el servidor, el bloque `today` de la lectura del Panel con So far, su comparación y las series por hora; lo dibujan partes posteriores de GH-497. Antes, el vendedor comparaba de memoria o recorriendo Sales y Analysis; la planilla nunca comparó dentro del día.) Criterios de éxito propios:

1. El bloque le da a la pantalla posterior todo lo que necesita para mostrar de un vistazo si hoy va arriba o abajo del mismo día de la semana pasada en lo que va del día, y por cuánto por ciento, sin que el vendedor ni el front hagan ninguna cuenta.
2. La comparación es justa: las dos ventanas cortan a la misma hora local del día, al segundo, y una Sale registrada en un día distinto de su fecha no entra en ninguna.
3. Las cifras cierran: las ventas y la cantidad de ventas de hoy son iguales a las de Sales y a los totales de Home, envío incluido, pagadas o no.
4. Con base 0 no hay porcentaje: nunca 0% ni "infinito".

**Cuando** abro Today en Home durante el día, **quiero** ver cómo vienen las ventas de hoy al lado de cada uno de los 6 días anteriores, y cuánta plata entró hoy separada por cada uno de mis Payment methods, **para** saber si hoy es un día normal y qué debería tener en mano por cada forma en que me pagan. (Parte 2 de GH-497: afina el job del Panel, "mirar un día… ventas, Profit y Cash lado a lado", para hoy y para la plata que de verdad entró. Acá lo sirven, por ahora solo en el servidor, `last_7_days` y Money in en el bloque `today`; lo dibujan partes posteriores de GH-497. La redacción no supone ningún medio en particular: "Cash" y "Transfer" son solo valores por defecto que se renombran (Assume nothing). Antes, el vendedor sumaba de memoria los Payments de hoy por medio, o contaba a la noche lo que tenía, e iba a Analysis para ver la forma de la semana; la planilla no tenía ni fecha ni medio de pago.) Criterios de éxito propios:

1. El total de Money in es igual, al peso, a los Payments recibidos del Cash de hoy, sin ninguna cifra sumada en el cliente.
2. El monto de cada medio son los Payments de hoy con ese medio, bajo su nombre actual; un medio archivado con Payments hoy aparece, y uno sin Payments hoy no.
3. Cuando está, `last_7_days` tiene 7 días, del más antiguo a hoy; un día desde el First record sin ventas muestra 0, y el último es igual a las ventas de hoy del Panel. (Desde la parte 10 de GH-320, un día anterior al First record es nulo y el campo entero es nulo sin historia antes de hoy: ver el job siguiente.)
4. La cantidad de sentencias del Panel no crece con la historia.

**Cuando** abro Home en el celular durante el día o al final, **quiero** ver las ventas de hoy al lado de las de los seis días anteriores, **para** darme cuenta de un vistazo si hoy es un día bueno o flojo, sin abrir Analysis ni hacer la cuenta yo. (Parte 10 de GH-320: afina el job de la parte 2 de GH-497 para que la serie no invente días. Acá lo sirve, por ahora solo en el servidor, `last_7_days` del bloque `today`, que ahora sabe dónde empieza la historia del Business, su First record; el gráfico que lo muestra es una parte posterior de GH-320. Antes, el vendedor comparaba a ojo el "Sold today" de Home con su memoria, la pestaña Week, Analysis o la planilla: nada en Home pone hoy al lado de los días recientes.) Criterios de éxito propios, juzgados en la API:

1. El elemento de hoy de `last_7_days` es igual a "Sold today" del mismo Panel, porque los dos salen de los mismos buckets: el vendedor nunca ve dos cifras distintas para hoy.
2. Un día anterior al First record del Business tiene `sales` nulo, nunca $0; un día desde el First record sin ventas tiene $0. Un Business nuevo nunca parece haber tenido días en cero.
3. Sin First record, o con el First record hoy o después, el campo entero `last_7_days` es nulo, así que el gráfico posterior no muestra nada en lugar de un punto solo.

**Cuando** abro Home en el celular durante el día, **quiero** ver qué Products están agotados o por agotarse, cuáles se vendieron más desde el lunes y cuánto Profit lleva el mes, **para** decidir qué reponer y qué ofrecer sin abrir Products ni Analysis. (Parte 4 de GH-497: une el job de stock del Brief, "saber qué puedo ofrecer y cuándo un Product se está por terminar", con el del Panel, "saber si gano plata". Acá lo sirven, por ahora solo en el servidor, `low_stock`, `best_sellers` y `month_profit` en el bloque `today`; lo dibujan partes posteriores de GH-497. Antes, el vendedor recorría Products y What you have left Product por Product para ver qué estaba bajo o agotado, abría Analysis → Month para el Profit del mes y adivinaba de memoria lo más vendido de la semana, porque ninguna pantalla lo mostraba.) Criterios de éxito propios:

1. Solo con Today, el vendedor sabe qué reponer primero: los agotados antes que los bajos y, dentro de cada grupo, el que tiene menos Days left primero; un Stock negativo se ve con su cifra.
2. Today nunca da otra cifra que el resto de la app para lo mismo: el Stock y el estado de cada fila de `low_stock` son los de Products; `month_profit`, con su pendiente por Unit, es el de la fila Month de Analysis; `best_sellers` es la plata cobrada desde el lunes, sin envío y con los Gifts en $0; `count` sale de la misma función que las filas.
3. La cantidad de sentencias del Panel no crece con la historia, y nada de otro Business aparece ni deja ver que existe.

**Cuando** abro Home en el celular para ver cómo viene el día, **quiero** ver solo lo que vendí, lo que me deben y mi Stock por Product, **para** llevar el negocio de un vistazo sin avisos de configuración en el medio.

Afina el job del Panel: Home muestra el día, no configura el Business. Antes, Home mostraba arriba un elemento de primer uso (el aviso "Go on to the setup" del Onboarding, la lista de pasos de primer uso o "Start with your products") y el aviso posterior a la Spreadsheet import, hasta que la configuración se terminaba. El dueño los sacó (`docs/design/redesign/registro-unificado.md`, "Se sacan los avisos de primer uso"), y la parte 3 de GH-495 borra lo que quedaba de ellos en el código de Home. La configuración sigue en el Onboarding (al aceptar la Invitation o abriendo `/onboarding`), en Settings y en la página del Product. Criterios de éxito propios:

1. Home no muestra ningún aviso de primer uso para un Business en Onboarding, uno anterior al Onboarding, uno importado ni uno sin precio hoy; en todos los casos se ve como el de un Business con la configuración terminada.
2. Un Business nuevo sigue entrando al Onboarding al aceptar su Invitation, y cada acción de configuración sigue alcanzable desde Settings o la página del Product.
3. Nada en la app ni en sus tests nombra ni muestra los avisos sacados.
4. El glosario y los docs describen el producto como es ahora.

**Cuando** saco gramos de mi propio stock sin venderlos (para convidar en una fiesta y que la gente conozca el negocio, o para consumo propio), **quiero** registrarlo desde el teléfono en pocos toques (fecha, Products y gramos, Withdrawal reason), **para** mantener bien el stock y ver en el Profit lo que me costó promocionar el negocio y lo que consumí, sin registrar una venta que nadie hizo ni un Adjustment que se lee como Stock perdido. (Acá lo sirven las líneas de costo por Withdrawal reason de Week y Month; el Stock withdrawal se define en stock.md.)

**Cuando** saco stock sin venderlo, **quiero** registrarlo bajo un Withdrawal reason con mis propias palabras, **para que** Home y Analysis muestren cuánto me cuesta cada tipo de Stock withdrawal y cuánto baja mi Profit. (GH-318, parte de Withdrawal reasons: acá lo sirve una línea de costo por Withdrawal reason en Week y Month, en el orden de la lista del Business; la lista se define en stock.md.)

**Cuando** abro Home para ver cómo va hoy, la semana o el mes, **quiero** que el costo de cada Withdrawal reason muestre solo la parte que de verdad conozco, con lo que todavía no tiene costo marcado en su propia Unit, **para** confiar en el Profit y nunca confundir un costo desconocido con $0. (Parte 2 de GH-1487: afina el job del Panel y el de los Withdrawal reasons para un Business que no vende en gramos, y lleva a Home la regla que el Profit ya fija para Analysis. Acá lo sirven la línea toda pendiente de cada Withdrawal reason, con cada Unit en su propia abreviatura, y el rechazo de toda la lectura del Panel ante una cantidad pendiente ilegible. Antes, Home armaba esa marca solo en gramos y una cantidad pendiente ilegible no hacía fallar su lectura.) Criterios de éxito propios:

1. Un Business en gramos ve Home exactamente como antes en Today, Week y Month: el mismo texto y las mismas cifras, la línea toda pendiente "N g without cost" y la nota fija "includes pending cost" incluidas.
2. Cuando una cantidad pendiente no se puede leer o es menor que 0, falla toda la lectura de Home: muestra su error genérico (`common:genericError`, role alert), nunca una cifra a medias, "$ 0", una marca "without cost" ni el Offline notice; InicioFondo no dibuja nada; la próxima lectura buena vuelve a mostrar las marcas de hoy.
3. Un solo módulo de pantalla arma el texto "without cost", y una prueba de bloqueo sin lista de excepciones falla si otro lo arma o lee la cantidad pendiente cruda.

**Cuando** llevo el negocio desde el teléfono entre pedidos o en medio de un chat con un Customer, varias veces por día, **quiero** que la app esté ordenada según lo que hago de verdad y con qué frecuencia, **para** volver al Customer en vez de buscar entre menús. (Es el job de navegación, navigation.md. Acá lo sirve Today, que muestra lo que se puede resolver hoy, con "Collect" en cada deudor.)

**Cuando** necesito registrar una Expense, sacar Stock, ver cómo va el negocio o cambiar una configuración desde el celular, **quiero** encontrarlo donde ya vive ese contexto (Analysis en Home, "Take from stock" en la vista de stock de Products, Settings en el encabezado), **para** terminar en pocos toques sin pasar por un menú que lo junta todo. (GH-651, el retiro de More, navigation.md: acá lo sirven el avatar "Settings" del encabezado de Home y el segmento Home | Analysis.)

**Cuando** estoy en la pestaña Home del celular y quiero pasar entre la vista en vivo y la vista de historia de mi negocio, **quiero** que las dos opciones se llamen como las vistas que abren, Home y Analysis, **para** saber dónde estoy y adónde me lleva la otra opción sin un "Today" encima de otro. (#733, navigation.md: afina el job de navegación para el celular. Acá lo sirve la opción "Home" del segmento, elegida en Home encima de las pestañas Today · Week · Month del Panel, que no cambian.)

**Cuando** abro Home en el celular entre pedidos, **quiero** que arriba de la pantalla se vea qué día estoy mirando y poder pasar entre Home y Analysis con un toque, **para poder** ver cómo va el día o el mes. No necesito que la app me diga en qué Business estoy, porque ya lo sé. (Parte 2 de GH-723, navigation.md: afina el job del Panel y el de navegación para el celular. Acá lo sirve el encabezado compartido de Home y Analysis, con la línea de fecha, el avatar y el segmento. Antes, el nombre del Business y la Yerba mark ocupaban arriba de la pantalla y la fecha de las cifras no se veía.)

**Cuando** estoy en Home o en Analysis en el celular y necesito cambiar algo de mi Business, **quiero** abrir Settings directo desde el encabezado, **para poder** cambiarlo y volver a mis números sin buscarlo. (Parte 3 de GH-495, navigation.md: afina el job de Settings y el de navegación para el celular. Acá lo sirve el avatar "Settings" de la fila de fecha de Home, un link con las iniciales del Business, con su caja de 44×44 y el círculo de 36 px del dibujo.)

**Cuando** un Product que cargué por error, o uno con el que ya no trabajo, sigue apareciendo en mis listas y selectores, **quiero** sacarlo desde el teléfono en pocos toques, eliminándolo si nunca se movió y archivándolo si tiene historial, **para que** mis listas muestren solo lo que todavía vendo, ninguna cifra pasada de ventas, stock, costo o Profit cambie, y pueda volver a tenerla exactamente como estaba si empiezo a venderla de nuevo. (Acá lo sirve What you have left, que deja afuera los Archived products mientras todas las cifras del período siguen iguales; se define en varieties.md.)

**Cuando** cambio o reviso la barra del celular, **quiero** que un ADR y los docs del producto digan qué es el +, dónde vive, cuándo se muestra y cómo se llama, **para** distinguir una regresión del diseño decidido sin leer el código ni el plan de GH-727. (Parte 4 de GH-727: es el job del mantenedor y de quien revisa en su nombre, y su lugar de referencia es navigation.md, "La barra del celular y su +". Acá lo sirve que Home nombre como su acción principal el + de la barra del celular, nunca un "+ New sale" flotante, que ya no existe.)

**Cuando** abro la app entre pedidos en el celular, **quiero** ver de un vistazo en qué día está mi negocio, qué vendí, qué me deben y qué stock me queda, **para** decidir qué hago después sin abrir otras pantallas. (Parte 3 de GH-880, dentro del Today nuevo del celular de GH-497: afina el job del Panel para la vista Today, de solo lectura y con cada cifra del servidor. Acá lo sirve, por ahora solo detrás de la constante `NEW_TODAY_PHONE`, que sale en `false`, el árbol nuevo (`TodayDateRow` y `TodayGrid`): responde primero "¿qué día es en mi negocio?" con la línea de fecha con el día de la semana, y le da a las tarjetas de partes posteriores una grilla donde ubicarse. Antes, y hasta que la parte 10 de GH-497 dé vuelta la bandera, el vendedor lee el encabezado actual con la fecha dd/mm y la pestaña Today del Panel; esta parte no agrega ninguna capacidad.) Criterios de éxito propios:

1. La línea de fecha muestra siempre el día del Business que da `me.today` (por ejemplo "Thursday 29 October"), nunca el del reloj ni la zona horaria del teléfono, aunque difieran.
2. En el teléfono, el Today nuevo no se desplaza de costado (se mide en la parte que da vuelta la bandera); el avatar "Settings" y el segmento Home | Analysis funcionan como hoy, y el lugar vacío de "Editar" es invisible e inerte.
3. Mientras `NEW_TODAY_PHONE` está en `false`, nadie ve ningún cambio, ni en el teléfono ni en la computadora.

**Cuando** miro mi semana o mi mes en Home, **quiero** que "You gave away" muestre lo que me costaron los Gifts, **para** ver cuánto le cuesta a mi negocio regalar lo que vendo. (Parte 2 de GH-1472, decisión del dueño del 2026-12-13: afina el job del Panel, "saber si gano plata", para Week y Month. Acá lo sirve la cifra de plata "You gave away" de Week y Month, que lee `gift_cost` de la lectura del Panel. Antes, la línea mostraba gramos, que se suman entre Units distintas y no dicen nada de plata.) Criterios de éxito propios:

1. La cifra es un monto de plata: el costo de los Gifts con fecha en el período, de sus Lots tal como están hoy.
2. Cuando parte o todo ese costo todavía no se conoce, la pantalla lo dice y nunca muestra $0 por él: con una parte pendiente, el monto con costo más la nota "includes pending cost"; todo pendiente, "without cost" más la nota.
3. Today no cambia: la lectura del Panel conserva `quantity_gifted` en `periods.today`, y la pestaña Today sigue sin mostrar You gave away (criterio 9).

**Cuando** regalo productos dentro de una Sale, **quiero** que la línea "You gave away" de Week y Month en Home muestre lo que me costaron esos Gifts, tomados de sus Lots primero el más antiguo tal como están hoy, **para** confiar en que el Profit ya cuenta lo regalado y juzgar si me conviene regalar. (#1510, seguimiento de la parte 2 de GH-1472: afina el job de arriba, y la redacción no supone ningún tipo de producto ni ninguna Unit (Assume nothing). Quien vende no hace nada distinto. Acá lo sirven las pruebas del Lot order, que cuidan que la cifra que entregó #1489 siga bien cuando se agregan, corrigen o toman Lots en otro orden, la línea "Regalaste" de la muestra y esta definición escrita. Antes, solo las pruebas propias de #1489 cuidaban la cifra, así que una regresión del Lot order, como una Stock entry con fecha atrasada o un Gift con fecha anterior a una venta, podía pasar sin que nadie la viera.) Criterios de éxito propios:

1. **Último Draw sobre dos Lots (Caso A)**: un Gift que es el último Draw de su Product, sobre dos Lots de costos distintos, muestra su costo exacto, y eliminar su Sale baja el Cost of goods sold exactamente en ese monto. Así queda demostrado que el Gift cost es una parte del Cost of goods sold y nunca un segundo descuento del Profit.
2. **Gift con fecha anterior a una línea vendida (Caso B)**: el Gift muestra solo su propio costo, nunca el de la línea vendida, y cuando se agrega una Stock entry antes en el Lot order pasa a un monto nuevo que coincide con los Lots tal como están ahora.
3. **Muestra**: la línea "Regalaste" muestra plata, o "without cost" cuando el monto es nulo, nunca $0 por algo pendiente; en el negocio de muestra las dos filas dicen "$ 0" sin nota, porque el Gift sale de una Harvest.
4. **Definición escrita**: este archivo describe la línea de Home como Gift cost en plata, con la nota de Pending cost; ningún pasaje de Home la describe como una cantidad, y ninguna línea le deja trabajo pendiente a #1510.
5. **Nada más cambia**: ningún comportamiento, pantalla, API ni texto de la app.

Criterios de éxito:

1. **Un vistazo, desde el teléfono**: el Panel abre, y cambiar entre Today, Week (de lunes a domingo) y Month responde, en menos de 300 ms con unos cientos de ventas. Cada período muestra su rango de fechas.
2. **Nunca contradice a las pantallas propias**:
   - el total y la cantidad de ventas del período son iguales a los de Sales para el mismo período;
   - el total, la cantidad y la fecha más antigua de Owed to you son iguales a los de la sección "Owed to you" de Customers;
   - los gramos, el estado y los Days left de cada Product son iguales a los de Products;
   - el Profit, el Cost of goods sold, el Stock shortfall, el costo de cada Withdrawal reason, las Expenses y el Cash de Week y Month son iguales a la fila de Analysis para la misma semana y el mismo mes.

   Cualquier cifra que no coincida es un defecto.
3. **Profit y Cash son honestos**:
   - Profit = ventas − Cost of goods sold − Stock shortfall − el costo de cada Withdrawal reason − Expenses (CONTEXT.md: Profit).
   - Cash = Payments recibidos − Expenses − Purchases, cada uno contado en su propia fecha.
   - Aparecen uno al lado del otro con esos nombres, en Week y Month.
   - Una cifra negativa se muestra tal cual, nunca se oculta ni se lleva a cero.
   - El Pending cost se marca, nunca se toma como $0 (ADR-0009). El Profit se calcula entonces sobre la parte con costo.
   - El Stock perdido por un Adjustment negativo baja el Profit en la fecha del Adjustment.
   - Los gramos retirados bajan el Profit en la fecha del Stock withdrawal, cada Withdrawal reason en su propia línea, nunca dentro del Cost of goods sold ni del Stock shortfall.
   - Las Stock entries y los Stock withdrawals corregidos se ven la próxima vez que se abre el Panel: un período no tiene fecha de cierre.
   - Archivar o restaurar un Product no mueve ninguna cifra.
4. **Quién debe y qué queda, de un vistazo**: la plata adeudada, cada deudor a un toque de cobrarle, y el stock de cada Product sin archivar con su estado. El estado se dice por forma y palabra, nunca solo por color.
5. **Los Businesses nunca se mezclan** (ADR-0004): cada cifra sale solo del Business de quien consulta, y la ruta del Panel entra en el barrido de aislamiento. Ninguna cifra va a la consola ni al almacenamiento del navegador.
6. **Nada inventado, nada calculado en el navegador**:
   - cada cifra viene del servidor;
   - un período sin actividad muestra ceros reales;
   - el Average sale no muestra nada cuando el período no tiene ventas.
7. **Un Stock withdrawal no es una venta**: registrar uno deja exactamente como estaban las ventas, la cantidad de ventas, el Average sale, los gramos vendidos, You gave away, el Cost of goods sold, el Stock shortfall y el Cash.
8. **Cobrar en un toque desde Today**: "Collect" en cada fila de deudor del bloque "Owed to you" abre Record payment con ese Customer elegido, con nombre accesible "Collect from <name>"; volver o "Close" sale con un solo movimiento.
9. **Today es solo lo que se puede resolver**: lo vendido hoy, después Owed to you, después What you have left; un Product bajo lleva a su página; ninguna cifra de resultado (Profit, Cash, costos, Expenses, You gave away, Purchases) se muestra en Today. El `month_profit` que el bloque `today` trae desde la parte 4 de GH-497 todavía no se muestra; la parte de pantalla de GH-497 que lo dibuje revisa este criterio.
10. **Sin primer uso en Home**: Home no muestra ningún elemento de primer uso (ni el aviso del Onboarding, ni la checklist, ni "Start with your products", ni el aviso posterior a la Spreadsheet import) para ningún Business, cualquiera sea el estado de su configuración. Un Business en configuración ve el Panel normal con sus estados vacíos de siempre, sin texto de configuración.
11. **Cada aviso lleva a su arreglo**: "Your Telegram catalog is out of date" abre la pantalla del Catalog; en el teléfono, el avatar "Settings" del encabezado abre Settings, y en una computadora la fila del Business de la barra lateral.
12. **Como en el diseño**: Home, `InicioOscuro` (Home, tema oscuro) e `InicioCompu` (Home, disposición de computadora) coinciden con `docs/product/design-system/pantallas/`, en teléfono y computadora, en los dos temas.
13. **Nada cambia para un Business existente** (GH-318, parte de Withdrawal reasons): ve los mismos costos, Profit y Cash; la única diferencia visible es que la línea "Promotion" ahora dice "Marketing".
14. **Analysis a un toque** (GH-651): en el teléfono, el segmento Home | Analysis de Home abre Analysis en 1 toque, y Home siempre abre en su vista Home; las pestañas Today · Week · Month del Panel no cambian.
15. **El segmento nombra sus vistas** (#733): en el teléfono, las opciones del segmento dicen "Home" y "Analysis", en pantalla y en su nombre accesible; ninguna dice "Today". La única "Today" de Home es la pestaña del Panel.
16. **El encabezado del día** (parte 2 de GH-723): en el teléfono, Home muestra arriba la fecha de hoy como dd/mm, el avatar "Settings" y el segmento, en el mismo lugar que Analysis, sin el nombre del Business, sin la Yerba mark y con un solo h1, oculto a la vista. Nada más del encabezado se toca, y está en todos los estados de Home. En la computadora, el nombre del Business sigue arriba del h1 visible y la pantalla se ve igual que antes.
17. **Settings a un toque, como el dibujo** (parte 3 de GH-495): en el teléfono, el avatar de Home abre Settings en 1 toque, muestra las iniciales del Business, un lector de pantalla dice "Settings" y se alcanza con el teclado; su caja táctil mide 44×44 y pasa `touch-target`; no aparece a 900 px y más. Los criterios propios están en navigation.md (38–41).
18. **Ningún botón flotante descrito como actual** (parte 4 de GH-727): este archivo nombra la acción principal de Home en el teléfono como el + de la barra (navigation.md, "La barra del celular y su +"), y todo "+ New sale" que queda acá es el de la barra lateral de la computadora. Nada de lo que ve o hace quien vende cambia.
19. **So far, justo y listo para mostrar** (parte 1 de GH-497): la lectura del Panel trae, en su bloque `today`, las ventas de hoy, So far de hoy y del mismo día de la semana pasada, su cambio en porcentaje y las dos series por hora, todo calculado en el servidor; las dos ventanas cortan a la misma hora local al segundo, una Sale registrada en un día distinto de su fecha no entra en ninguna, y con base 0 no hay porcentaje. Nada de lo que ve quien vende cambia en esta parte.
20. **Los últimos 7 días y Money in, listos para mostrar** (parte 2 de GH-497, con la regla del First record de la parte 10 de GH-320): la lectura del Panel trae, en su bloque `today`, `last_7_days` (nulo sin historia antes de hoy; si no, 7 días, del más antiguo a hoy, nulo en un día anterior al First record, 0 en un día desde el First record sin ventas, y el último igual a las ventas de hoy) y Money in (total igual, al peso, a los Payments recibidos del Cash de hoy, y un monto por cada Payment method con Payments hoy, archivados incluidos, con su nombre actual y en el orden de la lista), todo calculado y ordenado en el servidor. Nada de lo que ve quien vende cambia en esta parte.
21. **Qué se termina, lo más vendido y el Profit del mes, listos para mostrar** (parte 4 de GH-497): la lectura del Panel trae, en su bloque `today`, `low_stock` (cada Product sin archivar agotado o bajo, Hidden products incluidos, con el Stock y el estado de Products, los agotados primero y después por Days left y nombre, sin tope y con `count` de la misma función), `best_sellers` (hasta 4 Products con más plata cobrada desde el lunes hasta hoy, sin envío, con los Gifts en $0, sin los de $0, archivados incluidos y los empates por nombre) y `month_profit` (la misma cifra y el mismo pendiente por Unit que la fila Month de Analysis, siempre presente), todo calculado y ordenado en el servidor. Nada de lo que ve quien vende cambia en esta parte.
22. **Los últimos 7 días saben dónde empieza la historia** (parte 10 de GH-320): el elemento de hoy de `last_7_days` es igual a "Sold today" de la misma respuesta; un día anterior al First record tiene `sales` nulo, nunca $0, y un día desde el First record sin ventas tiene $0; el campo entero es nulo cuando el Business no tiene First record o lo tiene hoy o después. Otro Business nunca cambia la serie, y no se agrega ninguna lectura. Nada de lo que ve quien vende cambia en esta parte.
23. **El Today del teléfono, detrás de su bandera** (parte 3 de GH-880): con `NEW_TODAY_PHONE` en `false`, que es como sale, Home y Analysis se ven y funcionan exactamente igual que antes en el teléfono y en la computadora. El árbol nuevo (`TodayDateRow` y `TodayGrid`) que la bandera monta en `true` muestra el día del Business de `me.today` como "Thursday 29 October", nunca el del reloj o la zona horaria del teléfono; el lugar vacío de "Editar", inerte; el avatar "Settings" y el segmento como hoy; un solo h1, oculto; y una grilla de 2 columnas, vacía en esta parte.
24. **Lo pendiente en su propia Unit, y nunca una cifra a medias** (parte 2 de GH-1487): un Business en gramos ve Home exactamente como antes; la línea toda pendiente de un Withdrawal reason muestra cada Unit con su propia abreviatura, sin sumar nunca Units distintas; una cantidad pendiente ilegible o menor que 0 hace fallar toda la lectura del Panel, Home muestra su error genérico existente, nunca el Offline notice, "$ 0" ni una marca "without cost", e InicioFondo no dibuja nada; un solo módulo de pantalla arma el texto "without cost", cuidado por una prueba de bloqueo sin lista de excepciones.
25. **Lo regalado, en plata** (parte 2 de GH-1472, decisión del dueño del 2026-12-13): en Week y Month, "You gave away" muestra el costo de los Gifts del período en el formato de plata del Business, de sus Lots tal como están hoy; con una parte pendiente, el monto con costo y la nota "includes pending cost"; todo pendiente, "without cost" y la nota, nunca "$ 0"; un Gift de un Lot de costo $0 muestra el cero de plata sin nota. El Cost of goods sold y el Profit no cambian, y Today tampoco.
26. **Lo regalado sigue al Lot order** (#1510): un Gift que es el último Draw de su Product sobre dos Lots de costos distintos da su costo literal exacto, y eliminar su Sale baja el Cost of goods sold exactamente en ese monto; un Gift con fecha anterior a una línea vendida da solo su propio costo literal, y pasa a otro literal cuando se agrega una Stock entry antes en el Lot order. La muestra sigue diciendo "$ 0" sin nota en sus dos filas "Regalaste". Nada de lo que ve quien vende cambia.

# Resultados

Si un Business gana plata y cuánta tiene de verdad, hoy, esta semana y este mes: el Panel de Home. Es de solo lectura y lo ve solo su Business (ADR-0004). Lee:

- las ventas y sus totales, de sales;
- el Cost of goods sold (con el costo de los Gifts como una parte suya), el Stock shortfall y el costo de los Stock withdrawals por Withdrawal reason, de los Lots de stock (ADR-0009, ADR-0010);
- las Expenses, de expenses;
- las Purchases, de stock;
- los Payments (con el `payment_method_id` de cada uno), los Balances y el Settlement, de payments (ADR-0012);
- los Payment methods del Business (id, nombre actual y posición, archivados incluidos), de payment-methods, mediante el puerto `PaymentMethods` (ADR-20261111-payment-methods-by-id);
- el Stock status y los Days left, de stock;
- el nombre de cada Product y si está archivado, de varieties;
- el estado del Pinned catalog, de pinned-catalog.

No calcula nada que esas capacidades ya calculen, más allá de sumarlo. Sus cifras por período salen del único cálculo que también lee Analysis (ADR-0020): el Profit de acá y el de Analysis son la misma cifra. El First record que ese cálculo ya devuelve (`scan`) es el mismo que usa Analysis, y el Panel lo reutiliza para `last_7_days` sin ninguna lectura más. Home no lee `/first-run` ni `/onboarding-progress` y no muestra ningún elemento de primer uso. Un Archived product (varieties.md) sale de What you have left y de `low_stock`, mientras que todas las cifras del período, `best_sellers` incluido, lo siguen contando.

## Comportamiento

### Períodos

- Today, Week y Month, en hora argentina, con las mismas definiciones que Sales. No hay Dates.
  - Week es la semana de lunes a domingo que contiene hoy.
  - Month es el mes calendario en curso.
- El Panel abre en Today.
- **Rangos**: "Today 03/10", "28/09 – 04/10" y "01/10 – 31/10".
  - Siempre `dd/mm`, sin nombres de mes, aunque una semana cruce a otro mes o año.
  - Un rango cubre el período entero, incluidos los días que faltan. Las cifras cubren solo lo registrado.

### Cifras por período

Cada cifra se cuenta en su propia fecha. Las ventas, el Cost of goods sold, el costo de lo regalado, el Stock shortfall, el costo de cada Withdrawal reason, las Expenses, el Profit y el Cash salen del mismo cálculo por período que Analysis (ADR-0020), nunca de una segunda suma. Cuentan todos los Products, los archivados incluidos.

- **Ventas**: la suma de los totales de las ventas del período, envío incluido, pagadas o no. Es la misma cifra que el total de Sales. Su título sigue a la pestaña: "You sold today", "You sold this week" o "You sold this month". Los Stock withdrawals nunca son ventas.
- **Cantidad de ventas**: cuenta ventas, no líneas.
- **Average sale**: ventas ÷ cantidad de ventas, redondeado al peso entero con mitad hacia arriba. No se muestra nada cuando no hay ventas.
- **Gramos vendidos**: los gramos de las líneas del período que no son Gifts.
- **Costo de lo regalado** ("You gave away", solo en Week y Month; parte 2 de GH-1472, decisión del dueño del 2026-12-13): lo que cuestan los Gifts con fecha en el período, de sus Lots tal como están hoy, primero el más antiguo (ADR-0009). Se muestra en el formato de plata del Business.
  - Es una parte del Cost of goods sold, que ya incluye los Gifts, nunca otro descuento: el Cost of goods sold y el Profit no cambian por él.
  - Se acumula solo en la rama de Gift de la misma pasada que calcula el Cost of goods sold y se lee solo mediante `Buckets.gift_cost`, nunca restando del Cost of goods sold ni con una segunda pasada sobre los Draws. El valor `GiftCost` se arma solo ahí y valida que el monto es nulo exactamente cuando todo está pendiente, y que todo pendiente implica alguna parte pendiente; la lectura del Panel y sus esquemas (`GiftCostOut`) solo lo copian.
  - Un Gift sacado de un Lot de costo $0 (una Harvest o un Opening stock sin costo) cuesta $0 y no está pendiente.
  - Los gramos retirados nunca son Gifts.
  - Viaja como `gift_cost` en `periods.week` y `periods.month` de la lectura del Panel, en exactamente una de tres combinaciones de marcas, cada una con el monto que admite: sin nada pendiente, `{"amount": <un número, 0 o más>, "any_pending": false, "all_pending": false}` (0 sin Gifts o cuando todos salen de Lots de costo $0; el costo de los Gifts cuando lo tienen); con una parte pendiente, `{"amount": <el monto con costo, 0 o más>, "any_pending": true, "all_pending": false}`; todo pendiente, `{"amount": null, "any_pending": true, "all_pending": true}`. El monto viaja como `cost_of_goods` (ADR-0058).
  - `periods.today` conserva `quantity_gifted` (los gramos de las líneas de Gift de hoy) y no tiene `gift_cost`; `periods.week` y `periods.month` no tienen `quantity_gifted`. Reemplazar `quantity_gifted` por `gift_cost` en Week y Month es un cambio de la respuesta del Panel que se declara en el PR con una línea `Breaking-API:` (ADR-0066).
  - Para leer este cálculo, `/panel` no lee ninguna Unit de Product.
  - Analysis muestra este mismo Gift cost: la cifra de You gave away de Home y la de Analysis para el mismo período son la misma cifra, el costo de lo regalado en Money. Las Units solo aparecen en la marca "and … without cost" de Analysis, con la abreviatura de cada Unit.
- **Cost of goods sold** ("Cost of goods sold"): lo que cuestan los gramos de las Sale lines del período (Gifts incluidos), de sus Lots tal como están hoy (ADR-0009, ADR-0010). No incluye el costo de un Adjustment negativo ni el de un Stock withdrawal.
- **Stock shortfall** ("Stock shortfall"): lo que cuestan los gramos sacados por los Adjustments negativos del período, en la fecha del Adjustment, de sus Lots tal como están hoy, primero el más antiguo (CONTEXT.md: Stock shortfall). Se muestra como "Stock shortfall $ X" solo cuando el período tiene algún Adjustment negativo; si no, la línea se deja afuera. Nunca incluye un Stock withdrawal.
- **Costo de cada Withdrawal reason** (una línea con el nombre del Withdrawal reason, por ejemplo "Marketing $ X" u "Own use $ X"): lo que cuestan los gramos de los Stock withdrawals del período con ese Withdrawal reason, en la fecha del Stock withdrawal, de sus Lots tal como están hoy, primero el más antiguo. Se muestra solo cuando el período tiene un Stock withdrawal de ese Withdrawal reason; si no, su línea se deja afuera. Las líneas siguen el orden de la lista de Withdrawal reasons del Business, y el nombre es el actual del Withdrawal reason, también para los períodos pasados. Su parte pendiente viaja como `pending_quantity_by_unit: [{unit, quantity}]`, una entrada por Unit en el orden del enum y `[]` cuando nada está pendiente; nunca suma dos Units.
- **Expenses** ("Expenses"): la suma de las Expenses del período.
- **Purchases**: la cifra de Purchases del período (Week y Month de Home y Analysis), cuyo texto en pantalla está en `web/src/copy/common.ts`, es el costo total de las Stock entries de origen Purchase del período. La redacción de ese texto en la app queda pendiente bajo #330.
- **Profit**: ventas − Cost of goods sold − Stock shortfall − el costo de cada Withdrawal reason − Expenses.
  - Cuando parte de su costo está pendiente, se calcula sobre la parte con costo: las ventas de los gramos pendientes se dejan afuera (ventas − (ventas sin envío − ventas de gramos con costo) − Cost of goods sold con costo − Stock shortfall con costo − el costo con costo de cada Withdrawal reason − Expenses), con las ventas de gramos con costo por línea como las define el Margin de CONTEXT.md (total de la línea × gramos con costo ÷ gramos de la línea, con mitad hacia arriba). La cifra de ventas que se muestra sigue siendo la venta completa.
  - Es la misma cifra que Analysis muestra como Profit para la misma semana o el mismo mes.
  - Lleva el tratamiento de acento del diseño cualquiera sea su signo: el acento marca la cifra principal, no si es buena o mala.
- **Cash**: Payments recibidos − Expenses − Purchases. Los Payments recibidos son todos los Payments con fecha en el período, tanto los On-the-spot payments como los posteriores, cada uno en su propia fecha. El Cash se muestra al lado del Profit. Un Stock withdrawal nunca lo toca.

### Lo que va del día: el bloque `today` (partes 1, 2 y 4 de GH-497 y parte 10 de GH-320, solo servidor)

La lectura del Panel (`GET` del Panel, `PanelOut.today`) trae un bloque para Today con la comparación de So far (parte 1), las ventas de los últimos 7 días y Money in (parte 2, con la regla del First record de la parte 10 de GH-320), y lo que se termina, lo más vendido de la semana y el Profit del mes (parte 4). En estas partes ninguna pantalla lo muestra: lo dibujan partes posteriores de GH-497 y de GH-320. Week y Month no cambian por este bloque.

- **Campos**:
  - `sales`: el total de ventas de hoy, envío incluido, pagadas o no; la misma cifra que "You sold today" y que Sales.
  - `sales_count`: la cantidad de Sales de hoy, no de líneas.
  - `so_far`: las ventas de hoy dentro de la ventana de So far.
  - `last_week_so_far`: la misma medida para el mismo día de la semana, una semana atrás.
  - `last_week_day`: esa fecha (hoy − 7 días).
  - `change_percent`: el cambio de `so_far` contra `last_week_so_far`, en porcentaje entero con signo.
  - `hourly_today` y `hourly_last_week`: el total acumulado por hora local de cada día.
  - `last_7_days[{day, sales}] | null`: las ventas de hoy y de cada uno de los 6 días anteriores, con `sales` nulo en un día anterior al First record; el campo entero es nulo sin historia antes de hoy (parte 10 de GH-320).
  - `money_in{total, methods[{payment_method_id, name, amount}]}`: Money in, los Payments de hoy por Payment method y su total.
  - `low_stock{count, rows[{product_id, name, quantity, status}]}`: los Products agotados o bajos, en orden de reposición (parte 4).
  - `best_sellers[{product_id, name, sales}]`: los Best sellers, hasta 4 Products con más plata cobrada desde el lunes (parte 4).
  - `month_profit{amount, pending_quantity_by_unit}`: el Profit del mes en curso y lo que sigue pendiente detrás, una entrada `{unit, quantity}` por Unit en el orden del enum (parte 4).
- **Hora de una Sale**: la que sale de su `recorded_at` (el momento en que se registró por primera vez, en UTC). Una Sale registrada en su propia fecha, en hora local del Business, cuenta en su hora local; una registrada en cualquier otro día, antes o después, cuenta al final de su propia fecha (hora 23).
- **Ventana de So far**: una Sale entra solo si se registró en su propia fecha y su hora local del día es igual o anterior a la de ahora, al segundo (14:05:00 entra, 14:05:01 no). La regla es la misma para hoy y para la semana pasada. Una Sale registrada en un día distinto de su fecha no entra en ninguna ventana de So far, aunque sí cuenta en `sales`, en `sales_count`, en las series por hora y en `last_7_days`.
- **Cambio en porcentaje**: entero, redondeado con mitad hacia arriba con el helper de redondeo que ya existe, y con signo. Es nulo cuando `last_week_so_far` es 0 (también cuando las dos son 0), nunca 0% ni "infinito"; es −100 cuando hoy no hay nada y la semana pasada sí; no tiene tope.
- **Series por hora**: acumuladas, envío incluido, nunca bajan. `hourly_today` va de la hora 00 hasta la hora local actual; `hourly_last_week` cubre las 24 horas, así que su último punto coincide con las ventas de ese día en Sales. Su punto en la hora actual suma todo hasta el final de esa hora, así que es igual o mayor que `last_week_so_far`, nunca menor.
- **Los últimos 7 días** (`last_7_days`, parte 2 de GH-497 y parte 10 de GH-320):
  - Lo calcula el dominio, `today_series.last_7_days(buckets, today, first_record)`, a partir de los mismos buckets que dan `sales` y "You sold today". `first_record` es el First record del Business (su Sale, Stock entry, Stock withdrawal, Payment o Expense más antiguos, CONTEXT.md), el mismo que ya devuelve el cálculo por período (`scan`), sin ninguna lectura más.
  - **Sin historia antes de hoy**: cuando el Business no tiene First record, o cuando su First record es hoy o posterior a hoy, el campo entero es nulo (`null`), nunca una lista con un punto solo ni una lista de nulos.
  - **Si no**: exactamente 7 elementos, uno por día calendario en el día del Business (el mismo corte de día que ya usa el Panel): del más antiguo al más reciente, con hoy último. El orden lo da el servidor.
  - Cada `sales` es nulo en un día anterior al First record: ese día el Business todavía no llevaba nada en la app, y nunca se muestra como $0. Desde el First record en adelante, es la suma de las Sales con esa fecha (`sale.day`), envío incluido, pagadas o no, como cuentan las ventas en todo el Panel; un día sin ventas tiene `sales: 0` y nunca se deja afuera. El First record puede no ser una Sale, así que un día desde él sin ventas es $0 aunque la primera Sale haya llegado después.
  - La regla de "registrada en su propia fecha" es solo de So far y no se aplica acá.
  - Cuando el campo está, el último elemento es igual a `sales` y a "You sold today".
  - Los 7 días pueden cruzar una semana, un mes o un año; no siguen los períodos Week ni Month.
  - Hacer nulos el campo y cada `sales` es un cambio de la respuesta del Panel que se declara en el PR con una línea `Breaking-API:` (ADR-0066).
- **Money in** (`money_in`, parte 2):
  - Siempre está. Cuenta los Payments con fecha de hoy, cada uno en su propia fecha, sean On-the-spot payments o posteriores: exactamente los que entran en los Payments recibidos del Cash de hoy, así que su `total` es igual a esa cifra, al peso.
  - `methods` lista solo los Payment methods con Payments hoy, archivados incluidos, cada uno con su nombre actual resuelto por id (ADR-20261111-payment-methods-by-id): un medio renombrado se lee con el nombre nuevo. Un medio sin Payments hoy no aparece.
  - El orden es por la posición del medio en la lista del Business y, en un empate, por `payment_method_id`, así que siempre es el mismo.
  - `total` es la suma de los `amount` de `methods`. Sin Payments hoy, es `{total: 0, methods: []}`.
  - No lleva marca de archivado. No hay caso de medio desconocido: un medio con Payments solo se archiva, nunca se elimina.
  - Los montos viajan como el resto del dinero del Panel (ADR-0058).
- **Lo que se termina** (`low_stock`, parte 4):
  - Entra cada Product sin archivar cuyo Stock status es agotado (Stock en cero o menos, con movimientos) o bajo (mayor que cero y por debajo de su propio Low-stock threshold), Hidden products incluidos.
  - Quedan afuera todo Archived product y todo Product cuyo Stock status es sin movimientos (ninguna Stock entry, ninguna Sale ni Gift, ningún Stock withdrawal). Un Product con Sales pero sin Stock entries, que quedó en negativo, sí tiene movimientos: es agotado y entra.
  - Un Product sin Low-stock threshold con Stock mayor que cero está ok y no entra. No hay umbral por defecto: "bajo" lo decide cada Business por Product (Assume nothing).
  - `quantity` es el Stock tal como está guardado, negativos incluidos, la misma cifra que muestra Products; `status` usa los mismos valores de agotado y bajo que Products.
  - Orden: primero los agotados y después los bajos; dentro de cada grupo, menos Days left primero, después los que no tienen Days left y después por nombre. Un agotado nunca tiene Days left, así que ese grupo queda en la práctica por nombre.
  - Sin tope: el servidor trae todas las filas; cuántas muestra el teléfono lo decide la parte de pantalla. `count` es la cantidad de filas y sale de la misma función que ellas.
  - Sin ningún Product agotado ni bajo, es `{count: 0, rows: []}`.
- **Best sellers** (`best_sellers`, parte 4):
  - Solo de la semana: cuenta las Sales con fecha desde el lunes de la semana en curso hasta hoy inclusive, en el día del Business. Una Sale con fecha posterior a hoy dentro de la semana no entra, aunque sí cuenta en Week. No hay lista del mes.
  - `sales` es la plata por Product: la suma de los totales guardados de sus Sale lines tal como se cobraron (List price, Bulk price, Customer-type price o Special price), sin volver a calcular nada. El envío queda afuera y un Gift cuenta $0.
  - Se dejan afuera los Products en $0, los empates se ordenan por nombre y se conservan los 4 primeros.
  - Entran los Archived products y los Hidden products, por nombre y sin ningún campo extra: una venta de esta semana es una venta real.
  - Sin relleno: tiene de 0 a 4 filas y es `[]` cuando no se vendió nada desde el lunes; nunca se completa con la semana pasada.
  - Los montos viajan como el resto del dinero del Panel (ADR-0058).
- **Profit del mes** (`month_profit`, parte 4):
  - Es la misma cifra que la fila Month de Analysis, del mismo `totals_between` sobre el mismo mes calendario entero (ADR-0020), sin regla propia de "hasta hoy": sigue lo que Analysis haga con un registro de fecha futura dentro del mes.
  - `amount` es el Profit; `pending_quantity_by_unit` es lo que va en "and N g without cost" de esa fila, una entrada por Unit: lo pendiente vendido, regalado, sacado por Adjustments negativos y retirado en el mes. Nunca suma dos Units.
  - Siempre está: sin nada registrado, es `{amount: 0, pending_quantity_by_unit: []}`.
  - Un `amount` negativo queda negativo. Una lista que no está vacía es lo que la parte de pantalla usa para la marca "and N g without cost".
  - Los montos viajan como el resto del dinero del Panel (ADR-0058).
- **Base**: las ventas tal como están, pagadas o no, para todo el bloque salvo Money in, que son los Payments de hoy, `low_stock`, que es el Stock, y `month_profit`, que es el Profit del mes. El Cash, los Payments posteriores a hoy y un Profit de hoy o de la semana no están en este bloque.
- **Una Sale editada** conserva su `recorded_at` original: editarla nunca la mueve de hora ni la lleva a "ahora".
- El dominio (`app/results/domain/today_series.py` y `app/results/domain/today_ordering.py`) recibe `now` y la zona como argumentos (`tzinfo`) y no importa `app.clock` ni `zoneinfo`; ningún adaptador pasa un `recorded_at` a hora local. La zona es la de Argentina hasta la parte de zona horaria de GH-318.

### Qué muestra cada pestaña

- **Today** muestra lo que se puede resolver hoy, de arriba abajo: lo vendido hoy (ventas, cantidad de ventas, Average sale y gramos vendidos), después el bloque "Owed to you", después What you have left. La comparación de So far, los últimos 7 días, Money in, `low_stock`, `best_sellers` y `month_profit` todavía no se muestran. La lectura del Panel sigue trayendo `quantity_gifted` en `periods.today`, y Today no lo muestra.
- **Week y Month** muestran ventas, cantidad de ventas, Average sale, gramos vendidos, You gave away (en plata), Cost of goods sold, Stock shortfall (cuando el período lo tiene), una línea por cada Withdrawal reason con Stock withdrawals en el período, Expenses, la cifra de Purchases del período (Week y Month de Home y Analysis; su texto en `web/src/copy/common.ts`), Profit y Cash, y después el bloque "Owed to you" y What you have left. Las líneas de los Withdrawal reasons van justo después de Stock shortfall y antes de Expenses, en el orden de la lista del Business.
- El Profit, el Cash, el Cost of goods sold, el Stock shortfall, las líneas de los Withdrawal reasons, las Expenses, You gave away y las Purchases nunca se muestran en Today.

### Pending cost

- Una nota fija, "includes pending cost", sin gramos ni montos:
  - debajo de You gave away, en Week y Month, cuando `gift_cost.any_pending` es verdadero: alguno de los Gifts del período tiene gramos pendientes tal como están hoy los Lots;
  - debajo de Cost of goods sold, cuando alguna de las Sale lines del período tiene gramos pendientes tal como están hoy los Lots;
  - debajo de Stock shortfall, cuando alguno de los Adjustments negativos del período tiene gramos pendientes;
  - debajo de la línea de cada Withdrawal reason, cuando alguno de los Stock withdrawals del período con ese Withdrawal reason tiene gramos pendientes;
  - debajo de Profit, cuando corresponde cualquiera de las anteriores.
- **You gave away todo pendiente**: cuando todos los gramos regalados del período están pendientes (`gift_cost.amount` nulo), la cifra dice "without cost" en lugar de un monto, nunca "$ 0", y lleva la nota. No muestra gramos, para no sumar cantidades de Units distintas. Con una parte pendiente, muestra el monto con costo (que puede ser $ 0 si esa parte salió de un Lot de costo $0) y la nota.
- **Una línea de Withdrawal reason con parte pendiente** muestra su cifra con costo y la nota fija, sin cantidades.
- **Una línea de Withdrawal reason toda pendiente**: cuando todo lo que hay detrás de la línea de un Withdrawal reason está pendiente, la línea muestra sus cantidades sin costo en lugar de una cifra, cada Unit con su propia abreviatura y sin sumar nunca Units distintas (por ejemplo "1,5 kg · 3 u without cost"; en un Business en gramos, "1 g without cost", igual que antes), nunca "$ 0", y lleva la nota. La línea nunca se oculta porque su costo esté pendiente. Desde la parte 2 de GH-1487 esa marca la arma solo `reasonCostParts` a partir de la vista por Unit (`ReasonCostView.pending_by_unit`), y el texto "without cost" sale solo de `web/src/screens/analisis/pendingSuffix.ts`, el mismo que usa Analysis.
- El Cash nunca la lleva: el Pending cost no es plata que se movió.
- Sin nada pendiente, ninguna cifra muestra la nota.
- **Una cantidad pendiente ilegible** (parte 2 de GH-1487): la lectura del Panel en el cliente (`getPanel`, mediante `toPanelView`) lee la `pending_quantity_by_unit` de cada línea de Withdrawal reason (una lista `[{unit, quantity}]`, una entrada por Unit en el orden del enum, `[]` sin nada pendiente) solo con `readPendingList`, y rechaza toda la lectura cuando una cantidad no se puede leer o es menor que 0, o cuando un `unit` no es una de las siete Units, igual que la lectura de Analysis; no ordena la lista. Lo mismo pasa con una línea toda pendiente (monto nulo) cuya lista pendiente está vacía, y con un valor malo que esté solo en Today: falla la lectura entera. El rechazo es un `Error` común que nombra la regla y no lleva datos, nunca un `NetworkError` ni un `ApiError`. Nunca se muestra una cifra a medias: Home muestra su error genérico existente (`common:genericError`, role alert), sin reintento ni texto nuevos, nunca el Offline notice, porque la causa son datos rotos y no la red; ni "$ 0" ni una marca "without cost". InicioFondo no dibuja nada. La próxima lectura buena vuelve a mostrar las marcas. La forma del servidor no cambia.

### Cifras negativas

- El Profit y el Cash pueden quedar por debajo de cero.
- Una cifra negativa se lee con un signo menos antes del formato de dinero de la app: "−$ 4.500".
- Se muestra con el tratamiento neutro, nunca en rojo ni ámbar, y nunca se oculta ni se lleva a cero. El signo dice el estado.
- "Credit" queda reservado para el Credit de un Customer.

### Bloque Owed to you

- **Cifras**: el Total owed, la cantidad de Sales still owing ("1 sale owing" o "N sales owing") y la fecha de Owing since más antigua, como las define payments.md.
- **Avance**: hasta 3 Customers con el Balance más alto por encima de $0. Los empates se ordenan por Owing since (el más antiguo primero) y después por nombre. El diseño puede ajustar el número.
  - Cada fila muestra el Balance en ámbar y "since dd/mm", y lleva "Collect" (nombre accesible "Collect from <name>"), que abre Record payment con ese Customer ya elegido (payments.md), como un paso más en el historial de la app.
  - Tocar el resto de la fila abre la ficha de ese Customer.
- Tocar el título del bloque abre Customers, en su sección Owed to you.
- Los Customers con Credit nunca aparecen y no cuentan en ninguna cifra.
- **Nadie debe**: el bloque se queda y dice un fijo "Nobody owes you", sin nada para tocar.
- **Después de "Collect"**: Record payment sigue payments.md sin cambios (se permite un Payment parcial, un Payment mayor que el Balance se rechaza en línea conservando todo lo tipeado, "All" completa el Balance entero). Guardar o "Close" vuelve a Home en un solo movimiento. El toast es el de payments.md, "Payment saved · still owing $ X", o "Payment saved" cuando no queda nada adeudado; nunca nombra al Customer. El bloque se actualiza desde la API:
  - el total, la cantidad y la fecha más antigua se actualizan;
  - un deudor que todavía debe se queda, con el Balance nuevo;
  - un deudor que pagó todo sale, y el avance se vuelve a completar hasta 3 según su propio orden;
  - si ya no debe nadie, dice "Nobody owes you".
  Home no agrega ninguna animación ni regla propia.

### What you have left

- Cada Product sin archivar, ordenado por nombre, incluidos los Products sin movimientos. Los Archived products se dejan afuera (varieties.md).
- Cada uno muestra lo mismo que Products:
  - gramos;
  - su marca de estado, dicha por forma y palabra;
  - Days left;
  - su línea de detalle: "No grams since 30/09", "You are warned below 20 g" o "Add its first entry".
- Un Product bajo lleva a su página (varieties.md).
- Un Product sin umbral no muestra línea de aviso.
- Los Products bajos no se ponen primero; el orden es por nombre. El orden de reposición es solo el de `low_stock` del bloque `today`.
- No hay gramos totales.

### En pantalla (Home; `InicioOscuro`, Home en el tema oscuro; `InicioCompu`, Home en la disposición de computadora)

![Home, pestaña Today, en el teléfono](../assets/screens/InicioHoy.webp)

- Home es el Panel y una Tab root (navigation.md), y sigue siendo la pantalla de llegada después del login y después de aceptar una Invitation para sumarse. Aceptar una Invitation de Business nuevo lleva, en cambio, al Onboarding (onboarding.md).
- **Encabezado del teléfono** (GH-651; compartido con Analysis desde la parte 2 de GH-723, navigation.md): lo dibuja el layout de ruta `HomeLayout`, arriba del Panel y fuera de su área de contenido. Es un `div`, no es fijo y se va con el scroll. En este orden:
  1. Una fila con la línea de fecha, un lugar vacío y el avatar "Settings".
     - La línea de fecha es el hoy del Business como dd/mm (por ejemplo `03/10`), tomado del `me.today` de la Session. Es una cifra, no palabras, y no lleva Tabular figures. Nunca se parte en dos líneas: se corta con puntos suspensivos antes de que el avatar se achique, y nada se desplaza de costado a 320 px.
     - El lugar vacío ocupa el lugar que el dibujo le da a "Editar". No tiene link, botón, rol, texto ni elemento enfocable.
     - El avatar "Settings" es un link con las iniciales del Business (calculadas solo por `initialsOf`), con nombre accesible "Settings" (nunca el nombre del Business), que se alcanza con el teclado y abre Settings en 1 toque. Su caja táctil es de 44×44 con márgenes negativos, y el círculo verde dibujado de 36 px, con el color de los tokens, es un hijo dentro de ella (parte 3 de GH-495). Mientras el nombre del Business todavía no se conoce, sigue visible y tocable y el círculo no muestra letras. Reemplaza al avatar del Business que tenía Home, así que la pantalla tiene una sola entrada a Settings.
  2. El segmento Home | Analysis.
  3. El único h1 de la pantalla, "Home", oculto a la vista: solo lo leen los lectores de pantalla.

  El teléfono no muestra el nombre del Business, la Yerba mark ni un título visible (decisión del dueño). Fuera de las dos opciones del segmento y el avatar, nada del encabezado se toca. No espera las cifras: está en todos los estados de Home (cargando, vacío, error, con datos), y el `aria-busy` sigue en el área de contenido.
- **El segmento Home | Analysis** (solo en el teléfono, GH-651; nombre de la opción desde #733): dentro del encabezado, debajo de la fila de la fecha y encima del Panel, un control de navegación, un grupo con nombre accesible "Home view" de dos links de al menos 44 px, "Home" y "Analysis", con "Home" elegido (`aria-current="page"` y peso, nunca solo color). "Analysis" abre `/analysis` (analysis.md), que muestra el mismo encabezado con "Analysis" elegido. Está en todos los estados de Home (cargando, vacío, error, con datos) y nunca se desactiva. Home siempre abre en su vista Home y no recuerda nada. Es otro nivel que las pestañas Today · Week · Month del Panel, que no cambian: ninguna opción del segmento dice "Today".
- **En una computadora** no hay línea de fecha, avatar ni segmento: arriba van el nombre del Business y, debajo, el h1 visible "Home", como antes. Settings se abre desde la fila del Business de la barra lateral, y Analysis desde la barra lateral (navigation.md).
- **El Today del teléfono detrás de `NEW_TODAY_PHONE`** (parte 3 de GH-880; es el árbol detrás de la bandera y todavía nadie lo ve): lo que sigue describe el árbol nuevo, no lo que muestra la app hoy. Hasta que la parte 10 de GH-497 dé vuelta la bandera, el encabezado de arriba (con `formatTodayLong` y la fecha dd/mm) y el Panel siguen siendo lo que ve quien vende.
  - **La bandera**: `web/src/screens/inicio/HomeLayout.tsx` declara `export const NEW_TODAY_PHONE = false`, y es el único lugar que la lee. Con `true`, en un ancho menor que 900 px y en la vista Home (`/`), `HomeLayout` pasa la bandera a `HomeLayoutView`, que monta el árbol nuevo (`TodayDateRow` en el encabezado y `TodayGrid` de cuerpo, en `web/src/screens/inicio/today/`) en lugar del encabezado y el cuerpo actuales del teléfono. Analysis (`/analysis`), la computadora y todo caso con `false` conservan el encabezado y el cuerpo actuales. Ningún módulo de `today/` ni `HomeLayoutView` lee la bandera: la reciben como prop. En esta parte, desde el árbol nuevo no se llega a Week ni a Month: cómo se llega lo deciden partes posteriores de GH-497.
  - **Encabezado**, en este orden:
    1. La línea de fecha: `formatDateLine(me.today)`, "{weekday} {day} {month}" en inglés, por ejemplo "Thursday 29 October" o "Thursday 1 October": el día sin cero adelante, sin coma y sin año. Toma solo la fecha ISO de `me.today` (el día del Business que da el servidor) y nunca el reloj ni la zona horaria del teléfono: el día de la semana sale de la fecha de calendario misma, así que un teléfono en otra zona horaria muestra el mismo día. No recibe idioma, y las palabras de los días y los meses salen solo de `web/src/copy/inicio.ts`, así que un idioma nuevo es un cambio solo de textos. Es texto, no un encabezado.
    2. El lugar vacío de "Editar", como hoy: sin texto, sin nombre accesible, sin rol, no enfocable y sin nada al tocarlo, hasta #327.
    3. El avatar "Settings" y el segmento Home | Analysis, los mismos `SettingsAvatar` y `HomeViewSwitch` de hoy y con su mismo comportamiento: las dos opciones del segmento reemplazan la entrada del historial en lugar de sumar una.
    4. El único h1 de la pantalla, "Home", oculto a la vista.
  - **Grilla**: debajo del encabezado, una grilla de 2 columnas con un modificador que deja que una tarjeta ancha ocupe las dos. En esta parte está vacía, sin marcador ni texto de vacío. Las tarjetas no llevan código de disposición, así que el motor de widgets (#327) las puede reemplazar.
  - Su CSS usa solo tokens. Los módulos nuevos están en `web/scripts/docs/front-exclude.json` hasta que la parte que los conecte a una pantalla los saque (D-62e6dc23).
  - **Diferencias con el dibujo, pendientes para la parte 10 de GH-497**: la línea de fecha repite el estilo de la línea de fecha actual (`--tamano-fila`, el peso `--fecha-peso` 600, el tracking `--fecha-tracking` −0,02em y el color de la tinta), no el del dibujo (unos 13 px, color apagado, peso 400); y los espacios del encabezado y de la grilla salen de los tokens de espaciado que ya existen (`--espacio-lg`, `--margen-pantalla`, `--espacio-xl` y `--espacio-md`), no de los 10 y 16 px del dibujo. El dueño decide antes de que se dé vuelta la bandera; mientras sale en `false`, nadie lo ve.
  - **Todavía no está en el árbol nuevo** (lo traen partes posteriores de GH-497): el aviso del Pinned catalog desactualizado; los avisos de sin conexión y de error genérico; la forma de carga y el regreso de un pago guardado; las pestañas Today · Week · Month con `PeriodPanel`; el bloque "Owed to you" con Collect; y "What you have left" con sus filas de Stock. El Onboarding no pone nada en Home.
- **De arriba abajo, encima de las cifras**:
  1. "Your Telegram catalog is out of date", mientras el Pinned catalog está Out of date (pinned-catalog.md). Abre la pantalla del Catalog (catalog.md);
  2. las cifras de la pestaña, como se listan arriba.
- **You gave away en Week y Month** (parte 2 de GH-1472): la fila de resultado existente, la primera de la lista de cifras, con la etiqueta "You gave away" a la izquierda y la cifra a la derecha, con las mismas clases y Tabular figures que sus vecinas de plata. La cifra es el monto en el formato de plata del Business, o "without cost" cuando el monto es nulo, y la nota "includes pending cost" va debajo, dentro del grupo de la fila, cuando corresponde (Pending cost). No agrega componente, color, ícono ni botón. Ningún dibujo aprobado muestra Week ni Month, y el estado "without cost" todavía espera que el dueño lo vea construido (regla del 2026-12-03). El registro de pantallas no captura Week ni Month, así que ninguna imagen de pantalla cambia.
- **Ningún elemento de primer uso**: ni "Go on to the setup", ni la lista de pasos de primer uso, ni "Start with your products", ni "Connect the bot so the pinned catalog updates by itself". Nada los reemplaza: ningún aviso, insignia ni recordatorio de configuración, en Home ni en otro lado. Un Business en configuración (a mitad del Onboarding, anterior al Onboarding sin sus dos pasos, importado o sin precio hoy) ve el Panel con sus estados vacíos de siempre ("Nobody owes you", ceros reales, "Add its first entry"), sin texto de configuración. Desde la parte 3 de GH-495 tampoco queda código de ellos en Home: ni la checklist, ni el aviso posterior a la Spreadsheet import, ni "Go on to the setup", ni la lectura de primer uso propia de Home, ni sus ramas en `inicioNotices.ts`.
- **Cargando**: Home espera solo la lectura del estado del Pinned catalog junto con sus cifras, así que un aviso que llega tarde nunca empuja las cifras hacia abajo, y no se reserva lugar para ningún otro aviso.
- Week y Month conservan el mismo aviso encima de sus propias cifras.
- En una computadora usa la disposición de dos columnas de `InicioCompu` (Home, disposición de computadora), con el mismo aviso arriba.
- Sigue los temas claro y oscuro, y coincide con `docs/product/design-system/pantallas/` en los dos. Las líneas de los Withdrawal reasons usan la fila de resultado existente (la etiqueta a la izquierda y la cifra a la derecha); no tienen dibujo propio. Una marca con varias Units ocupa una segunda línea dentro de la fila y nunca se corta (elección del dueño en GH-1345). Nadie revisó todavía si un dibujo aprobado mantiene en una sola línea la marca de una línea toda pendiente; lo decide el dueño (parte 2 de GH-1487), y esta definición no cambia su disposición.
- No es un menú de acciones:
  - no registra nada por sí mismo y no tiene toasts propios;
  - su única acción principal es abrir una New sale desde el marco: en el teléfono, el + de la barra (navigation.md, "La barra del celular y su +"; desde la parte 3 de GH-727 ya no hay "+ New sale" flotante ni su línea de qué falta), y en una computadora, el "+ New sale" de la barra lateral. "Collect" en las filas de deudor es la única otra acción directa, además del aviso, que solo abre donde está su arreglo. El avatar "Settings" y el segmento solo llevan a otras pantallas.
- Las cifras se leen al abrir el Panel, sin actualizaciones en vivo.
- **Fallas**: una red caída (un `NetworkError`) muestra el Offline notice ("You're offline", offline-notice.md); cualquier otra falla de la lectura muestra el error genérico existente (`ErrorGenerico`, `common:genericError`, role alert) en lugar del Panel. Ese error no tiene control de reintento: se sale de Home y se vuelve, y la lectura del Panel se repite al volver a montarse. Una cantidad pendiente ilegible o menor que 0 cae en ese mismo error genérico, nunca en el Offline notice (ver Pending cost). Mientras el dato malo siga, todo el Panel, deudas y Stock incluidos, queda detrás del error, por la regla de que falla la lectura entera; el error genérico y el InicioFondo vacío no tienen dibujo aprobado.

### Restricciones

- El Business sale de la Session.
- La ruta del Panel entra en el barrido de aislamiento y en la prueba de rutas protegidas.
- Cada cifra se calcula en el servidor, y también si se muestra el aviso de desactualizado, qué líneas de Withdrawal reason se muestran y en qué orden, y si una línea de Withdrawal reason está toda pendiente. El navegador nunca ordena ni suma nada. Lo mismo vale para So far, su cambio en porcentaje, las series por hora, `last_7_days` (su orden, qué días son nulos y si el campo entero es nulo incluidos), Money in (su total, qué medios aparecen y su orden), `low_stock` (qué Products entran, su orden y su `count`), `best_sellers` (sus montos, cuáles entran y su orden), `month_profit` y `gift_cost` (su monto y si está en parte o todo pendiente).
- La cifra de You gave away de Week y Month la arma solo `giftCostValue(gift, money)`: `money.money(amount)`, o `INICIO_TEXT.giftsWithoutCost` ("without cost") cuando el monto es nulo; la nota sale de `any_pending`. El front no calcula nada. `PeriodPanel` recibe una unión discriminada de las props de Today y de un período cerrado, que `InicioPanel` arma con un `switch` exhaustivo sobre la pestaña, sin casts. En `web/src/api/panel.ts`, `PanelTodayPeriod` lleva `quantity_gifted` y `PanelClosedPeriod` lleva un `gift_cost` obligatorio, los dos sobre `PanelPeriodBase`.
- `/panel` no lee ninguna Unit de Product y su cantidad de sentencias no cambia; `gifted_by_unit` lo llama solo Analysis.
- El cliente solo da forma a la respuesta del Panel: `toPanelView` pasa cada `withdrawals` de cada período por `toReasonCostView` y deja igual las deudas y el stock. Ningún módulo de pantalla que no sea de prueba importa `ReasonCost`, `PanelPeriod`, `PanelPeriods`, `PanelAnswer` ni `Analysis` (`PanelTab` sí); las pantallas usan `PanelTodayPeriodView`, `PanelClosedPeriodView`, `PanelPeriodBaseView` y `PanelAnswerView`.
- **Un solo armador de la marca** (parte 2 de GH-1487): `web/src/architecture/pendingMarkBuilder.test.ts` lee con el parser de TypeScript cada `.ts`/`.tsx` que no es de prueba bajo `src/screens/`, sin lista de excepciones, y falla ante `pending_quantity` o `pending_quantity_by_unit` en cualquier lado (la lista `pending_by_unit` que `readPendingList` entrega a las pantallas es nombre de la vista, no lectura de la API); fuera de `src/screens/analisis/pendingSuffix.ts`, ante `ANALYSIS_TEXT.pendingSuffix`, `ANALYSIS_TEXT.noCostAlone` o los identificadores `pendingSuffix` / `noCostAlone` fuera de una ruta de import; y ante un import desde `api/` de `ReasonCost`, `PanelPeriod`, `PanelPeriods`, `PanelAnswer` o `Analysis`. Los comentarios no cuentan, y un `//` dentro de un texto o una URL no esconde nada. Otro caso de la misma prueba falla si algún módulo bajo `src/` declara o nombra el puente retirado `legacyPendingByUnit`.
- Home no lee `/first-run` ni `/onboarding-progress`. Esas rutas siguen en el backend: `/onboarding-progress` lo lee el Onboarding, y `/first-run` la línea de precio faltante del "+ New sale" de la barra lateral de la computadora y Products solo cuando se toca Publish catalog (y solo importa `nothing_qualifies`), para las reglas laterales de navigation.md. Ningún código del marco del celular lee `/first-run`.
- Ninguna cifra ni nombre va a los logs, la consola ni el almacenamiento del navegador; tampoco los nombres ni los montos de Payment methods de Money in, ni los nombres, cantidades ni montos de los Products de `low_stock` y `best_sellers`. El Phone number de un deudor sale del servidor solo en el bloque de deudores de Today.
- Las palabras del avatar y del segmento ("Settings", "Home", "Analysis", "Home view") salen del Copy module; la opción "Home" es `common:homeSegmentHome`. La línea de fecha del encabezado actual usa el formateador de fechas que ya existe y no suma nada al Copy module. Las iniciales del avatar salen solo de `initialsOf`, y el avatar no agrega ninguna ruta de API.
- La línea de fecha del árbol detrás de `NEW_TODAY_PHONE` (parte 3 de GH-880) es la excepción: `formatDateLine` toma los nombres de los días de la semana y de los meses solo de `web/src/copy/inicio.ts`, y el día solo de `me.today`. La bandera se lee solo en `HomeLayout.tsx`, y ninguna otra pantalla ni ningún otro módulo la importa.

## Métricas

- **Velocidad (criterio 1)**: el Panel, y cada cambio de período, responden en menos de 300 ms con unos cientos de ventas y unas decenas de Products y Customers. Se cuida con el plan de consulta y la cantidad de sentencias, nunca con el tiempo transcurrido (ADR-0038): la misma cantidad de sentencias en un Business sembrado chico que en un año sembrado, sin importar cuántos Withdrawal reasons, Payment methods ni Products tenga. El bloque `today` agrega solo sentencias fijas: la lectura de los Payment methods de la parte 2 de GH-497 y las que agregue la parte 4 para `low_stock`, `best_sellers` y `month_profit`, ninguna que crezca con la historia; la prueba de cantidad de sentencias fija la nueva constante. La regla del First record de la parte 10 de GH-320 no agrega ninguna sentencia: la constante no cambia. El costo de lo regalado de la parte 2 de GH-1472 tampoco: `PANEL_STATEMENTS` sigue en 21.
- **Acuerdo (criterio 2)**: 0 diferencias, por período:
  - el total y la cantidad de ventas contra Sales;
  - las cifras de Owed to you contra la sección "Owed to you" de Customers;
  - los gramos, el estado, los Days left y el detalle de cada Product contra Products;
  - el Profit, el Cost of goods sold, el Stock shortfall, el costo de cada Withdrawal reason, las Expenses y el Cash de Week y Month contra la fila de `GET /analysis` para la misma semana y el mismo mes, sobre una historia sembrada que incluye un Adjustment negativo con gramos con costo, uno con gramos pendientes, una Sale line con gramos pendientes, tres o más Withdrawal reasons (uno renombrado y uno reordenado), un Stock withdrawal con costo de cada Withdrawal reason y un Stock withdrawal con gramos pendientes.
- **Lo regalado, en plata (criterio 25 y job de la parte 2 de GH-1472)**: 100% de aprobación.
  - Pruebas de comportamiento por TestClient, entregadas: los conjuntos exactos de claves por período (`periods.today` con `quantity_gifted` y sin `gift_cost`; Week y Month con `gift_cost` y sin `quantity_gifted`); sin Gifts, exactamente `{amount: 0, any_pending: false, all_pending: false}`; en parte pendiente y todo pendiente, cada uno comparado con su dict literal entero; un Gift costeado de un solo Lot que da su `gift_cost` literal en Week y Month junto a la fila de Analysis. El barrido de aislamiento, `test_sample_app` y las lecturas de Week y Month de las pruebas de retiros se actualizaron.
  - Pruebas de comportamiento por TestClient del Lot order, entregadas en #1510 (ver la métrica del criterio 26): el Caso A, en el que eliminar la Sale de un Gift baja `cost_of_goods` exactamente en su costo, y el Caso B, en el que el costo del Gift sigue a una Stock entry agregada antes en el Lot order.
  - Pruebas de Testing Library con fetch simulado: costo conocido; en parte pendiente, con la nota; todo pendiente, "without cost" y la nota, nunca "$ 0"; sin Gifts, el cero de plata; un Gift costeado desde una Harvest, el cero de plata sin nota; un Money format con 2 decimales; Today sin cambios.
  - vitest (`panelShape.test.ts`): en el fixture del Panel y en cada variante del armador tipado de períodos cerrados, el `gift_cost` de Week y Month tiene exactamente una de las tres combinaciones de marcas, con el monto que esa combinación admite: `amount` nulo exactamente cuando `all_pending`, `all_pending` solo con `any_pending`, y si no, un número de 0 o más. Nunca se exige un monto literal.
  - e2e (D-69509906): `web/e2e/panel.spec.ts` separa su tipo de período, "You gave away" espera el cero de plata o el monto formateado (o "without cost" y nunca "$ 0"), y la nota de Pending cost se comprueba dentro del grupo de cada cifra; Today y los gramos vendidos conservan "0 g".
  - Las imágenes de pantalla no cambian, porque el registro no captura Week ni Month. Las dos filas "Regalaste" de `docs/product/design-system/muestra.md` las vuelve a escribir `scripts/design/capture_muestra.py`, nunca a mano: el script escribe el monto en plata, o "without cost" cuando el monto es nulo; en el negocio de muestra el Gift sale de una Harvest y las dos filas se leen "$ 0" sin nota. #1510 lo confirmó sin cambiar los datos de la muestra. El PR de la parte 2 de GH-1472 lleva su línea `Breaking-API:` y el chequeo de cambios de API de `docs` pasa en verde; `contract.json` no cambia.
- **Lo regalado sigue al Lot order (criterio 26 y job de #1510)**: 100% de aprobación; el Gate es el job de CI `ci-ok`.
  - Caso A, por TestClient: dos Lots de costos distintos y el Gift como último Draw de su Product en el Lot order; `gift_cost` de Week y Month es igual a un dict literal (un monto mayor que 0, sin marcas), y entre dos lecturas del Panel del mismo período, antes y después de eliminar la Sale del Gift, `cost_of_goods` baja exactamente en ese monto literal.
  - Caso B, por TestClient: el Gift con fecha anterior a una línea vendida; `gift_cost.amount` es igual al costo literal del propio Gift, nunca al de la línea vendida, y después de agregar una Stock entry que cae antes en el Lot order es igual a un segundo literal, distinto del primero.
  - Los dos casos están costeados por completo; lo pendiente en parte y todo pendiente siguen cubiertos por las pruebas de la parte 2 de GH-1472.
  - `scripts/design/capture_muestra.py` sigue escribiendo las dos filas "Regalaste" como "$ 0" sin nota, y la prueba que lo corre sigue en verde.
  - Una búsqueda en `docs/product/` no encuentra ninguna línea que le deje trabajo pendiente a #1510, y ningún pasaje de Home describe You gave away como una cantidad. Nada se commitea bajo `docs/api`, `docs/architecture/generated` ni `decisiones.md`, y la respuesta del Panel no cambia.
- **So far (criterio 19 y job de la parte 1 de GH-497)**: pruebas de dominio con 100% de aprobación que cubren la medianoche; una Sale registrada tarde y una registrada antes de su fecha, fuera de toda ventana de So far y en la hora 23 de su serie; ahora 14:05 contra una Sale de la semana pasada a las 14:55 (afuera de So far, adentro del punto de la hora 14); una Sale a las 14:05:00 exactas (adentro); base 0 (sin porcentaje), hoy 0 contra base mayor que 0 (−100) y el redondeo con mitad hacia arriba. Pruebas de comportamiento por TestClient con el reloj móvil: `sales` y `sales_count` del bloque `today` tienen 0 diferencias con Sales para hoy. Un chequeo de arquitectura falla si un adaptador que arma un `SaleRecord` llama a `astimezone` o si `app/results/domain/` importa `app.clock` o `zoneinfo`.
- **Los últimos 7 días y Money in (criterio 20 y job de la parte 2 de GH-497)**: 100% de aprobación.
  - Pruebas de dominio: los medios ordenados por posición y, en un empate, por id; un medio archivado con Payments hoy que se conserva; sin Payments hoy, `{total: 0, methods: []}`; un Payment con fecha de otro día que queda afuera; un medio sin Payments hoy que no aparece; `last_7_days`, con un First record anterior a la ventana, con 7 elementos, del más antiguo a hoy, con 0 en un día sin ventas y cruzando un cambio de mes.
  - Pruebas de comportamiento por TestClient: `money_in.total` tiene 0 diferencias con los Payments recibidos del cálculo del Cash de hoy, con un On-the-spot payment y un Payment posterior; el último elemento de `last_7_days` tiene 0 diferencias con `sales`; un medio renombrado se lee con su nombre nuevo.
  - Aislamiento: el sembrador de aislamiento suma un Payment con medio, y desde otro Business la ruta del Panel no muestra ningún nombre ni monto de Payment method del primero.
- **Los últimos 7 días saben dónde empieza la historia (criterio 22 y job de la parte 10 de GH-320)**: 100% de aprobación.
  - Pruebas de dominio de `today_series.last_7_days`: sin First record, nulo; First record hoy, nulo; First record posterior a hoy, nulo; First record dentro de la ventana, con nulo en cada día anterior y un número en cada día desde él, un día sin ventas en $0 incluido; First record anterior a la ventana, los 7 días con número.
  - Pruebas de comportamiento por TestClient: el elemento de hoy tiene 0 diferencias con `today.sales` ("Sold today") de la misma respuesta; los días anteriores al First record tienen `sales` nulo; con historia solo de hoy, `last_7_days` es nulo; un First record que no es una Sale (por ejemplo una Stock entry) deja en $0 los días desde él sin ventas.
  - Aislamiento: las aserciones de forma de `/panel` en `tests/test_business_isolation.py` aceptan el campo nulo sin perder ninguna comprobación, y la historia de otro Business nunca cambia el First record ni ningún día de la serie del primero.
  - El PR lleva su línea `Breaking-API:` y el chequeo de cambios de API de `docs` pasa en verde; `docs/api/**` no se edita a mano.
- **Qué se termina, Best sellers y Profit del mes (criterio 21 y job de la parte 4 de GH-497)**: 100% de aprobación.
  - Pruebas de dominio de `low_stock`, una por regla: agotado antes que bajo; Days left de menor a mayor; sin Days left al final de su grupo; el nombre como desempate; un Product sin movimientos afuera; un Product con Sales y sin Stock entries, en negativo, adentro como agotado; un Archived product afuera; un Hidden product adentro; el Stock negativo conservado tal cual; un Product sin umbral con Stock mayor que 0 afuera; `count` igual a la cantidad de filas.
  - Pruebas de dominio de `best_sellers`: un Gift en $0; el envío afuera; un Special price contado como se cobró; un Product en $0 afuera; empates por nombre; solo los 4 primeros; un Archived product y un Hidden product adentro; el lunes adentro; una Sale con fecha posterior a hoy dentro de la semana afuera; lista vacía sin ventas desde el lunes.
  - Pruebas de comportamiento por TestClient: cada fila de `low_stock` tiene 0 diferencias de Stock y estado con Products; `month_profit` tiene 0 diferencias con el Profit y el pendiente por Unit de la fila Month de `GET /analysis`, con un Profit negativo, con pendiente y con un mes sin nada registrado (`{amount: 0, pending_quantity_by_unit: []}`).
  - Aislamiento: el sembrador de aislamiento suma un Product bajo en el otro Business, y desde el primero la ruta del Panel no lo muestra ni en `low_stock` ni en `best_sellers`, ni deja ver ninguna cifra suya.
- **El Today del teléfono detrás de su bandera (criterio 23 y job de la parte 3 de GH-880)**: 100% de aprobación; el Gate es el job de CI `ci-ok`.
  - Prueba unitaria de `formatDateLine`: los siete días de la semana, los doce meses y días de un dígito sin cero adelante ("Thursday 1 October"), sin coma ni año; corrida en una zona horaria distinta de UTC, el resultado no cambia.
  - Prueba de `HomeLayout` (`HomeLayout.test.tsx`): con la constante en `false`, en teléfono y en computadora se monta el Home actual, con la línea de fecha dd/mm, y el árbol nuevo no está.
  - Prueba de Testing Library del encabezado del árbol nuevo (`TodayDateRow`): con `me.today` 2026-10-29 dice "Thursday 29 October" aunque el reloj del teléfono marque otro día; hay exactamente un h1, oculto a la vista; la línea de fecha no es un encabezado; el lugar vacío no tiene texto, nombre accesible ni elemento enfocable; los únicos elementos interactivos son el avatar "Settings" y las dos opciones del segmento.
  - El proyecto e2e `mobile` sigue pasando sin cambios en `InicioHoy` e `InicioOscuro`, porque nada de lo que se ve cambia. Que el árbol nuevo no se desplace de costado a 320, 360 y 390 px se mide en la parte que da vuelta la bandera.
  - El diff toca `web/src/copy/inicio.ts` y este archivo, y los módulos nuevos figuran en `web/scripts/docs/front-exclude.json`.
- **Lo pendiente en su propia Unit (criterio 24 y job de la parte 2 de GH-1487)**: 100% de aprobación; el Gate es el job de CI `ci-ok`, con las shards e2e corridas.
  - Un Business en gramos: 0 diferencias de texto y cifras en Home en Today, Week y Month contra antes del cambio; el proyecto e2e `mobile` pasa sin ningún infractor nuevo y el PR adjunta su resultado y los conteos de infractores.
  - Prueba de `PeriodFigures` con objetos de vista que llevan `pending_by_unit`: una línea toda pendiente muestra sus cantidades sin costo por Unit ("1,5 kg · 3 u without cost"; "2 g without cost" en gramos), nunca "$ 0"; una con parte pendiente muestra su cifra y la nota fija; una sin nada pendiente no muestra "without cost".
  - Prueba de Home (`Inicio.test.tsx`) con una copia en memoria de `panel.json` con la `pending_quantity_by_unit` de un retiro en `[{unit: 'gram', quantity: -1}]`: role alert con `common:genericError`, y en toda la pantalla ningún "You're offline", ningún "$ 0" y ningún "without cost"; desmontar, servir el `panel.json` bueno y volver a montar muestra las marcas de hoy. Lo mismo da el error genérico, sin "You're offline", con el -1 solo en Today y con un retiro de monto nulo y `pending_quantity_by_unit` `[]`. `InicioFondo.test.tsx`: con la misma copia, el contenedor queda vacío. Ninguna prueba edita `web/src/api/fixtures/*.json` ni `web/e2e/analysis.spec.ts`.
  - La prueba de bloqueo `pendingMarkBuilder.test.ts` pasa sobre el código y su autoprueba cubre: `pending_quantity` desestructurado (falla), `pending_quantity_by_unit` desestructurado (falla), un módulo que nombra el puente retirado (falla), `pending_quantity` después de una URL con `//` (falla), `const { pendingSuffix } = ANALYSIS_TEXT` (falla), un import con alias (falla), un import de un tipo de la API como `PanelPeriod` (falla), un `pending_quantity` comentado (pasa), la lista de vista `pending_by_unit` (pasa), `PanelTab` (pasa) y la ruta de import `'../analisis/pendingSuffix'` (pasa). 0 excepciones.
  - `legacyReasonCostParts` y el viejo `pendingSuffix(grams)` no existen, y `copyImports.json` no tiene la entrada de `src/screens/analisisCost.ts`.
- **Fórmulas (criterio 3)**: una matriz, 100% de aprobación, que cubre:
  - el Profit y el Cash;
  - los Payments contados en su propia fecha, no en la de la venta;
  - una Purchase con fecha atrasada o una Stock entry editada que mueven el Cost of goods sold y el Profit;
  - un Adjustment negativo que baja el Profit en su costo con costo en su propia fecha, muestra "Stock shortfall $ X" y deja sin cambios el Cost of goods sold y el Cash;
  - un Stock withdrawal de cada Withdrawal reason que baja el Profit en su propia fecha, muestra su propia línea con el nombre del Withdrawal reason y deja sin cambios el Cost of goods sold, el Stock shortfall y el Cash;
  - un período sin Adjustment negativo que no muestra línea de Stock shortfall, y uno sin Stock withdrawal de un Withdrawal reason que no muestra línea para ese Withdrawal reason;
  - las líneas de los Withdrawal reasons en el orden de la lista del Business, también después de reordenarla, y con el nombre actual después de renombrar uno;
  - gramos pendientes en una Sale line que dejan sus ventas afuera del Profit mientras "You sold today" conserva la venta completa;
  - el Pending cost que muestra la nota debajo de You gave away, de Cost of goods sold, de Stock shortfall, de la línea de cada Withdrawal reason y del Profit como está definido, y nunca debajo del Cash;
  - una línea de Withdrawal reason toda pendiente que muestra sus cantidades sin costo, cada Unit en su propia abreviatura, nunca "$ 0", y un You gave away todo pendiente que muestra "without cost", nunca "$ 0";
  - Profit y Cash negativos que se muestran como "−$ X".
- **Nada cambia para un Business existente (criterio 13)**: sobre una historia sembrada, antes y después de la migración de los Withdrawal reasons, cada cifra de Week y Month es idéntica, y la única etiqueta que difiere es "Promotion" → "Marketing".
- **Archivar no mueve nada (criterio 3)**: cada cifra del período es idéntica antes de archivar un Product con historial, después de archivarlo y después de restaurarlo; el Archived product no aparece en What you have left.
- **No es una venta (criterio 7)**: después de registrar un Stock withdrawal, 0 diferencias en ventas, cantidad de ventas, Average sale, gramos vendidos, You gave away, Cost of goods sold, Stock shortfall y Cash.
- **Pestañas (criterio 9)**: las pruebas del front, en teléfono y computadora, muestran Today solo con lo vendido hoy, Owed to you y What you have left, en ese orden, y el Profit, el Cash, el Cost of goods sold, el Stock shortfall, las líneas de los Withdrawal reasons, las Expenses, You gave away y las Purchases solo en Week y Month, con las líneas de los Withdrawal reasons justo después de Stock shortfall.
- **Cobrar en un toque (criterio 8)**: la corrida de punta a punta del front, en ventanas de teléfono y de computadora, toca "Collect from <name>" en Today, Record payment abre con ese Customer elegido, se guarda un Payment y un solo movimiento de vuelta regresa a Home.
- **Actualización después de Collect**: las pruebas del front muestran un Payment parcial que deja al deudor con el Balance nuevo, un Payment total que saca la fila y el avance que se completa hasta 3 según su orden, "Nobody owes you" cuando no queda nadie que deba, y los dos toasts como están especificados, sin nombre de Customer.
- **Sin primer uso en Home (criterio 10 y job de Home)**: las pruebas del front, en teléfono y computadora y en los dos temas, muestran Home sin "Go on to the setup", sin checklist, sin "Start with your products" y sin "Connect the bot…" para un Business a mitad del Onboarding, uno anterior al Onboarding sin sus dos pasos, uno importado y uno sin precio hoy, cubriendo las clases de cuenta `pre_onboarding`, `imported` y `onboarding`; Home no pide `/first-run` ni `/onboarding-progress`, y un test de arquitectura (`homeFirstRun`) falla si Home o sus archivos importan `api/firstRun` o `api/onboarding`. Nada bajo `web/src`, `web/e2e` ni `tests` nombra `OnboardingNotice`, `FirstRunChecklist` ni `ImportNotice`, y `inicioNotices` no tiene ninguna rama de primer uso: si el archivo sigue, solo le queda la del aviso de Out of date. 0 excepciones.
- **El aviso de Home (criterio 11)**: las pruebas del front, en teléfono y computadora, muestran el aviso de desactualizado arriba de las cifras mientras rige, que abre la pantalla del Catalog. En ancho de teléfono hay exactamente un link llamado "Settings", el avatar, que muestra las iniciales que da `initialsOf` para el nombre del Business de la Session, y tocarlo lleva a `/settings`; con la Session todavía sin nombre del Business, el link sigue ahí, sin letras. En ancho de computadora el avatar no está y Settings se abre desde la fila del Business de la barra lateral.
- **Analysis a un toque (criterio 14)**: pruebas de Testing Library a través del router real, en ancho de teléfono: tocar "Analysis" en el segmento de Home lleva a `/analysis`, "Home" lleva elegido `aria-current="page"` en Home, y en ancho de computadora el segmento no está. 100% de aprobación.
- **El segmento nombra sus vistas (criterio 15, #733)**: en ancho de teléfono, el grupo "Home view" de Home tiene exactamente dos links, de nombre accesible "Home" y "Analysis", y ninguno "Today"; las pestañas del Panel siguen siendo exactamente Today · Week · Month. El proyecto e2e `mobile` pasa en `InicioHoy` e `InicioOscuro` sin ningún infractor agregado. 100% de aprobación.
- **El encabezado del día (criterio 16, parte 2 de GH-723)**: pruebas de Testing Library a través del router real (`HomeLayout.test.tsx`):
  - en `/` hay exactamente un h1, con `visualmente-oculto` en el teléfono y visible en la computadora, también cargando y con error;
  - con hoy 2026-10-03, la línea de fecha dice `03/10`;
  - la fila del encabezado no tiene otro elemento interactivo que las dos opciones del segmento y el avatar;
  - con la API retenida, el encabezado, el segmento y el avatar están y funcionan, y el `aria-busy` está en el área de contenido;
  - en el teléfono no hay nombre del Business ni imagen "apostrophe"; en la computadora el nombre va arriba del h1.

  El proyecto e2e `mobile` pasa en `InicioHoy` e `InicioOscuro` a 320, 360 y 390 px y al 130 %, con la línea de fecha en una sola línea y sin ningún infractor agregado, y la captura de `InicioHoyCompu` no cambia. 100% de aprobación.
- **Settings a un toque, como el dibujo (criterio 17, parte 3 de GH-495)**: las métricas de los criterios 38–41 de navigation.md: el link "Settings" con sus iniciales y su estado sin letras, 0 infractores `touch-target` en `InicioHoy` e `InicioOscuro` a 320, 360 y 390 px y al 130 %, y el avatar juzgado a ojo, lado a lado, contra `Inicio`, `InicioOscuro`, `Analisis` y `AnalisisOscuro` (decisión 1 del humano), con las capturas de antes y después que prueban que nada fuera del avatar cambia; ninguna tolerancia agrandada ni infractor listado. La métrica de primer uso se mide por rama: ni `pre_onboarding`, `imported` ni `onboarding` muestran un aviso de primer uso en Home, y Home no pide `/first-run` ni `/onboarding-progress`.
- **Ningún botón flotante descrito como actual (criterio 18, parte 4 de GH-727)**: una búsqueda en este archivo y en el resto de `docs/product/` no encuentra ningún "+ New sale" flotante del celular, ni su línea de qué falta, descrito como actual; cada "+ New sale" que queda nombra la barra lateral de la computadora, y la acción del teléfono remite al + de la barra en navigation.md. 0 excepciones; `checks` y `docs` en verde.
- **Bordes de período**: una semana que cruza un mes y un año, el lunes como primer día y un cambio de día en hora argentina. 100% de aprobación.
- **Avance de deudores (criterio 4)**: ordenado por Balance, después por Owing since y después por nombre; los Credits excluidos; "Nobody owes you" cuando nadie debe; "Collect" con su nombre accesible en cada fila. Ningún estado se dice solo por color, en los dos temas.
- **Aislamiento (criterio 5)**: desde otro Business, la ruta del Panel no muestra ninguna cifra ni nombre de Withdrawal reason, de Payment method ni de Product del primer Business. Después de una corrida completa del front, la consola y el almacenamiento del navegador no tienen cifras ni nombres.
- **Nada inventado (criterio 6)**:
  - un Business vacío muestra $ 0 y 0 g, sin Average sale y sin ninguna línea de Stock shortfall ni de Withdrawal reason, su You gave away de Week y Month en el cero de plata sin nota, y su `last_7_days` es nulo;
  - cada cifra en pantalla es igual a la respuesta de la API.
- **Como en el diseño (criterio 12)**: `scripts/design/compare.sh` corre antes y después para Home, `InicioOscuro` e `InicioCompu`, en teléfono y computadora, con las capturas adjuntas al PR y cada diferencia con el diseño listada. El registro de pantallas no captura Week ni Month: las líneas de los Withdrawal reasons, You gave away y su nota se cubren con las pruebas del front y la corrida de teléfono. Las filas `InicioPrimeraVez*`, `InicioOnboardingEnCurso*` e `InicioOnboardingCompleto*` ya no existen, así que el aviso de desactualizado y el Panel vacío de un Business en configuración no tienen captura y se juzgan contra el texto y la regla de icon-and-text-rule.md. La etiqueta "Home" del segmento contra "Hoy" en el dibujo no es una diferencia que listar: es una decisión del dueño (#733). Tampoco lo son la línea de fecha dd/mm contra el día de la semana del dibujo ni el lugar vacío donde el dibujo tiene "Editar" (parte 2 de GH-723).
- **Sin curl**: la corrida de punta a punta del front abre Home, pasa por los tres períodos, lee las líneas de los Withdrawal reasons después de registrar un Stock withdrawal de cada uno (un Withdrawal reason agregado por el dueño incluido), abre Customers desde el título del bloque, un Customer desde el avance y Record payment desde el "Collect" de una fila del avance.

## Fuera de alcance

- Dates o cualquier rango a medida; gráficos (el gráfico de los últimos 7 días es una parte posterior de GH-320); cualquier comparación con períodos anteriores fuera de So far y de `last_7_days` del bloque `today`.
- Mostrar en pantalla So far, su cambio en porcentaje, las series por hora, los últimos 7 días, Money in, `low_stock`, `best_sellers` o `month_profit`: lo hacen partes posteriores de GH-497 y de GH-320, y también el texto de "sin Payments hoy" y el de "nada vendido desde el lunes", que van en `web/src/copy/emptyStates.ts`, con su chequeo contra el dibujo (no hay dibujo aprobado del bloque de Best sellers). Cómo se presenta un porcentaje muy grande, y cuántas filas de `low_stock` muestra el teléfono, también quedan para esas partes.
- Cualquier otro campo de `/panel` que no sea `last_7_days` en la parte 10 de GH-320.
- En la parte 2 de GH-1472: Analysis sigue mostrando la cantidad regalada; `periods.today.quantity_gifted` sigue sumando entre Units; `quantity_sold`, `WithdrawalOut.total_quantity` (#1376), el total de `GET /stock` y `app/search` no cambian; `contract.json` no cambia porque es la tabla de códigos de rechazo; mostrar los gramos de un You gave away pendiente; nombrar en la nota qué Product está pendiente o hacerla tocable.
- Las capturas de Week y Month de Home: ningún issue las tiene todavía. #1510 entregó los Casos A y B del Lot order y confirmó la línea "Regalaste" de `scripts/design/capture_muestra.py`, y no agrega capturas ni cambia el registro de pantallas ni las filas del Mobile check.
- En #1510: Gifts costeados o pendientes en el negocio de muestra (sus datos no cambian, así que no se mueve ninguna cifra de la muestra ni ninguna imagen de pantalla), casos en parte pendientes en los Casos A y B, y cualquier cambio de comportamiento, pantalla, API o texto de la app.
- Cash en el bloque `today`, un Profit de hoy o de la semana ahí, y cualquier Payment que no sea de hoy; una marca de archivado en los medios de Money in o en las filas de `best_sellers`; cambios en Week y Month por GH-497.
- Best sellers del mes, un relleno de `best_sellers` con otra semana cuando se vendieron menos de 4 Products, un Low-stock threshold por defecto y un tope de filas de `low_stock` en el servidor.
- Registrar cualquier cosa desde el Panel salvo abriendo una New sale desde el marco (el + de la barra del celular o el "+ New sale" de la barra lateral de la computadora) y con "Collect".
- Actualizaciones en vivo entre socios.
- Margin por Product (#8), Stock shortfall por Product, y el costo de cada Withdrawal reason por Product.
- Gramos pendientes contados en las cifras de Week y Month del Panel ("and N g without cost") para una cifra con parte pendiente: la nota del Panel es fija y no lleva gramos; Analysis muestra las cuentas. Las excepciones son la línea toda pendiente de un Withdrawal reason, que muestra sus cantidades sin costo en lugar de una cifra, y `pending_quantity_by_unit` de `month_profit`, que el servidor ya entrega para que una parte posterior de GH-497 lo muestre en Today.
- En la parte 2 de GH-1487: elegir una Unit en pantalla, cambiar la redacción de Analysis, cambiar la disposición de la marca, un reintento o un texto nuevo para el error genérico, y editar `web/src/api/fixtures/*.json` o `web/e2e/analysis.spec.ts`.
- Los gramos totales del stock en el Panel.
- Cualquier aviso, insignia, recordatorio o elemento de primer uso en Home, o un reemplazo de los avisos sacados en otra pantalla; un mensaje a los Users existentes de que se fueron.
- Un link al Onboarding desde Home.
- Quitar `/first-run` o `/onboarding-progress` del backend, o cambiar la regla lateral del "+ New sale" de la barra lateral de la computadora o la lectura al tocar de Publish catalog (navigation.md).
- Una línea de precio faltante o cualquier otro aviso de qué falta en el marco del celular; ese motivo lo da New sale en su campo de producto (sales.md).
- Archived products en What you have left y en `low_stock`; solo aparecen en `best_sellers`, por nombre, y en las cifras del período.
- Poner primero los Products bajos en What you have left.
- Rediseñar Record payment según `Cobro.dc.html`: es trabajo propio de la pantalla de payments.
- Mostrar una línea en $0 para un Withdrawal reason sin Stock withdrawals en el período.
- Recordar la última vista de Home (Home o Analysis), cambiar las pestañas Today · Week · Month del Panel, y el segundo link dibujado a Analysis ("Ver análisis del mes →"); el Home rediseñado completo lo construye su propio issue de rediseño.
- Un avatar en el encabezado o el segmento Home | Analysis en una computadora.
- Una nota de versión o un anuncio del cambio de nombre de la opción "Today" a "Home" (#733).
- Una función detrás del lugar vacío del encabezado ("Editar" en el dibujo), el día de la semana en la línea de fecha del encabezado actual (el árbol detrás de `NEW_TODAY_PHONE` ya lo tiene, parte 3 de GH-880), y un temporizador o una regla nueva para la medianoche (parte 2 de GH-723).
- Letras, un marcador o "?" en el avatar mientras carga el nombre del Business; una ruta de API nueva para las iniciales (parte 3 de GH-495).
- En la parte 3 de GH-880: las tarjetas del Today nuevo; un marcador o texto de vacío en la grilla; cómo se llega a Week y Month desde el árbol nuevo; cómo se ve Analysis bajo él; una función para "Editar" (#327); conectar los módulos nuevos a una pantalla, dar vuelta la bandera y borrar `formatTodayLong` (parte 10 de GH-497); la corrida e2e `mobile` del árbol nuevo; y decidir el estilo de la línea de fecha y los espacios del árbol nuevo contra el dibujo.

## Planificado en GH-318

Todavía no está construido. Hasta que salga la parte indicada, las secciones de arriba son lo que hace la app.

Cada pasaje nombra el ADR que lo decide, la parte que lo va a entregar y la oración actual que va a reemplazar. La parte que entrega un pasaje lo saca de acá y edita Comportamiento y Fuera de alcance en el mismo diff.

### Unidades: cantidades por unidad

Decidido en docs/adr/0056-a-stored-quantity-is-a-whole-number-of-hundredths-whatever-the-unit-and-decimals-only-validate-and-display.md; lo entrega la parte de unidades.

- Una cifra que suma cantidades de varios Products va a mostrar un monto por unidad, cada uno con su etiqueta (un `QuantityByUnit`, que crea la parte de unidades), porque nunca se van a sumar cantidades de unidades distintas. Esto abarca la cantidad vendida y los totales de Stock withdrawals. You gave away de Week y Month ya no es una cantidad sino plata, desde la parte 2 de GH-1472 (decisión del dueño del 2026-12-13, posterior al ADR); la adenda del 2026-12-13 del ADR-0056 deja sin efecto su ejemplo de "the quantity gifted on Home". La línea toda pendiente de un Withdrawal reason ya lo hace desde la parte 2 de GH-1487 (ver Pending cost).
- Va a reemplazar: "**Gramos vendidos**: los gramos de las líneas del período que no son Gifts."
- La etiqueta de la cifra de Purchases del período (Week y Month de Home y Analysis), en `web/src/copy/common.ts`, las cantidades de "What you have left" y la `quantity` de cada fila de `low_stock` van a seguir la unidad de cada Product. El `pending_quantity_by_unit` de `month_profit` ya trae una entrada por Unit; cómo se escribe en "and N g without cost" lo decide la parte de unidades en Analysis.

### Plata

Decidido en docs/adr/0058-money-crosses-the-wire-in-currency-units-as-decimal-and-is-stored-per-business-at-scale-0-or-2-behind-one-adapter-helper.md; lo entrega la parte de plata.

- Las ventas, los costos, el Profit y el Cash van a conservar sus definiciones y se van a calcular a partir de montos guardados en la escala del Business; el redondeo con mitad hacia arriba va a pasar por `round_half_up`, que la parte de plata crea en `app/shared/money.py`. Subir los decimales de plata de un Business va a dejar cada cifra con el mismo valor.
- Va a reemplazar: "**Average sale**: ventas ÷ cantidad de ventas, redondeado al peso entero con mitad hacia arriba. No se muestra nada cuando no hay ventas."

### El día del negocio

Decidido en docs/adr/0057-the-business-time-zone-replaces-argentina-days-today-is-worked-out-per-business-and-upkeep-is-due-when-its-last-check-was-not-on-the-business-s-own-today.md; lo entrega la parte de zona horaria.

- Today, Week y Month van a seguir la zona horaria propia del Business, y también la hora local con la que el bloque `today` ubica cada Sale y corta So far, los días de `last_7_days` (y si el First record cae hoy o antes), el hoy de Money in, el lunes desde el que cuenta `best_sellers` y el mes de `month_profit` (hoy la zona que se pasa al dominio es la de Argentina).
- Va a reemplazar: "Today, Week y Month, en hora argentina, con las mismas definiciones que Sales. No hay Dates."
