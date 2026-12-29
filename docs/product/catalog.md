## Jobs

**Cuando** cambia un precio, se agota un producto o empiezo a ofrecer uno, **quiero** abrir el texto del Catalog que la app ya armó a partir de los Current prices y el stock de hoy, revisarlo, y compartirlo o copiarlo con un toque, **para** mandárselo yo mismo a mis clientes (por WhatsApp, Telegram o Instagram) sin volver a tipear un precio ni el nombre de un producto, y que mis clientes nunca vean un precio desactualizado ni un producto que no puedo vender.

Configurar los Catalog attributes y el Catalog header and footer es el paso de configuración de este mismo job. Mantener el Pinned catalog al día por sí solo (Test send, Publish, fijarlo) es el job de Telegram de BRIEF.md, que sirve pinned-catalog.md, que reutiliza este texto tal cual.

**Cuando** quiero mandarle el Catalog de hoy a mano a un cliente o a un chat, **quiero** copiarlo con un toque y pegarlo en cualquier lado para que se lea como en pantalla, **para** mandarlo enseguida sin volver a tipear ni corregir nada. (Lo sirven las versiones plana y enriquecida de Copy y Share, que envía la versión plana de Copy.)

**Cuando** configuro cómo cobra mi negocio, registro el precio de un producto o entrego un pedido, **quiero** que la app use solo las Pricing rules que tiene mi negocio, **para** cobrarle a cada cliente exactamente lo que quiero cobrar sin ver campos que no me corresponden. (Se define en pricing-settings.md: acá lo sirven la línea de Bulk price, que sigue a Bulk price, y que el VIP price nunca llega a los clientes.)

**Cuando** llevo mi negocio desde el teléfono entre pedidos o en medio de un chat con un cliente, varias veces por día, **quiero** que la app esté ordenada según lo que hago de verdad y con qué frecuencia, **para** volver al cliente en vez de buscar entre menús. (Es el job de navegación, navigation.md: acá lo sirve publicar el Catalog con "Publish catalog" de Products, a 2 toques como máximo desde cualquier Tab root (navigation.md, criterio 1; pinned-catalog.md). La pantalla del Catalog ya no tiene un presupuesto propio de 2 toques: se abre desde Settings → Integrations, desde el aviso de Out of date de Home y por su dirección.)

**Cuando** un cliente me pregunta qué tengo o cuánto sale algo, o entra Stock, se termina o cambia de precio, **quiero** abrir un producto y encontrar todo sobre él en su propia página, que la lista me diga de un vistazo qué tengo, qué se está por terminar y qué no puedo vender, y tener el Catalog de hoy a un toque de esa lista, listo para compartir desde el teléfono, **para** contestarle al cliente, registrar lo que entró y mandar un Catalog al día sin moverme entre pantallas, y que mis clientes nunca reciban un precio desactualizado ni un producto que no puedo vender. (El job de navegación aplicado a los Products, el stock y el Catalog, varieties.md: acá lo sirven la pantalla del Catalog y Share; desde Products, el Catalog de hoy se publica con "Publish catalog", pinned-catalog.md.)

**Cuando** un producto que cargué por error, o uno con el que ya no trabajo, sigue apareciendo en mis listas y selectores, **quiero** sacarlo desde el teléfono en pocos toques, eliminándolo si nunca se movió y archivándolo si tiene historial, **para que** mis listas muestren solo lo que todavía vendo, ninguna cifra pasada de ventas, stock, costo o Profit cambie, y pueda volver a tenerlo exactamente como estaba si empiezo a venderlo de nuevo. (Acá lo sirve dejar los Archived products fuera del texto y de lo que no sale; se define en varieties.md.)

**Cuando** mi negocio trabaja en un idioma que no es el inglés, **quiero** que el Catalog de mis clientes hable ese idioma de punta a punta, incluidas las líneas fijas y no solo el header y el footer que tipeé, y que un negocio abierto en ese idioma arranque con su header, su footer y sus Expense categories ya en él, **para que** lo que leen los clientes sea coherente y yo no tenga nada que traducir ni volver a tipear. Mientras mi negocio está en inglés, no cambia absolutamente nada de lo que vemos yo o mis clientes. (Compartido con stored-language.md: acá lo sirven las líneas fijas, cuyo idioma se define en catalog-language.md, y los valores por defecto del header y el footer, que siguen al Stored language al abrirse.)

**Cuando** mis clientes leen español y les mando el Catalog del día, **quiero** que salga ya escrito y ordenado en español como lo escribiría yo, **para** mandarlo sin reescribir nada y que encuentren lo que buscan, y su precio, de un vistazo. (GH-2301. Lo dispara el idioma que leen los clientes, no el de la app. Lo sirve "La disposición en español", que recibe un Business con Catalog language `spanish`, también en su Pinned catalog. El job se completa cuando una parte posterior muestre la elección en una pantalla; hasta entonces se guarda solo por la API, catalog-language.md.)

**Cuando** mi negocio cuenta la plata en otra moneda o con centavos, **quiero** elegir yo mismo, desde Settings, el símbolo de la moneda y la cantidad de decimales, **para que** cada pantalla muestre y acepte la plata como la contamos mis clientes y yo, sin que ningún monto que ya registré cambie de valor. (Se define en money.md: acá lo sirve que los precios del Catalog y del Pinned catalog lleven el símbolo y los decimales del Business.)

**Cuando** una parte posterior, quien revisa o el dueño abre los docs del producto para ver cómo funciona publicar el Catalog, **quiero** que cada doc describa el botón Publish catalog, la lectura al tocar y la compuerta de lectura como se comporta el código integrado, **para** construir y revisar contra los docs sin encontrarme con el link retirado ni con su regla de desactivado. (GH-1285, parte 3 del plan: se define en pinned-catalog.md; acá lo sirve que la pantalla del Catalog ya no diga que se abre desde Products ni tenga una regla de link desactivado.)

**Cuando** estoy en Products y el Pinned catalog de mi chat de Telegram todavía no está bien (lo publico por primera vez, dice Out of date, o acabo de poner un bot o un canal nuevos), **quiero** publicarlo desde ahí mismo, **para que** los clientes vean los precios y el Stock de hoy sin que yo busque otra pantalla. (Parte 7 de GH-499: solo docs; se define en pinned-catalog.md. Acá lo sirve que este archivo cuente los dos caminos a Publish igual que pinned-catalog.md y navigation.md, y que la pantalla del Catalog ya no reclame el presupuesto de 2 toques, que es de "Publish catalog" de Products.)

**Cuando** un cliente lee mi Catalog fijado en Telegram, **quiero** que cada precio y la línea de Bulk price digan la Unit en que se vende ese Product, **para que** cualquier Business ofrezca lo que vende en sus propias Units y ningún cliente lea mal un precio. (GH-390, parte 8: el job del Catalog de BRIEF.md visto con el criterio 4, Assume nothing. Acá lo sirven la abreviatura de la Unit en cada precio, el List price y el Bulk price, y, desde #1363, el Bulk minimum en la Unit del Product.)

**Cuando** mi Catalog se publica o se actualiza solo y un Product tiene Bulk price, **quiero** que la línea de Bulk price dé el mínimo en la propia Unit de ese Product, escrito igual que sus precios, **para que** mis clientes lean el umbral real sin preguntarme. (#1363, continuación de la parte 8 de GH-390: deja el Catalog bien antes de que alguna pantalla deje elegir una Unit que no sea gram. Acá lo sirven la línea de Bulk price y `_quantity`.)

# Catalog

El texto que les ofrece a los Customers de un negocio los Products que se pueden vender hoy. Lo ve solo su **Business** (ADR-0004). Se arma a partir de:
- los **Catalog attributes** de cada **Product**;
- su **Current price** hoy (varieties.md);
- su **Unit**, para la abreviatura de sus precios y de su Bulk minimum (quantity.md);
- su **Stock status** en este momento (stock.md);
- las **Pricing settings** del Business (pricing-settings.md), para la línea de Bulk price;
- el **Catalog language** del Business, que decide la disposición y el idioma de las líneas fijas (catalog-language.md);
- el **Money format** del Business, para el símbolo y los decimales de la plata (money.md);

entre el **Catalog header and footer** propios del Business. El **Pinned catalog** (pinned-catalog.md) envía exactamente este texto por el bot de Telegram propio del Business y lo mantiene al día. Share y Copy quedan para enviarlo a mano, en una forma que se pega en cualquier app de chat con sus saltos de línea (ver Copy y Share). Un **Archived product** (varieties.md) nunca forma parte de él.

El texto tiene dos disposiciones: la de siempre, que recibe un Business con Catalog language `english`, y una en español, que recibe uno con `spanish` (ver La disposición en español). Todo Business arranca con `english`, y ninguna pantalla ofrece todavía la elección (catalog-language.md). Salvo donde se nombra la disposición en español, todo este archivo habla de la de siempre.

Dónde viven sus partes (navigation.md):
- la pantalla del **Catalog** (`/varieties/catalog`) se abre desde Settings → Integrations y desde el aviso de Out of date de Home; Products ya no tiene un link a ella: su botón "Publish catalog" publica el Catalog en el lugar, a 2 toques como máximo desde cualquier Tab root (pinned-catalog.md; navigation.md, criterio 1);
- los atributos de un Product se editan en su página, en "In the catalog";
- el header y el footer se editan en Settings → Catalog message (o, hasta que exista ese grupo, en el lugar provisorio al que se llega desde la pantalla del Catalog; ver más abajo).

Criterios de éxito:

1. **Texto exacto**: el texto del Catalog sigue exactamente el formato de la planilla, con la Unit de cada Product en sus precios y en su Bulk minimum. (La disposición en español tiene su propio formato, criterio 13.)
   - El header, después un bloque por Product, después el footer.
   - Cada bloque tiene su emoji y su nombre en negrita, el Indica share, el Aroma, el List price con la abreviatura de su Unit y la línea de Bulk price y, al final, la Product description.
   - Los marcadores `**bold**` quedan en el texto (`catalog.text` y lo que envía el Pinned catalog; Copy y Share sacan la versión plana, ver más abajo).
   - La plata se escribe con el símbolo del Business pegado a la cifra y los decimales del Business: `$11.000` con los valores por defecto, `US$11.000,50` con "US$" y 2 decimales.
   - Una línea se deja afuera cuando le falta su dato (Indica share, Aroma, Bulk price, Product description), y la línea de Bulk price también mientras Bulk price está desactivado.
   - Se prueba contra un conjunto de referencia con 0 diferencias.
2. **Hoy, solo lo que se puede vender**: un Product aparece solo cuando no está archivado, se muestra, tiene un Current price en la fecha de hoy en Argentina y tiene Stock mayor que cero en este momento.
   - Los Products archivados, ocultos, sin precio, agotados y que nunca tuvieron Stock quedan afuera.
   - El Stock bajo sigue adentro.
3. **Rápido, desde el teléfono**: desde la pantalla del Catalog, el vendedor comparte o copia el texto de hoy en unos segundos sin tipear nada. Share le pasa a la hoja nativa de compartir exactamente la versión plana de Copy; sin hoja de compartir, queda Copy. Una hoja de compartir que nunca termina nunca deja la pantalla trabada: Share y Copy siguen usables. Esto incluye el teléfono en la red de la casa por http plano. No hay ninguna llamada a la API a mano. Con una edición del mensaje, envían exactamente la edición (edited-message.md).
4. **Sin adivinar por qué**: cada Product sin archivar que no sale da un motivo, el primero que corresponda: oculto, sin precio hoy, después agotado o sin movimientos. Se dice con palabra, nunca solo por color.
5. **Los Businesses nunca se mezclan** (ADR-0004): los atributos, el header, el footer, el Catalog language y el Money format pertenecen a un solo Business. El texto y la lista nunca incluyen datos de otro Business.
6. **Los clientes nunca ven el VIP price**: el texto nunca lo lleva, sean cuales sean los interruptores.
7. **Un solo idioma de punta a punta**: todas las líneas fijas del texto están en el idioma que le corresponde al Business según catalog-language.md, en la pantalla del Catalog, Test it, Publish y la Upkeep por igual, y también la línea vacía del Pinned catalog, salvo la de la disposición en español, que queda en inglés por decisión del dueño. Dos Businesses con idiomas distintos en la misma corrida reciben cada uno el suyo.
8. **El inglés sin cambios**: para un Business cuyo texto sale en inglés, con el Money format por defecto, el texto y el header y el footer de un Business nuevo son idénticos byte a byte a la línea de base congelada (`en.baseline.json`). La parte 8 de GH-390 actualizó esa línea de base una sola vez, solo en la línea de precio y la línea de Bulk price, y le agregó las siete abreviaturas de Unit (por la decisión del dueño del 2026-12-09); el resto de las líneas fijas y los valores por defecto del header y el footer no cambiaron. #1363 solo cambia, si la línea de base guarda plantillas, el nombre del lugar de la plantilla de Bulk price (`{grams}` → `{quantity}`); el texto que se arma para un Product en gram no cambia. Los formatos de cantidad son los mismos en todos los idiomas, y la plata sigue el Money format del Business, nunca el idioma.
9. **Se pega como se ve, en cualquier lado**: copiado con Copy y pegado en la caja de mensaje de Telegram en iPhone, el Catalog conserva cada salto de línea y cada línea en blanco que muestra la pantalla (una línea por viñeta, bloques separados como en pantalla) y no muestra ningún `**` literal. La misma copia se sigue leyendo bien en WhatsApp y en un destino de texto plano, sin regresión, y el vendedor envía lo pegado sin editarlo. Telegram, WhatsApp y el texto plano son todos destinos de primera; arreglar uno nunca justifica romper otro.
10. **La plata del negocio**: después de que el vendedor cambia el símbolo o los decimales, el Catalog de la pantalla y el Pinned catalog muestran la plata con el formato nuevo, sin que ningún precio cambie de valor.
11. **Cada precio dice su Unit** (GH-390, parte 8): cada precio del Catalog, el List price y el Bulk price, termina con la abreviatura de la Unit de su Product (`/u`, `/g`, `/kg`, `/l`, `/ml`, `/m`, `/cm`), también para los Products en gram, y el texto ya no dice "per gram" ni "each". Cada Unit tiene su abreviatura, que sale de las palabras del Catalog y nunca de un literal (la disposición en español tiene su propia forma de decir la Unit, con sus literales en un solo módulo). Después del cambio, la próxima Upkeep edita el Pinned catalog en el lugar con el texto nuevo, sin enviarlo ni fijarlo de nuevo; los precios, qué Products salen y su orden no cambian. El Bulk minimum se escribe en la Unit del Product desde #1363 (criterio 12).
12. **El Bulk minimum en su Unit** (#1363): la línea de Bulk price de cada Product da su Bulk minimum con la abreviatura de la Unit de ese Product (g, kg, u, l, ml, m, cm), con coma decimal, sin ceros finales, y un espacio antes de la abreviatura (`1,5 kg`, `10 u`, `2,25 g`). (En la disposición en español, el de un Product en unit va sin abreviatura: `desde 5`.)
    - Para un Product en gram, el texto del Catalog es idéntico al de antes, carácter por carácter, textos de referencia incluidos: un Business con solo Products en gram no ve nada cuando sale, y por esta parte ningún Pinned catalog se edita, ninguno queda Out of date y no hay ninguna edición de Upkeep. Esto gana sobre cualquier otra regla de escritura.
    - Nada más del texto cambia: los precios y su "/abbr", qué Products califican, el emoji, el Indica share, el Aroma, el header y el footer y la línea vacía.
    - La misma cantidad lleva en el Catalog las mismas cifras, la misma coma decimal y la misma abreviatura que en las pantallas de stock y de ventas de la app ("1,25 kg" en los dos lados). Los separadores no se igualan: el Catalog no lleva punto de miles y usa un espacio común ("1250 g"), mientras que las pantallas escriben "1.250 g" con un espacio duro. Esa diferencia queda como hallazgo aparte para su propia parte.
    - El Catalog nunca dice un umbral que el vendedor no guardó: los decimales de la Unit nunca cortan un dígito significativo.
13. **En español, listo para mandar** (GH-2301): el texto en español tiene 0 diferencias con un conjunto de referencia escrito a mano a partir de la disposición aprobada por el dueño, nunca generado por el código que se prueba. Un Business con Catalog language `spanish` recibe ese mismo texto en `GET /catalog`, la pantalla del Catalog, Copy, Share, Test it, Publish y el Pinned catalog.
14. **La misma oferta en las dos disposiciones** (GH-2301, parte 1): con los mismos datos, los dos textos ofrecen los mismos Products, con los mismos precios, Bulk prices y Bulk minimums y las mismas cifras. Solo pueden cambiar la redacción, el orden, los grupos, las mayúsculas de los nombres sin Indica share y los datos que se muestran (sin Aroma ni Product description). Cuando nada califica, ninguno de los dos ofrece un Product.
15. **Nadie más lo nota** (GH-2301): para un Business con Catalog language `english`, el texto tiene 0 diferencias de bytes con el de antes de que existiera la disposición en español.

## Comportamiento

### Catalog attributes, por Product

- **Emoji**: opcional, exactamente un emoji. Texto común o más de un emoji se rechaza. Sin ninguno, la línea del nombre no lleva un emoji de reemplazo.
- **Indica share**: número entero opcional de 0 a 100; el resto es sativa. En inglés se lee "• N% indica / (100−N)% sativa", incluidos los extremos 0 y 100. Sin ninguno, la línea se deja afuera.
- **Aroma/flavor**: opcional.
  - Se recorta, y cada tramo de espacios en blanco, saltos de línea incluidos, se colapsa en un solo espacio.
  - Admite hasta 200 caracteres.
  - Vacío significa que no hay, y la línea se deja afuera.
  - Se permite `*` (ver Marcadores de negrita).
- **Product description**: opcional, texto libre de varias líneas y de hasta 500 caracteres. Todavía ninguna ruta ni pantalla la acepta (`product-description.md`).
- **Se muestra**: sí o no.
  - Sí por defecto para un Product nuevo.
  - Sí para cada Product que existía cuando salió el Catalog.
- **Cuáles se pueden editar**: todo Product sin archivar, incluidos los que quedan afuera por falta de precio o de Stock. Los atributos de un Archived product son de solo lectura hasta que se restaura, y archivarlo o restaurarlo los conserva, incluida la marca de si se muestra (varieties.md).
- **Sin efectos colaterales**: los atributos nunca tocan precios, Stock ni Sales.
- **Dónde**: se editan solo en la página propia del Product, en su sección "In the catalog" (varieties.md), nunca en la pantalla del Catalog.

### Catalog header and footer, por negocio

- **Forma**: texto libre de varias líneas, de hasta 500 caracteres cada uno. Los saltos de línea internos se conservan; las líneas en blanco del principio y del final se recortan.
- **En blanco**: se permite. Un header o un footer en blanco se deja afuera del texto.
- **Valores por defecto**: un Business nuevo se abre con un header y un footer por defecto en su Stored language al abrirse (stored-language.md), guardados como datos propios.
  - En inglés son el header "🌿 **CATALOG** 🌿" y el footer "📩 Questions and orders by private message.", idénticos byte a byte a la línea de base.
  - Un Stored language nunca es el Test locale, así que los valores por defecto nunca se escriben en `en-XA`, ni siquiera mientras está activada la Forced language del Operator.
  - Un cambio de idioma posterior nunca los reescribe: desde la apertura son datos propios del vendedor, nunca traducidos.
  - Un Business que existía cuando salió el Catalog recibió los valores por defecto en inglés una sola vez, al actualizarse; cada Business que existía antes de este cambio conserva exactamente lo que guardó, sin completar nada hacia atrás.
  - No hay "restore default".
- **Dónde**: se editan solo en Settings → Catalog message (navigation.md).
  - **Excepción provisoria**: hasta que exista ese grupo, se editan, exactamente como antes, en el lugar provisorio al que se llega solo desde la pantalla del Catalog (ver En pantalla). Se quita cuando salga Settings.

### El texto del Catalog

- **Disposición**: el header, después un bloque por cada Product que califica, ordenados por nombre, después el footer. Hay una línea en blanco entre secciones, y un header o un footer en blanco no deja una línea en blanco de más.
- **Cuáles califican**: un Product sin archivar, que se muestra, que tiene un Current price hoy en hora argentina y que tiene Stock mayor que cero. El Stock bajo califica. Un Archived product nunca califica, sean cuales sean su marca, su precio o su Stock.
- **Un bloque de Product** (se muestra la redacción en inglés):
  - `<emoji> **<name>**`, o `**<name>**` sin emoji;
  - `• N% indica / M% sativa`, solo con Indica share;
  - `• Aroma/flavor: <aroma>`, solo con Aroma;
  - `• Price: <money>/<abbr>`, el List price con la abreviatura de la Unit del Product: `• Price: $14.000/g` para un Product en gram, `• Price: $2.000/u` para uno en unit. La etiqueta no nombra ninguna Unit;
  - `• From <quantity>: <money>/<abbr>`, el Bulk minimum en la Unit del Product y el Bulk price con la abreviatura de esa misma Unit: `• From 100 g: $12.000/g`, `• From 10 u: $1.800/u`, `• From 1,5 kg: $12.000/kg`. La Unit aparece dos veces, igual para toda Unit, gram incluida; la oración y su puntuación son las de siempre. Ya no lleva "each". Se muestra solo cuando el Current price tiene Bulk price y Bulk price está activado.
  - la Product description, solo cuando hay una: el último elemento del bloque, después de la línea de Bulk price, sin viñeta, etiqueta ni línea en blanco antes (`product-description.md`).
- **Abreviaturas de Unit**: una por Unit, como palabra del Catalog en el Copy module: unit → `u`, gram → `g`, kilogram → `kg`, liter → `l`, milliliter → `ml`, meter → `m`, centimeter → `cm`. En esta disposición nunca se escriben como literal en el código, y cada Unit tiene la suya; las de la disposición en español viven con el resto de sus textos.
- **Precio y cantidad**:
  - Un precio no lleva espacio antes de su abreviatura (`$14.000/g`): se lee como una sola pieza.
  - El Bulk minimum es el número, un espacio común y la abreviatura de la Unit de su Product (`100 g`, `2,5 g`, `1,5 kg`, `10 u`, `1250 g`): coma decimal, sin punto de miles, sin ceros finales y con a lo sumo los decimales de la Unit. Es un solo formato para toda Unit, sin ningún caso especial para gram. Lo arma solo `_quantity(quantity, unit, words)` del dominio del Catalog, y la abreviatura sale de las palabras del Catalog, nunca de un literal.
  - Los decimales de la Unit solo deciden cuántos ceros finales se quitan, y nunca cortan un dígito significativo. Si un Bulk minimum guardado tiene más decimales de los que admite su Unit, se muestran todos sus dígitos distintos de cero, así que el Catalog nunca dice un umbral que el vendedor no guardó. `Unit.check` impide este caso al ingresar, así que hoy no puede ocurrir.
  - Una cantidad lleva las mismas cifras, la misma coma decimal y la misma abreviatura que en las pantallas de stock y de ventas de la app (`formatQuantity`, quantity.md). Los separadores son propios del Catalog y no cambian: sin punto de miles y con espacio común, donde las pantallas escriben "1.250 g" con espacio duro. Igualarlos es un hallazgo aparte, porque editaría el Pinned catalog de cada Business en gram con un Bulk minimum de 1000 o más.
- **Líneas fijas e idioma** (las de esta disposición; las de la disposición en español no salen del Copy module):
  - Las líneas fijas son la línea del Indica share, la línea de Aroma/flavor, la línea de precio, la línea de Bulk price, las abreviaturas de Unit y la línea vacía del Pinned catalog "Nothing to offer for now." (pinned-catalog.md). Esa línea vacía va solo dentro del Pinned catalog; no es la línea de nada para ofrecer que muestra "Publish catalog" en Products ("Add a product with a price and its stock", pinned-catalog.md).
  - Salen del Copy module, en el idioma que define [Catalog language](catalog-language.md). El idioma se calcula al armar el texto, en cada apertura de la pantalla del Catalog y en cada corrida de Test it, Publish y la Upkeep.
  - Una abreviatura que le falta a un idioma toma la del inglés, clave por clave.
  - Cuándo se muestra una línea, y el dato que lleva, no dependen del idioma.
  - Los datos propios del vendedor nunca se traducen: los nombres, los emoji, el Aroma, el header y el footer quedan como se guardaron.
  - Los formatos de cantidad son los mismos en todos los idiomas, y la plata sigue el Money format del Business, nunca el idioma.
  - En inglés, cada línea fija es idéntica byte a byte a la línea de base `en.baseline.json`.
- **VIP price**: nunca está en el texto, sean cuales sean los interruptores (pricing-settings.md).
- **Plata**: el estilo propio del Catalog, con el símbolo y los decimales del Money format del Business (money.md). Lleva el símbolo pegado a la cifra, sin espacio, punto para los miles y, con decimales, coma decimal y exactamente los decimales del Business: `$11.000` con los valores por defecto, `US$11.000,50` con "US$" y 2 decimales. No es el `$ 11.000` de la app.
- **Stock en el texto**: ninguno. Nunca menciona el Stock ni el Stock bajo; la única cantidad del texto es el Bulk minimum.
- **Frescura**: el texto se calcula en cada apertura a partir de los datos, las Pricing settings, el idioma (catalog-language.md) y el Money format tal como están. No se guarda nada, y la pantalla no se actualiza sola mientras está abierta. Disparan la Upkeep del Pinned catalog (pinned-catalog.md, stored-language.md, money.md):
  - un guardado de Prices que cambia cualquiera de los dos interruptores;
  - un guardado del Catalog language;
  - un cambio del Stored language;
  - un cambio guardado del símbolo o de los decimales en Settings → Currency and decimals.
- **El cambio de redacción de la parte 8 de GH-390**: no se fuerza nada al hacer el deploy, no hay migración y no se le avisa nada al vendedor. Cada Pinned catalog toma el texto nuevo con la Upkeep normal, en el lugar, en el próximo cambio que pueda afectar su texto o al comenzar el próximo día en hora de Argentina; un vendedor que lo quiere antes tiene Publish.
- **El Bulk minimum en su Unit (#1363)**: para un Product en gram el texto es idéntico al de antes, así que por esta parte ningún Pinned catalog se edita, ninguno queda Out of date y no hay ninguna edición de Upkeep. Un Pinned catalog con la línea de un Product en otra Unit toma el texto nuevo con la Upkeep normal: se edita en el lugar, nunca se envía ni se fija de nuevo. No se le avisa nada al vendedor.
- **Cuando nada califica**: no hay texto, y la pantalla dice que hoy no hay nada en el Catalog. El Pinned catalog envía en cambio su propio mensaje vacío (pinned-catalog.md).

### La disposición en español

La recibe un Business con Catalog language `spanish` en todos los lugares donde se usa el Catalog: `GET /catalog`, la pantalla del Catalog, Copy, Share, Test it, Publish y el Pinned catalog. La elección, cómo se guarda y qué pasa con el Pinned catalog al cambiarla están en [Catalog language](catalog-language.md). Ninguna pantalla la ofrece todavía. Que exista no hace del español un Selectable language de la app.

Es la disposición aprobada por el dueño. La primera y la última línea son el header y el footer propios del Business: la app no las escribe ni las traduce.

```
🌿 CATÁLOGO 🌿

☀️ SATIVA

🍊 Product A (70%)
$1.000 x g · desde 10 g: $900

🐣 Product B (60%)
$700 x g

⚖️ HÍBRIDA

🧁 Product C (50/50)
$1.100 x g · desde 10 g: $1.000

🌙 ÍNDICA

🍪 Product D (70%)
$1.000 x g · desde 10 g: $900

🍬 PRODUCT E
$500 c/u · desde 5: $400

📩 Consultas y pedidos por privado
```

- **Cuáles salen**: los mismos Products que en el texto de siempre, con las mismas reglas.
- **Grupos**, en este orden: `☀️ SATIVA` (Indica share menor que 50), `⚖️ HÍBRIDA` (exactamente 50) e `🌙 ÍNDICA` (mayor que 50). Un grupo vacío no lleva encabezado.
- **Línea del nombre**: el emoji del Product y un espacio, el nombre y la parte mayor entre paréntesis, `(70%)`, o `(50/50)`. Un Indica share de 0 o de 100 se lee `(100%)` en su grupo. Sin emoji, la línea empieza con el nombre y no se agrega ninguno.
- **Sin Indica share**: esos Products van después de los grupos, sin encabezado ni porcentaje, con el nombre en mayúsculas, acentos incluidos. El nombre guardado no cambia. Un Business sin ningún Indica share recibe una lista simple, sin encabezados, así que la disposición también le sirve a quien vende otra cosa.
- **Orden**: dentro de cada grupo, y entre los que no tienen Indica share, se conserva el orden por nombre.
- **Línea de precio**, justo debajo del nombre: `<money> x <abbr>`, con `g`, `kg`, `l`, `ml`, `m` o `cm`. Para un Product en unit es `<money> c/u`.
- **Bulk price**, en la misma línea: ` · desde <quantity> <abbr>: <money>`. Para un Product en unit es ` · desde <quantity>: <money>`. Sin Bulk price, o con Bulk price desactivado, va solo el precio.
- **Cifras**: la plata, con el Money format del Business, y las cantidades llevan las mismas cifras que en el texto de siempre.
- **Espacios**: una línea en blanco entre Products y alrededor de cada encabezado. Un header o un footer en blanco no deja una línea en blanco de más.
- **Aroma y Product description**: no se muestran.
- **Marcadores**: la app no agrega ningún `**`, `__` ni acento grave. Los que tipeó el vendedor pasan tal cual.
- **Forced language**: no cambia nada de esta disposición, tampoco lo que recibe Telegram cuando nada califica.
- **Cuando nada califica**: no hay texto de Catalog, igual que siempre. El texto para el Pinned catalog son solo el header y el footer del vendedor; si los dos están en blanco, es la línea que ya existe en inglés, "Nothing to offer for now.", porque Telegram necesita algún texto. Por decisión del dueño no hay una línea vacía en español: la disposición lleva exactamente los textos pedidos.

### Marcadores de negrita

- **Permitidos en todos lados**: el vendedor puede tipear `**` en el header, el footer, el Aroma y el nombre del Product. Ningún campo rechaza `*`.
- **Se conservan en el texto como se tipearon**: el texto del Catalog (`catalog.text`, y lo que envía el Pinned catalog) conserva cada marcador exactamente como se tipeó. No se escapa ni se quita nada, tampoco cuando un nombre que contiene `**` queda envuelto en los `**` propios de la app.
- **Regla de emparejamiento**: lo que sea que muestre el texto lee los marcadores `**` de izquierda a derecha y los empareja en orden.
  - El texto entre cada par va en negrita, y los marcadores de ese par se ocultan.
  - Un `**` final sin pareja se muestra como se tipeó.
  - Esto vale para la vista previa de acá, para el bot de Telegram (pinned-catalog.md) y para lo que sacan Copy y Share: los marcadores emparejados se quitan de la versión plana de Copy y pasan a negrita en su versión enriquecida; un `**` final sin pareja queda como se tipeó en las dos.

### En pantalla: la pantalla del Catalog

- **Ruta**: `/varieties/catalog`. El viejo `/catalogo` responde como una dirección desconocida (navigation.md, Direcciones retiradas).
- **Se abre desde**: el enlace para publicar de Settings → Integrations (pinned-catalog.md), el aviso "Your Telegram catalog is out of date" de Home y su propia dirección. Products ya no tiene un link a ella: su botón "Publish catalog" publica en el lugar y nunca abre esta pantalla (pinned-catalog.md). Es un detalle (navigation.md): la barra con su + en el celular, o la barra lateral en la computadora, y "‹ Products".
- **Siempre se abre**, también cuando nada califica: muestra entonces el estado vacío, y el Pinned catalog conserva su propio mensaje vacío y "Up to date" (pinned-catalog.md).
- **"How it looks in Telegram"**: el texto como lo lee un cliente. No cambia por cómo funciona Copy. Vale sin una edición; al tocarla, el mensaje se puede editar en el lugar (edited-message.md).
  - La negrita sigue la regla de emparejamiento de arriba.
  - Cada otra línea, salto, línea en blanco, emoji y precio es idéntico a la versión plana de Copy.
  - Muestra el estado vacío cuando nada califica.
- **Share**, la acción principal:
  - abre la hoja nativa de compartir del dispositivo con exactamente la versión plana de Copy: sin `**` emparejados, con cada salto de línea y cada línea en blanco. Share no tiene una versión enriquecida propia. Con una edición del mensaje, envían exactamente la edición (edited-message.md).
  - donde el navegador no ofrece hoja de compartir, no se muestra, y queda Copy;
  - el éxito, o cerrar la hoja de compartir sin enviar, no muestra nada ni cambia nada: la hoja de compartir es su propia respuesta, y no hay toast;
  - una falla real (no que el vendedor cancele) muestra el fijo "Could not share." y deja Copy disponible;
  - una hoja de compartir que espera terminar nunca retiene la pantalla: Share y Copy nunca se desactivan ni quedan ocupados por ella, así que una hoja que nunca termina (gira, o se cerró sin que el navegador le avise a la app) nunca deja la pantalla trabada;
  - un compartir que nunca termina cuenta como cerrar la hoja sin enviar: no muestra nada ni cambia nada. No hay límite de tiempo;
  - tocar Share otra vez mientras un compartir anterior no terminó empieza un compartir nuevo con el mismo texto. Si el navegador lo rechaza, es una falla real ("Could not share.", Copy disponible). Solo se muestra el resultado del último compartir; uno anterior que termina tarde no muestra nada;
  - nunca se copia nada por su cuenta cuando compartir falla o no termina: Copy sigue en pantalla para que el vendedor lo toque;
  - ninguno de los dos mensajes lleva nada del texto del Catalog, ni un nombre ni un monto.
- **Copy**, la alternativa, pone el Catalog en el portapapeles para que se pegue en cualquier app de chat como lo muestra la vista previa. Con una edición del mensaje, envían exactamente la edición (edited-message.md).
  - **Versión plana**, siempre presente: el texto del Catalog con cada `**` emparejado quitado, y cada salto de línea y cada línea en blanco conservados. Nunca lleva un `**` emparejado. La lee todo destino de texto plano.
  - **Versión enriquecida**, un extra donde el navegador lo permite: la versión plana más negrita entre marcadores emparejados (los de la app alrededor de los nombres y los propios del vendedor por igual), con saltos de línea y líneas en blanco reales. El texto del vendedor se pone como texto, nunca se lee como marcado: un `<`, `>` o `&` se pega como se tipeó. La negrita nunca pesa más que pegarse bien en todo destino: si no se puede mostrar que la versión enriquecida sobrevive al pegado de Telegram en iPhone con cada salto de línea intacto, Copy pone solo la versión plana.
  - Un `**` final sin pareja queda como se tipeó en las dos versiones.
  - Ya no copia el texto crudo con sus marcadores `**`: el Pinned catalog sigue enviando ese texto, por la API de Telegram, no por un pegado.
  - Al tener éxito muestra el toast "Catalog copied", sean cuales sean las versiones que fueron al portapapeles.
  - Funciona desde el teléfono por el http plano de la red de la casa, con al menos la versión plana; donde no se puede escribir la versión enriquecida, la plana sola es un éxito.
  - Funciona en cualquier estado en que esté Share, incluido un compartir que no terminó.
  - Una falla muestra un "Could not copy." fijo y ningún toast. Ningún mensaje lleva texto del Catalog, y no hay ningún estado que diga qué versión se copió.
- **El estado del Pinned catalog y Publish** (pinned-catalog.md): "Up to date" u "Out of date" con su motivo fijo, y el Publish de esta pantalla, que siempre envía aunque el texto no haya cambiado. Cuando ese Publish no está disponible, se muestra desactivado, dice por qué en palabras y enlaza a donde están los Bot settings: Settings → Integrations, o el lugar provisorio hasta que exista. Esa regla de desactivado es solo de esta pantalla: "Publish catalog" de Products nunca está desactivado (pinned-catalog.md).
- **Lo que no sale, y por qué**: cada Product sin archivar que queda fuera del Catalog de hoy, por nombre, cada uno con un motivo, el primero que corresponda:
  1. oculto por el vendedor ("hidden");
  2. sin precio hoy ("no price");
  3. las propias palabras del Stock: agotado ("sold out") o sin movimientos ("no entries").

  Cada motivo se dice con palabra, nunca solo por color (p. ej. "Sir Jack, sold out · Mango Bomb, no price · X, hidden"). La redacción exacta es de diseño. Los Archived products no se listan acá.
- **Enlaces**: cada Product nombrado en la vista previa o en lo que no sale abre la sección "In the catalog" de ese Product en su página. "Edit header and footer" abre Settings → Catalog message, o el lugar provisorio hasta que exista.
- **La pantalla en sí no edita ningún header, footer ni dato de los Bot settings**: solo enlaza afuera (navigation.md).
- **El lugar provisorio** (una excepción deliberada y provisoria mientras no existan Settings → Integrations y Catalog message):
  - tiene los Bot settings (token, chat del canal, chat propio, Test it) y el header y el footer, funcionando exactamente como antes, sin rehacer nada;
  - se llega solo desde la pantalla del Catalog, por "Edit header and footer" y el enlace "unavailable" de Publish;
  - es un formulario: "Close" vuelve por el historial, y sin historial a la pantalla del Catalog; salir con cambios sin guardar pregunta antes;
  - no tiene pestaña, acceso en More, grupo en Settings ni marca de "coming soon", y no muestra estado del Pinned catalog ni Publish;
  - el propio issue de Settings redirige los dos enlaces y lo quita. Si Settings ya existe, no se construye.
- **Guardar los atributos** (en la página del Product) o **el header y el footer** muestra el toast "Catalog saved"; la pantalla del Catalog muestra el texto nuevo la próxima vez que se abre. Los toasts no llevan datos.
- **Las negativas** se muestran en línea y conservan lo tipeado. Cada una lleva un código de `contract.json` (ADR-0008) y nunca repite lo ingresado (ADR-0005).
- **Un Product que ya no está** sigue la regla "That is gone." de accounts.md.

### Restricciones

- Cada tabla del Catalog lleva `business_id`, y el Business sale de la Session.
- Cada ruta entra en el barrido de aislamiento, en la prueba de rutas protegidas y en la prueba de migración de pertenencia.
- Ningún header, footer, Aroma, Product description ni texto del Catalog va a los logs, la consola ni el almacenamiento del navegador.
- Las versiones plana y enriquecida de Copy se arman en el front a partir del texto de la API con la misma regla de emparejamiento que usa la vista previa; el `catalog.text` del servidor no cambia por ellas.
- El Money format le llega al Catalog por su propio puerto de lectura, que nunca lee la Money scale (money.md). Los precios llegan al texto como `Money`, armados de los centésimos que lee el adaptador, así que los centavos se conservan; la plata se escribe con aritmética entera, sin float ni redondeo.
- **Un solo autor, dos disposiciones** (ADR-0022):
  - `app/catalog/domain/text.py` es la única entrada al texto. `catalog_text` y `pinned_catalog_text` aceptan las palabras de cualquiera de las dos disposiciones y eligen la disposición por el tipo de ese valor; nadie que las llame pregunta por el idioma para elegir una.
  - `_join` es el único lugar que une header, bloques y footer.
  - Todo literal en español del Catalog vive en `app/catalog/domain/spanish_layout.py`, con su valor de palabras inmutable y su disposición, y no en el Copy module (ADR-0050): no se agrega ningún `es` en `app/shared/copy/locales/`. Quedan juntos porque más adelante van a ser una plantilla propia de cada Business.
  - Ese valor recibe de quien lo arma la línea en inglés de nada para ofrecer, así que la línea no se escribe dos veces. Fuera del dominio lo arma solo `BabelCatalogWords`, y lo recibe un Business con Catalog language `spanish`.
  - La cifra de plata y la cifra sola de una cantidad viven en `app/catalog/domain/figures.py`, y `CatalogEntry` en `app/catalog/domain/entry.py`; las dos disposiciones los comparten, y `CatalogEntry` se sigue pudiendo importar desde `text.py`.
- **Unit**:
  - La lectura del Catalog (`SqlCatalogVarieties.on`) toma la Unit de cada Product de los Products listados que ya leyó y parseó `SqlProducts`, sin parsear la columna otra vez; `CatalogProduct` y `CatalogEntry` llevan `unit`, sin valor por defecto. La tabla y la columna conservan `variety` (ADR-0061).
  - `CatalogWords` lleva `unit_abbr(unit)`, una clave `catalog.unit_abbr.<unit>` por Unit en la fuente de palabras del Catalog; `price_per_unit(price=…, abbr=…)` arma la línea de precio y `bulk(quantity=…, price=…, abbr=…)` la de Bulk price. Las plantillas en inglés son `• Price: {price}/{unit}` y `• From {quantity}: {price}/{unit}`, y el lugar `{quantity}` reemplaza a `{grams}` en todos los idiomas. La clave de la línea de precio sigue llamándose `catalog.price_per_gram_line`.
  - Al crear la app se exige una abreviatura por cada Unit, así que una que falta hace fallar el arranque.
  - La cifra sola de una cantidad, sin punto de miles, sale de un solo lugar del backend, `figures.py`, para las dos disposiciones. En la de siempre, `_quantity(quantity, unit, words)` es el único que arma el Bulk minimum: le suma a esa cifra un espacio común y la abreviatura de `words.unit_abbr(unit)`, y nunca lleva una Unit fija. En esa disposición ninguna abreviatura, de un precio o de una cantidad, sale de un literal; las de la disposición en español son literales de `spanish_layout.py`. Si aparece otro formateador de cantidades en el backend, no se toca: se registra como hallazgo para su propia parte.
- **Idioma**:
  - El dominio del Catalog no importa ninguna biblioteca de traducción. Las líneas fijas de la disposición de siempre le llegan como un valor `CatalogWords` simple a través de `CatalogWordsSource`, un puerto en la capa de aplicación del Catalog.
  - El idioma del texto le llega al Catalog solo a través de `CatalogLanguage`, implementado en un adaptador propio del Catalog (`SqlCatalogLanguage`), el mismo para la pantalla, Test it, Publish y la Upkeep. Ese adaptador lee primero el Catalog language del Business que le pasan, y es el único lugar donde se aplica el reemplazo forzado; la regla está en catalog-language.md.
  - La Upkeep lee el idioma en su propia sesión, después del commit que la dispara.
  - Ninguna ruta, consulta ni cuerpo nombra un Business. El único idioma que viaja en un cuerpo es el Catalog language (catalog-language.md), y ningún dato de una solicitud elige `en-XA`.

## Métricas

- **Texto exacto (criterio 1)**: el conjunto de referencia cubre:
  - emoji o ninguno;
  - Indica share en 0, 50 y 100, o ninguno;
  - Aroma o ninguno;
  - Bulk price o ninguno, con un Bulk minimum entero y uno fraccionario;
  - un Bulk price con Bulk price activado y desactivado;
  - montos con miles;
  - un header en blanco y un footer en blanco;
  - `**` propios del vendedor en el header, el Aroma y un nombre, incluido uno sin pareja;
  - el Money format por defecto, uno con "US$" y 2 decimales (con un precio con centavos y uno entero, que se lee con `,00`) y uno con un símbolo de 1 carácter y 1 decimal;
  - Products en gram, con su precio y su Bulk price terminados en `/g`.

  0 diferencias.
- **En español, listo para mandar (criterio 13)**: el conjunto de referencia en español, escrito a mano a partir de la disposición aprobada, cubre:
  - los tres grupos, el 50/50, un Indica share de 0 y uno de 100, y un grupo vacío;
  - Products sin Indica share, un Business sin ningún grupo y un nombre con acentos en mayúsculas;
  - cada Unit, con Bulk price y sin él;
  - un Product sin emoji y uno con Aroma, que no se muestra;
  - marcadores tipeados por el vendedor y un Money format distinto del por defecto;
  - un header en blanco, un footer en blanco y los dos en blanco;
  - nada para ofrecer, con y sin header y footer.

  0 diferencias. Además, con Catalog language `spanish`, `GET /catalog`, Test it, Publish y la Upkeep dan el mismo texto para los mismos datos, sin el Bulk price cuando está desactivado y sin cambios con la Forced language activada (catalog-language.md).
- **La misma oferta (criterio 14)**: sobre los datos de ese mismo conjunto, los dos textos ofrecen los mismos Products con las mismas cifras de precio, Bulk price y Bulk minimum. 100% de aprobación.
- **Nadie más lo nota (criterio 15)**: con Catalog language `english`, el texto en inglés tiene 0 diferencias de bytes con `tests/catalog/reference_texts.py`. Fuera del dominio, solo `BabelCatalogWords` arma las palabras de la disposición en español. `tests/architecture/test_no_spanish.py` admite `spanish_layout.py` con su motivo, `tests/architecture/test_catalog_text_no_symbol.py` revisa también los módulos nuevos del dominio y `tests/shared/copy/test_back_sweep.py` sigue pasando.
- **Cada precio dice su Unit (criterio 11)**:
  - un test de pytest comprueba que el conjunto de claves `catalog.unit_abbr.*` del inglés es exactamente el conjunto de Units: 7 de 7;
  - un test del dominio con una abreviatura de reemplazo (`Z`) da `• Price: $14.000/Z` y `• From 2,5 Z: $12.000/Z`, así que la abreviatura, de los precios y del Bulk minimum, sale solo de las palabras;
  - un Product en unit, agregado por el adaptador real porque ninguna ruta elige una Unit todavía, se lee `• Price: $2.000/u` en `GET /catalog` y en el texto que envía Publish;
  - en todo el conjunto de referencia, cada línea de precio y de Bulk price termina en la abreviatura de la Unit de su Product, y ninguna lleva "per gram" ni "each": 100% de aprobación;
  - el test de la Upkeep con Telegram simulado parte de un Pinned catalog con la redacción vieja ("• Price per gram: …") y, tras un cambio que la dispara, hace exactamente una edición en el lugar, sin enviar ni fijar otro mensaje, y guarda el texto nuevo como Last published text. El mensaje real de Telegram no se prueba.
- **El Bulk minimum en su Unit (criterio 12)**:
  - **Gram sin cambios**: el conjunto de referencia (Products en gram, con un Bulk minimum entero y uno fraccionario) da 0 diferencias contra los textos esperados de antes de #1363; solo cambia el nombre del lugar en los `CatalogWords` armados a mano;
  - **Cada Unit**: un test del dominio por cada una de las 7 Units, con un valor entero, uno fraccionario y uno con ceros finales (p. ej. `1,50` kg → `1,5 kg`, `10,00` u → `10 u`): 100% de aprobación;
  - **Nunca corta un dígito**: un test del dominio con un `2,50` guardado en una Unit de 0 decimales da `2,5 <abbr>`, nunca `2` ni `3`;
  - **Sin punto de miles**: un test del dominio con `1250` g da `1250 g`, con espacio común y sin punto de miles;
  - **De punta a punta**: un Product en unit con Bulk price, agregado por el adaptador real, se lee `• From 10 u: $1.800/u` en `GET /catalog` y en el texto que envía Publish;
  - **Upkeep**: con Telegram simulado, la corrida de comienzo del día de un Business con solo Products en gram hace 0 ediciones; un Pinned catalog cuyo Last published text lleva `• From 1,5 g: $12.000/kg` recibe exactamente una edición en el lugar, sin enviar ni fijar, y guarda el texto nuevo;
  - **Mismas cifras**: una misma tabla de casos menores que 1000 (p. ej. `1,25 kg`, `5 g`, `2,5 g`, `100 g`, `10 u`) da cadenas idénticas desde `_quantity` en pytest y desde `formatQuantity` en vitest. Desde 1000 en adelante solo se comparan las cifras, la coma decimal y la abreviatura, nunca el punto de miles ni el tipo de espacio;
  - **Nada más**: en todo el conjunto de referencia, cada línea que no es la de Bulk price es idéntica byte a byte a la de antes.
- **La plata del negocio (criterio 10)**: un cambio guardado de símbolo o de decimales dispara la Upkeep, y el texto siguiente de la pantalla, Test it, Publish y la Upkeep lleva el formato nuevo, sin que cambie el valor de ningún precio. 100% de aprobación.
- **Sin VIP price (criterio 6)**: en todo el conjunto de referencia, con Price entries que llevan VIP price y cada combinación de interruptores, el VIP price nunca aparece en el texto. 100% de aprobación.
- **Emparejamiento de negrita**: la vista previa, con los marcadores quitados, es igual a la versión plana de Copy. La negrita cae entre pares leídos de izquierda a derecha, y un `**` final sin pareja se muestra como se tipeó. 100% de aprobación.
- **Forma de lo que pone Copy (criterio 9)**: con un portapapeles simulado, en todo el conjunto de referencia:
  - la parte plana (`text/plain`) es igual al texto de la API con los marcadores emparejados quitados, byte a byte, con los mismos saltos de línea y líneas en blanco y sin ningún `**` emparejado;
  - cuando está la parte enriquecida, es `text/html`, lleva un salto de línea por cada línea de la versión plana, pone negrita solo entre marcadores emparejados, y muestra como texto un `<b>` o un `&` que tipeó el vendedor;
  - sin copia enriquecida disponible (http plano), se escribe solo la parte plana y el toast igual dice "Catalog copied".

  100% de aprobación.
- **Sobrevive al pegado de Telegram (criterio 9)**: el PR lleva una explicación escrita de por qué el resultado sobrevive al análisis del pegado de Telegram iOS. Reproduce el colapso (Markdown en texto plano pegado: `**…**` a negrita, un salto de línea solo a un espacio), descarta otras causas con un texto sin `**`, y cubre un texto con un `**` sin pareja. Un caso que todavía colapsa es un hallazgo que se devuelve, nunca una regla nueva.
- **Se pega como se ve (criterio 9)**: antes del merge, el dueño toca Copy en el iPhone y pega en un chat de Telegram, un chat de WhatsApp y una nota de texto plano. Cada salto de línea y cada línea en blanco coinciden con la vista previa, no se ve ningún `**`, y no hay nada que editar. El resultado se registra en el PR.
- **Share = la versión plana de Copy (criterio 3)**: con una hoja de compartir simulada, 100% de aprobación:
  - Share pasa exactamente la versión plana de Copy, solo como texto;
  - sin ninguna disponible, Share no se muestra y Copy funciona;
  - una resolución y una cancelación no muestran nada;
  - una falla forzada muestra "Could not share." y deja Copy;
  - un compartir que nunca se resuelve no muestra nada, deja Share activado y Copy funcionando, y un segundo toque vuelve a llamar a la hoja de compartir con el mismo texto;
  - una segunda llamada rechazada muestra "Could not share." y deja Copy;
  - un compartir anterior que se resuelve después de un toque más nuevo no muestra nada;
  - Share no escribe nada en el portapapeles en ningún resultado;
  - ningún mensaje lleva texto del Catalog.
- **Share en el iPhone (criterio 3)**: antes del merge, el dueño comparte desde el iPhone por el link HTTPS a un contacto de Telegram, un contacto de WhatsApp y una nota; donde la hoja gira, la cierra y confirma que Share y Copy siguen funcionando. El resultado se registra en el PR, y una hoja que se cuelga solo con cierto contenido es un hallazgo que se devuelve, nunca un cambio en el contenido.
- **Siempre se abre**: la pantalla del Catalog se abre también sin nada que califique, con su estado vacío; ningún link hacia ella está desactivado, y desde Products se publica con "Publish catalog", que nunca está desactivado (pinned-catalog.md).
- **Dirección**: `/varieties/catalog` abre la pantalla del Catalog, también al recargar; `/catalogo` responde como una dirección desconocida (navigation.md, Direcciones retiradas).
- **Lugar provisorio**: mientras no existan los grupos de Settings, una prueba del front muestra que los Bot settings y el header y el footer se guardan desde ahí, que los dos enlaces lo abren, que no muestra estado del Pinned catalog ni Publish, y que ninguna pestaña, More ni Settings lleva a él.
- **Sin curl (criterio 3)**: la corrida de punta a punta del front edita los atributos del Catalog de un Product en su propia página, edita el header y el footer desde "Edit header and footer" de la pantalla del Catalog, llega a esa pantalla por su dirección `/varieties/catalog` (la que abre "Go to the catalog" de Settings → Integrations) y toca Copy (`web/e2e/catalog.spec.ts`). La parte plana del portapapeles es igual al texto de la API con los marcadores emparejados quitados. Que "Publish catalog" está en Products lo fijan `web/e2e/tapBudget.spec.ts` (el toque termina en el toast "Catalog published") y `web/e2e/stockSegment.spec.ts` (el botón se ve en la vista Catalog y no en Stock).
- **Velocidad (criterio 3)**: la pantalla responde en menos de 300 ms con unas decenas de Products. El presupuesto de toques para publicar es el de navigation.md criterio 1: "Publish catalog" de Products, a 2 toques como máximo desde cualquier Tab root, que fija `web/e2e/tapBudget.spec.ts`. La pantalla del Catalog no tiene un presupuesto de toques propio.
- **Aislamiento (criterio 5)**: cada ruta del Catalog está en el barrido y responde 404 o vacío desde otro Business. Los interruptores, el idioma o el Money format de un Business nunca cambian el texto de otro.
- **Sin eco**: ninguna negativa ni línea de log contiene el header, el footer, el Aroma, la Product description ni el emoji tipeados; después de una corrida completa del front, la consola y el almacenamiento del navegador no tienen ningún texto del Catalog.
- **Diseño**: `scripts/design/compare.sh` corre antes y después para la pantalla del Catalog, en teléfono y computadora, adjunto al PR.
- **El inglés sin cambios (criterio 8)**: cada línea fija y los valores por defecto del header y el footer se muestran en inglés exactamente como en `en.baseline.json`. La actualización de esa línea de base en la parte 8 de GH-390 toca solo la línea de precio, la línea de Bulk price y las abreviaturas nuevas; la de #1363 toca a lo sumo el nombre del lugar de la plantilla de Bulk price. El conjunto de referencia con el Money format por defecto, más el caso vacío, muestra 0 diferencias con la línea de base.
- **Sigue al idioma (criterio 7)**: con un `de` de prueba (`selectable_languages=("en","de")`), un Business con Catalog language `english` guardado como `de` recibe las líneas fijas de `de`, abreviaturas de Unit incluidas, desde `GET /catalog`, Test it, Publish y la corrida de comienzo del día del Ticker, mientras que un Business en `en` en la misma corrida sigue idéntico byte a byte a la línea de base. Las pruebas unitarias del dominio arman `CatalogWords` a mano. 100% de aprobación.
- **Sin inglés sobrante**: con el `en-XA` forzado y Catalog language `english`, el texto del Catalog, el texto vacío del Pinned catalog y los valores por defecto que muestra la fuente de valores por defecto contienen, después de quitar los segmentos `⟦…⟧`, los datos guardados, los tokens de plata y la cifra del Bulk minimum, 0 letras; las abreviaturas de Unit, también la del Bulk minimum, son palabras del Catalog y pasan por `en-XA` como las demás. Un literal plantado hace fallar el control.
- **Los docs dicen lo que hace el código (parte 3 del plan de GH-1285)**: una búsqueda sin distinción de mayúsculas del texto del link retirado sobre las líneas que esa parte escribe o cambia en este archivo da 0 resultados, y ninguna regla de link desactivado queda en él.
- **Los docs de Publish concuerdan (parte 7 de GH-499)**: una búsqueda sin distinción de mayúsculas del texto del link retirado sobre este archivo da 0 resultados; ninguna línea de este archivo le da a la pantalla del Catalog un presupuesto de 2 toques ni le da a "Publish catalog" de Products un estado desactivado; y este archivo cuenta los dos caminos a Publish igual que pinned-catalog.md, navigation.md y la entrada **Publish** de CONTEXT.md (pinned-catalog.md, criterio 17).

## Fuera de alcance

- El bot de Telegram (Test send, Publish, fijar, token y chats): pinned-catalog.md.
- Publish catalog desde Products, su lectura al tocar y la compuerta de lectura de Products: pinned-catalog.md.
- Quitar los marcadores `**` del `catalog.text` del servidor o de lo que envía el Pinned catalog.
- Cambiar la vista previa "How it looks in Telegram", salvo editar el mensaje para un envío (edited-message.md).
- Una versión enriquecida para Share.
- Estados de respuesta o redacciones nuevas para Copy o Share, o decirle al vendedor qué versión se copió.
- Un límite de tiempo para la hoja de compartir, o copiar el Catalog por su cuenta cuando compartir falla o no termina.
- Agregar un título o un link a lo que Share le pasa a la hoja de compartir, o acortar o reescribir su texto para un destino.
- Hacer que un destino de compartir (la extensión para compartir de Telegram o de otra app) termine cuando se cuelga de su lado.
- Un orden propio de Products.
- Restaurar el header o el footer por defecto.
- Reescribir el header o el footer guardados de un Business cuando cambia su idioma, o completar valores por defecto para Businesses existentes.
- Traducir los datos propios del vendedor.
- Cómo se guarda la elección de la disposición en español (catalog-language.md), o mostrarla en Settings (otra parte de GH-2301).
- Editar el texto antes de Copy o Share.
- Hacer del español un Selectable language de la app.
- Una línea vacía en español para el Pinned catalog.
- Cifras de Stock en el texto.
- Escapar o rechazar los marcadores `**` propios del vendedor.
- Actualizaciones en vivo entre socios mientras la pantalla está abierta.
- Editar los Catalog attributes o el header y el footer desde la propia pantalla del Catalog: enlaza a donde se editan.
- Un toast después de compartir.
- Rediseñar los Bot settings o la edición del header y el footer.
- Un VIP price en el Catalog, o un Catalog aparte para los VIP customers.
- Listar Archived products en la pantalla del Catalog.
- La posición del símbolo (siempre antes de la cifra) y un formato de plata propio del Catalog distinto del Money format del Business.
- Un presupuesto de toques propio para la pantalla del Catalog, o volver a poner en Products un link a ella.
- Elegir la Unit de un Product en alguna pantalla, o cambiar la redacción "Price per gram" o la etiqueta "Minimum in grams" de las pantallas de la app: no son del Catalog, y los define `product-unit.md`.
- Reenviar o forzar la edición de los Pinned catalogs existentes al hacer el deploy de la parte 8 de GH-390 o de #1363.
- Renombrar los campos con grams de los schemas del Catalog y de Telegram.
- Renombrar la clave `catalog.price_per_gram_line`.
- Pasar a `_quantity` otros textos del backend que escriban cantidades, o cambiar `formatQuantity` del front.
- Igualar el punto de miles y el tipo de espacio de las cantidades del Catalog con los de las pantallas ("1250 g" frente a "1.250 g"): hallazgo aparte, porque cambiaría el Pinned catalog de los Businesses en gram con un Bulk minimum de 1000 o más.

## Planificado en GH-318

Todavía no está construido. Hasta que salga la parte indicada, las secciones de arriba son lo que hace la app.

Cada pasaje nombra el ADR que lo decide, la parte que lo va a entregar y la oración actual que va a reemplazar. La parte que entrega un pasaje lo saca de acá y edita Comportamiento y Fuera de alcance en el mismo diff.

### La plantilla del Catalog

Decidido en docs/adr/0055-configuration-is-stored-per-business-in-hexagons-split-by-reason-to-change-with-frozen-shared-values-read-through-each-reader-s-own-protocol.md; lo entrega la parte de plantilla del Catalog.

- Los bloques, las líneas y su orden entre el header y el footer van a ser propios del Business, guardados por Business. Un Business nuevo va a arrancar con nombre y precio, y el header "**CATALOG**".
- Va a reemplazar: "**Disposición**: el header, después un bloque por cada Product que califica, ordenados por nombre, después el footer." y las líneas fijas "`• Price: <money>/<abbr>`" y "`• From <quantity>: <money>/<abbr>`".

### Atributos que se muestran en el Catalog

Decidido en docs/adr/0055-configuration-is-stored-per-business-in-hexagons-split-by-reason-to-change-with-frozen-shared-values-read-through-each-reader-s-own-protocol.md; lo entrega la parte de categorías.

- Los atributos que define una subcategoría, con, para cada campo, si se muestra en el Catalog, van a ocupar el lugar de los tres fijos. El emoji, el Indica share y el Aroma van a pasar a ser atributos de la única subcategoría del Business migrado, con el texto del Catalog de hoy sin cambios para él. La línea de un atributo archivado va a salir del Catalog y sus valores se van a conservar. Si un Product está oculto va a seguir siendo una marca del Product.
- Va a reemplazar: "### Catalog attributes, por Product" (**Emoji**, **Indica share**, **Aroma/flavor**) y "**Se muestra**: sí o no."

### El día del negocio

Decidido en docs/adr/0057-the-business-time-zone-replaces-argentina-days-today-is-worked-out-per-business-and-upkeep-is-due-when-its-last-check-was-not-on-the-business-s-own-today.md; lo entrega la parte de zona horaria.

- Va a reemplazar: "tiene un Current price hoy en hora argentina".
