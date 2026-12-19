## Jobs

**Cuando** cierro una semana o un mes, o quiero saber por qué un período anduvo bien o mal, **quiero** ver desde el teléfono qué productos me dejan plata y cuánta, cómo se movieron las ventas, el Profit y el Cash en las últimas semanas y meses, qué día de la semana vende más y adónde se va la plata de las Expenses, **para** decidir qué reponer, a qué cambiarle el precio, qué empujar y en qué dejar de poner plata, sin la pestaña Análisis de la planilla y con Margins sacados del costo real de cada Lot.

Sirve al job de resultados del brief ("When I look at a day, a week or a month, I want sales, profit and cash side by side, so I can tell whether I make money and how much I actually have"), a lo largo de los períodos y por producto, y alimenta el job de stock. El control diario del Cash sigue siendo de Resultados (#7).

**Cuando** cierro una semana o un mes en Analysis, o veo que uno dejó menos de lo que esperaba, **quiero** ver en la fila de ese período lo que me costó lo vendido (Cost of goods sold) y lo que perdí por Stock shortfall, al lado del Profit, **para** entender de dónde salió el Profit sin volver a Home ni hacer cuentas, y confiar en que Analysis y Home dicen lo mismo.

Este job afina el primero para cada fila de semana y de mes; no es un job nuevo. Antes, el Cost of goods sold y el Stock shortfall de un período pasado no se veían en ningún lado: el Stock shortfall estaba solo dentro del Profit, sin poder separarlo, y Home muestra solo la semana y el mes en curso.

**Cuando** saco gramos de mi propio stock sin venderlos (para convidar en una fiesta y que la gente conozca el negocio, o para consumo propio), **quiero** registrarlo desde el teléfono en pocos toques (fecha, productos y gramos, Withdrawal reason), **para** mantener el stock bien y ver en el Profit lo que me costó promocionar el negocio y lo que consumí, sin registrar una venta que nadie hizo ni un Adjustment que se lee como Stock perdido. (Acá lo sirven las líneas de costo por Withdrawal reason; el Stock withdrawal se define en stock.md.)

**Cuando** saco stock sin venderlo, **quiero** registrarlo bajo un Withdrawal reason con mis propias palabras, **para que** Home y Analysis muestren cuánto me cuesta cada tipo de Stock withdrawal y cuánto baja mi Profit. (GH-318, parte de Withdrawal reasons: acá lo sirve una línea de costo por Withdrawal reason en la cabecera del mes, en cada fila de semana y de mes y desde el First record, en el orden de la lista del negocio; la lista se define en stock.md.)

**Cuando** llevo el negocio desde el teléfono entre pedidos o en medio de un chat con un cliente, varias veces por día, **quiero** que la app esté ordenada según lo que hago de verdad y con qué frecuencia, con Analysis a mano para la mirada semanal o mensual, **para** volver al cliente en vez de buscar entre menús. (El job de navegación, navigation.md.)

**Cuando** necesito registrar una Expense, sacar Stock, ver cómo va el negocio o cambiar una configuración desde el celular, **quiero** encontrarlo donde ya vive ese contexto (Analysis en Home, "Take from stock" en la vista de stock de Products, Settings en el encabezado), **para** terminar en pocos toques sin pasar por un menú que lo junta todo. (GH-651, el retiro de More, navigation.md: acá lo sirven el segmento Home | Analysis de Home y la tarjeta Expenses de Analysis.)

**Cuando** quiero saber cómo me fue en un mes, desde el teléfono y entre otras cosas, **quiero** elegir primero el mes y leer cada cifra de Analysis de arriba abajo, sin desplazarme de costado ni hacer zoom, **para** saber si gané plata ese mes y qué productos la dejaron. (GH-319, Analysis en el teléfono. Afina el primer job para el teléfono y cambia solo la disposición, nunca lo que muestra una sección. Antes, el dueño se desplazaba de costado y perdía a qué producto o período pertenecía una cifra, o esperaba a estar en la computadora.)

**Cuando** estoy en la pestaña Home del celular y quiero pasar entre la vista en vivo y la vista de historia de mi negocio, **quiero** que las dos opciones se llamen como las vistas que abren, Home y Analysis, **para** saber dónde estoy y adónde me lleva la otra opción sin un "Today" encima de otro. (#733, navigation.md: afina el job de navegación para el celular. Acá lo sirve el segmento de Analysis, con "Analysis" elegido y "Home" para volver.)

**Cuando** abro Home en el celular entre pedidos, **quiero** que arriba de la pantalla se vea qué día estoy mirando y poder pasar entre Home y Analysis con un toque, **para poder** ver cómo va el día o el mes. No necesito que la app me diga en qué Business estoy, porque ya lo sé. (Parte 2 de GH-723, navigation.md: afina el job de navegación para el celular. Acá lo sirve el mismo encabezado de Home, en el mismo lugar, con "Analysis" elegido; el mes que se lee lo sigue nombrando el selector de mes.)

**Cuando** miro hacia atrás una semana o un mes, **quiero** tener en Analysis, en un solo lugar, cada cifra que me daban Week y Month de Home (ventas, Average sale, cantidad vendida, lo que costaron los Gifts, costos, Purchases, Profit y Cash), **para** saber si gano plata y cuánta tengo de verdad. (Parte 5 de GH-497, Decisión 3 del humano / Dibujo 9: es el job de resultados del brief aplicado a Analysis. Esa parte entregó solo la API y estos docs; la pantalla la entregan las partes de GH-879. Antes, el vendedor saltaba entre Week o Month de Home y Analysis. Por decisión del dueño, What you have left queda fuera de la pantalla de Analysis.)

**Cuando** miro hacia atrás un mes en Analysis, **quiero** ver su Average sale, sus Purchases y su Cash al lado de sus ventas, **para** saber si el mes dejó plata y cuánta plata se movió de verdad, sin salir del mes que estoy mirando. (Parte 1 de GH-879: afina el job anterior para la cabecera del mes; no es un job nuevo. El Profit del mes queda afuera a propósito: la API no lo tiene y es una tarea posterior. Antes, las Purchases y el Cash del mes en curso estaban solo en Month de Home, los de un mes pasado en ninguna pantalla, y el Average sale de ningún mes se veía en ningún lado.)

**Cuando** miro hacia atrás una semana o un mes pasados en Analysis, **quiero** ver en la fila de ese período su Average sale, la cantidad vendida, lo que costaron los Gifts, los costos, las Expenses, las Purchases, el Profit y el Cash, **para** saber si dejó plata y cuánta plata se movió de verdad, sin ir a Home ni sacar la cuenta yo. (Parte 2 de GH-879: afina el job del Dibujo 9 para las filas de semana y de mes; no es un job nuevo. Dice "cantidad" y no "gramos" por Assume nothing; la pantalla sigue mostrando gramos en Sold, un supuesto que se barre en #330 y se vuelve configurable en #318. Antes, Home cubría solo la semana o el mes en curso, y de los períodos pasados no se veía en ningún lado el Average sale, la separación entre vendido y regalado ni las Purchases, así que el vendedor las sacaba a mano. Desde la parte 2 de GH-1438, lo regalado de una fila se muestra como su Gift cost, ver el job siguiente.)

**Cuando** miro un mes, o todo lo que pasó desde mi First record, en Analysis, **quiero** saber qué parte de mis Expenses se lleva cada Expense category, **para** ver adónde se va mi plata y qué recortar, sin hacer la división de cabeza. (Parte 1 de GH-1233: afina el primer job en la parte de "adónde se va la plata de las Expenses"; no es un job nuevo. Antes, Analysis daba solo el total de cada Expense category y el vendedor sacaba la proporción a ojo o a mano. Esta parte pone la cifra solo en la respuesta de `/analysis`; la muestra en pantalla una parte posterior de GH-1233.)

**Cuando** miro un mes en Analysis desde el teléfono, **quiero** que cada marca "without cost" muestre cuánto queda todavía sin costo en la propia Unit de cada Product, **para** confiar en el Profit y el Margin venda lo que venda y ver qué parte sigue incompleta. Si la app no puede leer esa cantidad, **quiero** que me diga que algo salió mal en vez de mostrar una cifra inventada, **para** nunca actuar sobre un número equivocado. (Parte 1 de GH-1487: afina el criterio de Costo honesto para cualquier Unit, por Assume nothing; no es un job nuevo. Antes, la marca suponía gramos, y una cantidad pendiente ilegible no se trataba en un solo lugar. Home lo recibe desde la parte 2 de GH-1487, results.md.)

**Cuando** reviso una semana o un mes pasados en Analysis, **quiero** ver lo que me costaron, en plata, los Gifts que entregué en ese período, **para** decidir si regalar producto vale lo que le saca a mi Profit. (Parte 2 de GH-1438, decisión del dueño del 2026-12-13: "You gave away" es el costo de lo regalado en el período, una sola cifra de plata en el Money format del Business, nunca una cantidad por Unit, con la misma regla que Home en GH-1472. Afina el job del Dibujo 9 para las filas y la cabecera del mes; no es un job nuevo. Antes, Analysis mostraba lo regalado solo como gramos, y el Gift cost estaba solo en Week y Month de Home, sin historia: sacarlo a mano exigía seguir el Lot order.)

**Cuando** parte de lo que vendí, regalé o saqué todavía no tiene costo conocido y mi negocio vende con más de una Unit, **quiero** que el Profit, el Average margin y el Margin de cada Product me digan cuánto queda pendiente en cada Unit, en esa Unit y nunca sumado entre Units, **para** saber cuánto confiar en la cifra y qué Purchase de qué Product me falta registrar. (GH-1483, seguimiento de #1342, parte 7 de GH-390: afina el criterio de Costo honesto y el job de la parte 1 de GH-1487; no es un job nuevo. Acá lo sirve la respuesta de `/analysis` y de `/panel`, que manda lo pendiente de cada cifra que suma varios Products como una lista por Unit, `pending_quantity_by_unit`, y el `unit` al lado de la cantidad pendiente del Margin y del costo de un Product. Antes, el servidor mandaba una sola `pending_quantity` que sumaba Units distintas, y las pantallas cumplían la regla por Unit solo hasta donde los puentes `legacy_total` y `legacyPendingByUnit` convertían bien. Nada de lo que ve el vendedor cambia.)

Criterios de éxito:

1. **Respuestas sin cuentas**: desde una sola pantalla en el teléfono, un vendedor puede nombrar el producto de mayor Margin del mes elegido y el de menor Margin, la Best week de las últimas 8 semanas, el Best weekday y la Expense category que más se llevó ese mes.
2. **Un solo cálculo**: cada cifra es igual a lo que muestra Resultados (#7) para el mismo período y a un cálculo directo sobre las mismas ventas, Stock entries, Stock withdrawals, Payments y Expenses. Eso cubre ventas, Cost of goods sold, Gift cost, Stock shortfall, el costo de cada Withdrawal reason, Expenses, Profit y Cash, en cada fila de semana, cada fila de mes y desde el First record. Para la semana y el mes en curso, el Cost of goods sold, el Gift cost y el Stock shortfall de las filas son iguales a los de Week y Month de Home. Para el mes en curso, el Stock shortfall es una sola cifra, que se lee igual en la cabecera del mes, en la fila del mes y en el Month de Home. 0 diferencias.
3. **Costo honesto** (ADR-0009, ADR-0010):
   - Los Margins salen del costo real de cada Lot, como están hoy los Lots.
   - Cuando el costo de una cifra incluye cantidades pendientes, la cifra lo dice con su propia cantidad en cada Unit, sin sumar nunca Units distintas, y nunca las toma como si costaran $0. Una cifra de costo que está toda pendiente nunca muestra "$ 0", aparezca donde aparezca.
   - El Stock perdido por un Adjustment negativo baja el Profit.
   - Los gramos retirados bajan el Profit en la línea de su Withdrawal reason, nunca dentro del Cost of goods sold, del Stock shortfall ni de un Margin.
   - Una Stock entry o un Stock withdrawal corregidos más tarde se ven en cada semana y mes pasados afectados la próxima vez que se abre la pantalla. Ningún período se cierra nunca.
4. **Nada leído solo por el color, nada inventado**: cada barra y cada fila llevan su propia cifra. Un período sin actividad muestra $0 o queda afuera por una regla explícita, nunca con una cifra de relleno.
5. **Los negocios nunca se mezclan** (ADR-0004): cada cifra cubre solo el negocio de la Session, y los nombres de los Withdrawal reasons también.
6. **Cada fila explica su Profit**: las 8 filas de semana y las 12 filas de mes muestran el Cost of goods sold, y el Stock shortfall cuando el período lo tiene, al lado de la línea de cada Withdrawal reason con Stock withdrawals en el período, las Expenses, el Profit y el Cash.
7. **Se lee de arriba abajo en el teléfono**: a 320 px y a 246 px (texto al 130 %), con un nombre de producto de 60 caracteres y cifras de nueve dígitos, el dueño puede cambiar de mes y leer cada sección sin desplazarse de costado.
8. **Nada se pierde en el teléfono**: cada cifra de cada fila de tabla aparece en su tarjeta con su etiqueta del Copy module y en el mismo orden, y el selector de mes es el primer control del contenido, después del encabezado con el avatar "Settings", el segmento Home | Analysis y la tarjeta Expenses.
9. **La computadora cambia solo donde se pidió**: fuera de la cabecera del mes (que desde la parte 1 de GH-879 suma sus tres líneas) y de las tablas de semanas y de meses (que desde la parte 2 de GH-879 suman sus columnas), la captura de `AnalisisCompu` sale igual que antes de las tarjetas del teléfono, y el segmento, el avatar y la tarjeta Expenses no se dibujan en una computadora.
10. **Se lee de un vistazo**: en el teléfono cada cifra principal entra en una línea, ningún texto mide menos de 12 px y cada zona de toque, las flechas del mes, el segmento y las acciones de la tarjeta Expenses incluidas, mide al menos 44×44.
11. **Nada cambia para un negocio existente** (GH-318, parte de Withdrawal reasons): ve las mismas cifras en cada fila, cabecera y línea desde el First record; la única diferencia visible es que "Promotion" ahora dice "Marketing".
12. **Se llega sin More** (GH-651): en el teléfono, Analysis se abre en 1 toque desde Home con el segmento Home | Analysis, y Expenses y su formulario se abren desde la tarjeta Expenses de Analysis.
13. **El segmento nombra sus vistas** (#733): en el teléfono, las opciones del segmento de Analysis dicen "Home" y "Analysis", en pantalla y en su nombre accesible; ninguna dice "Today", y "Home" vuelve a Home en 1 toque.
14. **El mismo encabezado que Home** (parte 2 de GH-723): en el teléfono, Analysis muestra la misma línea de fecha (el hoy del Business, nunca el mes que se lee), el mismo avatar y el mismo segmento, en el mismo lugar que Home, sin título visible y con un solo h1, oculto a la vista. Están en todos los estados de Analysis. En la computadora solo se ve el h1 "Analysis", como antes.
15. **La parte de cada Expense category** (parte 1 de GH-1233):
    - En `/analysis`, cada Expense category de `month_expenses` y de `since_first_record_expenses` lleva `share`: el porcentaje entero de su total sobre la suma de los totales de todas las Expense categories de esa misma lista, sin las Purchases, redondeado la mitad hacia arriba.
    - Es el mismo con Money scale 0 o 2.
    - Un período sin Expenses no lista ninguna Expense category, así que no hay ninguna parte para leer.
    - Ninguna cifra existente de `/panel` ni de `/analysis` cambia, y ninguna pantalla cambia.
16. **Todo lo de Home, en Analysis** (parte 5 de GH-497, Dibujo 9): para la misma semana y el mismo mes, cada cifra que muestran Week y Month de Home está en `GET /analysis` con exactamente el mismo valor, porque sale del mismo cálculo `totals_between`, nunca de una copia. El vendedor nunca necesita volver a Home por una cifra de período. What you have left está completa en la API: cada Product sin archivar, con su Stock, su Stock status y sus Days left. Ninguna cifra ni nombre nuevo revela nada de otro negocio.
17. **El mes de un vistazo** (parte 1 de GH-879):
    - En el teléfono, el vendedor lee en la única pantalla de Analysis las ventas, el Average sale, las Purchases y el Cash de un mes, sin abrir otra. El orden es el mismo en la computadora, con el Cash al final.
    - Cada una de esas cifras es exactamente la que responde la API para ese mes. Para el mes en curso, las Purchases y el Cash coinciden con Month de Home. El Average sale no tiene equivalente en Home, así que no se compara con Home.
    - Un mes sin ventas dice "No sales" y nunca muestra $0 como promedio. Un Cash negativo conserva su signo menos, y ningún estado depende solo del color.
18. **Cada fila, completa** (parte 2 de GH-879):
    - Cada fila de semana y de mes muestra, en este orden: Average sale, Sold, You gave away, Cost of goods sold, Stock shortfall cuando el período lo tiene, cada Withdrawal reason, Expenses, Purchases, Profit y Cash. Las ventas siguen siendo el titular de cada tarjeta. Sold y You gave away son dos cifras, nunca una sola línea. Unas Purchases de $0 se muestran como "$ 0", porque son un monto real.
    - Nada se esconde ni se junta. En el teléfono, a 320 px y a 246 px y con cifras de nueve dígitos, las líneas Average sale, Purchases y Cash no se parten, conservan su "$" y su signo menos, y la pantalla no se desplaza de costado. En una ventana de computadora angosta, la tabla se desplaza de costado y la columna del período queda a la vista.
    - Un período sin ventas dice "No sales" en el Average sale, nunca $0. Una cifra de costo toda pendiente muestra solo "N g without cost"; una con parte pendiente, su monto más "and N g without cost". Lo negativo conserva el signo menos, y nada depende solo del color.
    - Cada cifra es exactamente la que responde la API, y la pantalla no calcula nada. Las filas dicen "You gave away"; las tarjetas de producto y la cabecera del mes conservan "given away". Las dos redacciones son a propósito.
19. **Marcas por Unit** (parte 1 de GH-1487):
    - Un negocio de gramos ve la misma pantalla de Analysis que antes: mismas marcas, mismas cifras y misma redacción ("and N g without cost"). El e2e pasa sin editarse y ningún fixture cambia.
    - Una cantidad pendiente de una Unit que no es gramos aparece con la abreviatura y los decimales de su propia Unit (por ejemplo "1,25 kg"). Nunca se suman Units distintas y nunca se muestra como gramos por defecto. Hasta GH-1483 la API mandaba una sola cantidad por cifra, así que este caso se probó en los armadores, nunca en un fixture; desde GH-1483 la respuesta de la API también lo trae (criterio 21).
    - Una cantidad pendiente ilegible o menor que 0 muestra, para toda la pantalla, "Something went wrong. Try again.". Nunca muestra "You're offline", "$ 0", una marca "without cost" inventada ni el valor malo.
20. **Lo regalado, en plata** (parte 2 de GH-1438, decisión del dueño del 2026-12-13):
    - El "You gave away" de una fila de semana o de mes es igual al "You gave away" de Home para el mismo período, y el "given away" de la cabecera del mes es igual al de la fila de ese mes. El vendedor nunca ve dos cifras para los mismos Gifts.
    - Un período sin Gifts muestra el cero del Money format ("$ 0"), y uno cuyos Gifts salieron solo de Lots de $0 también, sin marca, porque ese costo se conoce.
    - La cifra nunca muestra una Unit ni una cantidad propia; las Units aparecen solo dentro de la marca "without cost".
    - Un costo pendiente nunca se muestra como $0.
21. **Lo pendiente por Unit, desde el servidor** (GH-1483):
    - Un negocio con Products en Units distintas (por ejemplo gramos y unidades) lee en la respuesta una entrada pendiente por Unit para el Profit, el Average margin, el Cost of goods sold y el Stock shortfall de cada fila y de la cabecera, la línea de cada Withdrawal reason y el `month_profit` de `/panel`. Dos Units nunca se suman.
    - El Margin y el costo propios de un Product llevan `unit` al lado de su cantidad pendiente, así que una cantidad pendiente siempre viene con la Unit en que se cuenta.
    - Un negocio de gramos ve exactamente las mismas cifras y la misma marca "and N g without cost" que antes; sin nada pendiente, no hay marca.
    - Una entrada ilegible, menor que 0 o con una Unit que no es una de las siete, o un `unit` así al lado del Margin o el costo de un Product, hace fallar toda la lectura de Analysis o de Home; nadie ve una cifra a medias.
    - Ninguna cifra que suma varios Products lee ni escribe la vieja `pending_quantity` única, y ni `legacy_total.py` ni `legacyPendingByUnit` existen. Nada de lo que ve el vendedor cambia.

# Análisis

Dónde un negocio gana y pierde plata, a lo largo de los períodos y hasta cada producto:

- el Margin por producto de un mes elegido, con el Average sale, las Purchases, el Cash y el Gift cost del mes en su cabecera;
- las ventas, el Average sale, la cantidad vendida, el Gift cost, el Cost of goods sold, el Stock shortfall, las Expenses, las Purchases, el Profit y el Cash de las últimas 8 semanas y los últimos 12 meses;
- el patrón por día de la semana;
- los totales desde el First record;
- las Expenses por Expense category, cada una con su parte de las Expenses.

Desde la parte 5 de GH-497, la API de Analysis también lleva cada cifra de Week y Month de Home y la lista What you have left (ver "Lo que sumó el Dibujo 9"). Es de solo lectura y lo ve solo su negocio (ADR-0004).

Cada cifra que comparte con Resultados (#7) sale del cálculo de #7. El Cost of goods sold, el Gift cost, el Stock shortfall y el costo de los Stock withdrawals por Withdrawal reason siguen a los Lots como están hoy (ADR-0009, ADR-0010). Lee ventas, stock (Stock entries, Stock withdrawals y la lista de Withdrawal reasons), Payments y Expenses.

Se llega con el segmento Home | Analysis de Home en el teléfono y desde la barra lateral en la computadora (navigation.md). En el teléfono, además, es el lugar desde donde se llega a Expenses y al formulario de la Expense, por su tarjeta Expenses.

## Comportamiento

### Ventanas

- **Mes elegido**: abre en el mes en curso en hora argentina y se mueve de a un mes, como en Expenses. Va desde el mes del First record del negocio hasta el mes en curso. No hay rango a medida (no hay Dates).
- **Últimas 8 semanas**: semanas de lunes a domingo en hora argentina, la actual incluida, como en Sales.
- **Últimos 12 meses**: meses calendario, el actual incluido.
- **Desde el First record**: desde el registro más antiguo del negocio en la app (su venta, Stock entry, Stock withdrawal, Payment o Expense más antiguos) hasta hoy. Un Stock withdrawal con fecha anterior a todos los demás registros arranca la historia, así que su costo nunca queda afuera. La historia de la planilla es tarea del Spreadsheet import (#11).
- **Historia escasa**:
  - las semanas y los meses anteriores al First record no aparecen, sin filas de relleno;
  - dentro de la historia, una semana o un mes sin actividad muestran $0;
  - un negocio que todavía no tiene ningún registro de ninguno de los cinco tipos muestra una línea fija que dice que todavía no hay nada para analizar, y ninguna cifra.

### Definiciones compartidas (idénticas a Resultados #7)

- **Ventas** en las filas de semana, de mes y del total histórico: los totales de las ventas, envío incluido, pagadas o no, cada una en su propia fecha, como en Sales y Resultados. Los Stock withdrawals nunca son ventas.
- **Cost of goods sold, Expenses y Cash**: las definiciones de CONTEXT.md, leídas a través del cálculo de Resultados (#7), nunca de uno paralelo.
  - El Cost of goods sold es lo que cuestan los gramos de las Sale lines del período (Gifts incluidos), sacado de sus Lots como están hoy. Nunca incluye un Adjustment negativo ni un Stock withdrawal.
  - El Cash es Payments (On-the-spot payments y posteriores) en sus fechas − Expenses − Purchases en sus fechas.
- **Gift cost** (parte 2 de GH-1438): lo que costaron los Gifts con fecha en el período, de sus Lots como están hoy, del más viejo al más nuevo, tal como lo define CONTEXT.md y lo calcula Resultados (#7) para el `gift_cost` de `/panel`, nunca un cálculo paralelo. Es una parte del Cost of goods sold, nunca un segundo descuento del Profit. Cada Gift cuenta en el período de su propia fecha, y los Gifts de un Archived product siguen contando en su período. Un Gift de un Lot de $0 cuesta $0 y no está pendiente.
- **Stock shortfall**: el costo de los gramos que sacan los Adjustments negativos del período, en la fecha del Adjustment, de sus Lots como están hoy, del más viejo al más nuevo, con la misma asignación que las Sale lines. Una parte que queda más allá de todos los Lots está pendiente, y la cifra lleva su propio "and N g without cost". Nunca incluye un Stock withdrawal y nunca entra en el Cost of goods sold.
- **Costo de cada Withdrawal reason** (una línea con el nombre del Withdrawal reason, por ejemplo "Marketing" u "Own use"):
  - Es el costo de los gramos que sacan los Stock withdrawals del período con ese Withdrawal reason, en la fecha del Stock withdrawal, de sus Lots como están hoy, del más viejo al más nuevo, con la misma asignación.
  - Una parte que queda más allá de todos los Lots está pendiente. Cada cifra lleva su propio "and N g without cost", que cuenta solo los gramos pendientes de su propio Withdrawal reason.
  - Las líneas siguen el orden de la lista de Withdrawal reasons del negocio. El nombre es el actual del Withdrawal reason, también en los períodos pasados.
  - Un Withdrawal reason sin Stock withdrawals en la ventana no tiene línea.
- **Ventas de gramos con costo**: por Sale line, total de la línea × gramos con costo ÷ gramos de la línea, redondeado al peso con mitad hacia arriba. Una línea con todo su costo cuenta su total entero, una línea toda pendiente $0 y un Gift $0.
- **Profit**: ventas − Cost of goods sold − Stock shortfall − el costo de cada Withdrawal reason − Expenses.
  - Cuando parte de su costo está pendiente, el Profit se calcula sobre la parte con costo, dejando afuera las ventas de los gramos pendientes: ventas − (ventas sin envío − ventas de gramos con costo) − Cost of goods sold con costo − Stock shortfall con costo − el costo con costo de cada Withdrawal reason − Expenses.
  - Lleva "and N g without cost", donde N suma cada gramo pendiente que tiene detrás: gramos vendidos o regalados, gramos sacados por Adjustments negativos y gramos retirados con cualquier Withdrawal reason, cada uno contado en el período de su propia fecha. Desde la parte 1 de GH-1487, la marca muestra la cantidad pendiente de cada Unit en su propia Unit, sin sumar nunca Units distintas (ver "Marcas de pendiente por Unit"); un negocio de gramos lee la misma marca de siempre. Desde GH-1483 la API ya manda esa cantidad por Unit.
  - Ejemplo: una semana que vendió 4 g todavía sin costo, cuyo conteo sacó 2 g todavía sin costo y que retiró 1 g con el Withdrawal reason Marketing todavía sin costo muestra el Profit con "and 7 g without cost", su Stock shortfall como "2 g without cost" y su Marketing como "1 g without cost".
  - La cifra de ventas que se muestra al lado sigue siendo la venta completa.
- **Las cantidades pendientes** nunca se costean en $0 en ningún lado. Cada cifra que tocan lleva su marca "without cost", que cuenta solo las cantidades que esa cifra tiene detrás, cada Unit en su propia Unit.
- **Una cifra de costo toda pendiente**:
  - Cuando todos los gramos detrás del Cost of goods sold, del Gift cost, del Stock shortfall o de la línea de un Withdrawal reason están pendientes, la cifra muestra solo sus cantidades pendientes en palabras (por ejemplo "2 g without cost"), nunca "$ 0" y nunca "$ 0 and N g without cost". La redacción exacta la decide diseño.
  - Vale en todo Analysis donde aparezca la cifra: las filas de semana y de mes, la cabecera del mes y las líneas desde el First record.
  - Una cifra con parte pendiente muestra su monto con costo más "and N g without cost".
  - La línea nunca se oculta porque su costo esté pendiente.
  - El Profit, los Margins, los Margin percentages y el Average margin siguen sus propias reglas.
  - La API dice si una cifra está toda pendiente, una vez por cifra; el front solo le da formato.
  - Con varias Units, una cifra está toda pendiente solo cuando se vendió, regaló o sacó algo y todo eso, en cada Unit, está pendiente. Una cifra pendiente en una Unit y con costo en otra muestra su monto con costo más la marca de la Unit que sigue pendiente. Lo decide el dominio; la forma por Unit de la API (GH-1483) no agrega ninguna regla.
- **Porcentajes**: toda parte en porcentaje entero (la parte de cada Expense category y cualquier parte posterior) la calcula solo `app.shared.rounding.percent`.
  - Se calcula sobre los enteros guardados del dominio y nunca sobre un Decimal, con redondeo de mitad hacia arriba, floor(x + 1/2), en los dos signos.
  - Da nulo cuando la base es 0.
  - No se agrega ningún otro código de porcentaje con mitad hacia arriba (ADR-0020, ADR-0058).

### Lo pendiente en la respuesta de la API (GH-1483)

- **Qué cifras**: cada cifra que suma cantidades de varios Products y que antes mandaba una sola `pending_quantity` (la que armaba el puente `legacy_total`) manda ahora `pending_quantity_by_unit: [{unit, quantity}]`, armada desde `QuantityByUnit`:
  - el Cost of goods sold y el Stock shortfall de cada fila de semana, de mes y de la cabecera del mes (las líneas de costo de Analysis);
  - la línea de cada Withdrawal reason, en Analysis y en Today, Week y Month de `/panel`;
  - el Profit de las filas y desde el First record, y el `month_profit` del bloque `today` de `/panel`;
  - el Average margin del mes elegido.
- **Un Product**: el costo y el Margin propios de un Product se cuentan en su única Unit, así que conservan una sola cantidad pendiente, `pending_quantity`, y llevan al lado su `unit`. El Average margin y el Margin de un Product dejan de compartir una sola forma en la API: el primero lleva una lista y el segundo una cifra con su `unit`.
- **Lo que no cambia**: el Gift cost conserva su forma, porque nunca pasó por el puente (en `/analysis` ya lleva su lista por Unit, `pending_by_unit`, y en `/panel` no lleva ninguna cantidad, solo sus marcas). Ninguna cifra gana una cantidad pendiente que antes no mandaba: el `shortfall` y el `cost_of_goods` de `/panel` siguen solo con sus marcas. El costo de una Sale line (`LineCostOut`) sigue exactamente igual, sin `unit`.
- **Sin nada pendiente**: la lista es `[]`. Nunca falta y nunca tiene una entrada en 0; una Unit sin nada pendiente no aparece. Un `month_profit` sin nada registrado es `{amount: 0, pending_quantity_by_unit: []}`.
- **Solo gramos**: una sola entrada, `[{unit: "gram", quantity}]`, y la pantalla lee la misma marca "and N g without cost" que antes.
- **Orden**: estable e igual en cada lectura, el que da `QuantityByUnit`, que es el que Analysis ya usa para mostrar la marca por Unit; nunca por tamaño de la cantidad.
- **Sin campo viejo**: `pending_quantity` se saca de cada cifra que suma varios Products en el mismo cambio, sin ningún período en que convivan las dos formas ni aviso de retiro: la instalación corre local y solo la app lee estos datos. Ninguna respuesta lleva las dos formas. Es un cambio de la respuesta que se declara en el PR con una línea `Breaking-API:` (ADR-0066).
- **Lo que sigue**: los pins, el snapshot de OpenAPI, los fixtures del front (solo la forma, siguen en gramos) y `scripts/design/capture_muestra.py` siguen la forma nueva. El negocio de muestra sigue en gramos, así que las Screen images y las Design captures no cambian.

### Marcas de pendiente por Unit (parte 1 de GH-1487)

- **De dónde salen**: `readAnalysis(month)` lee la respuesta de `/analysis` y la entrega como `AnalysisView` mediante `toAnalysisView` de `web/src/api/analysis.ts`. Desde GH-1483 cada cifra que suma varios Products llega con su `pending_quantity_by_unit`, y la lectura la pasa a una lista por Unit (`PendingByUnit`) leyendo cada entrada; el puente `legacyPendingByUnit` ya no existe. Las líneas de costo llegan como `RowCostView` y `ReasonCostView` (`toReasonCostView`). El Average margin del mes llega como `AverageMarginView` (monto, porcentaje y `pending_by_unit`), porque abarca varias Units; el Margin y el costo de cada Product siguen con una sola cantidad en la Unit del Product, que la API manda al lado como `unit`. Ningún módulo de pantalla de Analysis (`analisisCost.ts`, `analisisCards.ts`, `AnalisisTablas.tsx`, `AnalisisTarjetas.tsx`, `Analisis.tsx`, `analisis/CostLines.tsx`, `analisis/NoBestWeekLine.tsx`) importa un tipo de la API (`Analysis`, `ReasonCost`, `RowCost`); desde la parte 2 de GH-1487, ningún otro módulo de pantalla que no sea de prueba importa `Analysis` ni `ReasonCost` (ver Home).
- **Un solo armador**: cada marca de Analysis sale de `pendingMark`, `noCostMark` o `productPendingMark` de `web/src/screens/analisis/pendingSuffix.ts`. `amountParts` recibe una `PendingByUnit` (una lista vacía cuando no hay nada pendiente), `rowCostParts` da `noCostMark` cuando `all_pending`, `reasonCostParts` da `noCostMark` cuando el monto es nulo, y el costo y el Margin de un Product usan `productPendingMark`. Desde la parte 2 de GH-1438, el Gift cost de una fila y de la cabecera del mes usa el mismo armador que las demás cifras de costo de una fila.
- **Varias Units**: la marca lista la cantidad pendiente de cada Unit en su propia Unit, con su abreviatura y sus decimales tal como los da `formatQuantityByUnit`, separadas por " · " (por ejemplo "and 1,5 kg · 3 u without cost"). Nunca se suman Units distintas. Una entrada en 0 se deja afuera, y cuando todas están en 0 no hay marca.
- **Cifra toda pendiente**: usa la forma sin "and" adelante ("1,5 kg · 3 u without cost"), nunca "$ 0".
- **Solo gramos**: se lee exactamente como antes ("and 12,5 g without cost").
- **Un Product**: su marca es una sola cantidad, en la Unit del Product, y no hay marca para 0.
- **Average margin**: lleva su marca solo cuando `pending_by_unit` tiene alguna entrada con cantidad distinta de 0 (es decir, cuando `pendingMark` no da vacío); la línea se muestra cuando tiene porcentaje o marca, y fuera de eso sigue sus propias reglas. El Profit desde el First record usa la misma marca por Unit.
- **Unit faltante o cantidad sin formato**: un `null` de `formatQuantityByUnit` hace fallar el armado, nunca se muestra como un texto vacío.
- **Cantidad pendiente ilegible**: una cantidad que `hundredthsOfWire` no puede leer, o menor que 0, rechaza toda la lectura de Analysis con el `Error` común de `assertPendingReadable`, que nombra la regla y no lleva ningún dato. Desde GH-1483 lo mismo pasa con una entrada de la lista cuya Unit no es una de las siete, y con un `unit` así al lado del Margin o el costo de un Product: una sola entrada mala alcanza. Nunca es un `NetworkError` ni un `ApiError`. Analysis muestra su error genérico existente ("Something went wrong. Try again.", `common:genericError`) en vez del mes, nunca el Offline notice, nunca un mes a medias, "$ 0" ni una marca armada con el dato malo. Una cifra con un hueco escondido se leería como completa, y eso es peor que un error honesto. Desde la parte 2 de GH-1438 la regla cubre también la cantidad pendiente del Gift cost.
- **Cifra toda pendiente sin cantidad pendiente**: una línea de costo marcada como toda pendiente (`all_pending`, o la línea de un Withdrawal reason con monto nulo) cuya cantidad pendiente es 0 (desde GH-1483, cuya lista está vacía) también rechaza toda la lectura, con un `Error` común que nombra la regla y no lleva datos, y muestra el mismo error genérico. El backend ya rechaza ese caso, así que con datos reales nunca ocurre; así, después de una lectura exitosa ningún armador puede fallar y la lectura es el único lugar donde una cifra mala se vuelve el error genérico.
- **Sin reintentos silenciosos**: el error aparece de inmediato. La salida es irse de Analysis y volver (3 toques), lo que vuelve a leer el mes en curso; el estado de error no tiene control de reintento ni selector de mes, y la tarjeta Expenses, que está fuera de la lectura y no lleva marcas, sigue arriba del aviso.
- **Lo que hoy llega**: desde GH-1483 la API manda lo pendiente de cada cifra que suma varios Products como una lista por Unit (ver "Lo pendiente en la respuesta de la API"). Un negocio de gramos recibe una sola entrada en gramos y ve las mismas marcas que antes; un negocio con varias Units recibe una entrada por Unit.
- **Home** (parte 2 de GH-1487): la lectura del Panel (`getPanel`, mediante `toPanelView`) pasa las líneas de Withdrawal reason de cada período por el mismo `toReasonCostView`, así que Home usa el mismo `reasonCostParts` por Unit y el mismo rechazo de toda la lectura ante una cantidad pendiente ilegible (results.md). El puente `legacyReasonCostParts`, el viejo `pendingSuffix(grams)` y la entrada de `analisisCost.ts` en `copyImports.json` ya no existen. Desde GH-1483 Home lee también la lista por Unit directamente, sin `legacyPendingByUnit`, y ningún texto de Home cambia.
- **El candado**: `web/src/architecture/pendingMarkBuilder.test.ts` lee con el parser de TypeScript cada `.ts`/`.tsx` que no es de prueba bajo `src/screens/`, sin lista de excepciones, y falla ante la `pending_quantity` o la `pending_quantity_by_unit` crudas de la API (la lista `pending_by_unit` de la vista es de las pantallas y pasa), ante `ANALYSIS_TEXT.pendingSuffix`, `ANALYSIS_TEXT.noCostAlone` o los identificadores `pendingSuffix` / `noCostAlone` fuera de `src/screens/analisis/pendingSuffix.ts` (salvo en una ruta de import), y ante un import desde `api/` de `ReasonCost`, `PanelPeriod`, `PanelPeriods`, `PanelAnswer` o `Analysis`. Así, un solo módulo de pantalla arma el texto "without cost", y ningún módulo de pantalla lee una cantidad pendiente cruda de la API.

### El mes elegido, por producto

- **Filas**: solo los productos vendidos o regalados ese mes. Un producto que ese mes solo tuvo Stock withdrawals no tiene fila.
- **Ventas sin envío**: la suma de los totales guardados de las Sale lines del producto ese mes. Un Gift cuenta $0 y un Special price su total tipeado.
- **Participación en el mes**: sus ventas sin envío sobre las ventas sin envío del mes. No se muestra cuando las ventas sin envío del mes son $0.
- **Gramos**: gramos vendidos y gramos regalados, como dos cifras. Esto describe las filas de Product de `/analysis` (`month.products[*]`), que conservan `quantity_sold`, `quantity_gifted` y `unit`; la regla de lo vendido por Unit está en `docs/product/sold-quantity.md`. Un Adjustment negativo y un Stock withdrawal no son ninguna de las dos, y quedan afuera de los gramos, el costo y el Margin de todo producto. Los gramos regalados de un producto conservan la redacción "given away" (`ANALYSIS_TEXT.regalados`), distinta a propósito del "You gave away" de las filas de semana y de mes, y siguen siendo una cantidad: la parte 2 de GH-1438 no los toca.
- **Cost of goods sold**: lo que cuestan sus gramos vendidos y regalados, de sus Lots como están hoy, con la marca de pendiente cuando corresponde.
- **Margin**: ventas de gramos con costo − Cost of goods sold con costo, en pesos; puede ser negativo. Sin gramos pendientes, las ventas de gramos con costo son iguales a las ventas sin envío.
- **Margin percentage**: el Margin sobre las ventas de gramos con costo del producto. No se muestra cuando estas son $0 (solo regalado, o con todos los gramos pendientes).
- **Cantidades pendientes**: el Margin y el Margin percentage llevan su marca "without cost" (`productPendingMark`, en la Unit del producto), que cuenta solo las cantidades pendientes vendidas y regaladas de ese producto. Desde GH-1483 la API manda esa Unit al lado de la cantidad pendiente del costo y del Margin del producto (`unit`). Ejemplo: 10 g vendidos a $10.000, 6 g de una Purchase de $3.000 y 4 g pendientes, muestran ventas $10.000, Margin $3.000 "and 4 g without cost" y 50%.
- **Orden**: por Margin en pesos, de mayor a menor. Un Margin marcado se ordena por la cifra que muestra y conserva su marca.
- **Cabecera del mes**, en este orden:
  - las ventas (envío incluido), la Sold del mes por Unit (la misma que las tarjetas, ver `docs/product/sold-quantity.md`), el Gift cost del mes con la redacción "given away" (que no cambia) y el Average margin. Desde la parte 2 de GH-1438, "given away" muestra el Gift cost del mes como una cifra de plata, la misma que el "You gave away" de la fila de ese mes, nunca una cantidad (ver "Lo regalado, en plata"). Su marca de pendiente nunca va dentro de la línea: va en su propia línea, justo debajo de toda la línea de la cabecera (Decisión 1 del humano en GH-1438, Design 1: A);
  - el Average margin es el Margin total del mes sobre sus ventas de gramos con costo. Se marca cuando algún producto tiene una cantidad pendiente distinta de 0 en cualquier Unit (contando solo lo vendido y regalado), y no tiene porcentaje cuando esas ventas son $0;
  - desde la parte 1 de GH-879, después de la línea del Average margin y antes de todo lo que dibuja `WithdrawalLines`, tres líneas de etiqueta y cifra en este orden, igual en el teléfono y en la computadora (ver "El Average sale, las Purchases y el Cash del mes"):
    1. "Average sale";
    2. "Purchases";
    3. "Cash", siempre la última;
  - "Stock shortfall $ X" cuando el mes tiene algún Stock shortfall, con su propia marca de pendiente, o solo sus cantidades pendientes cuando está todo pendiente. Es la misma cifra, y se lee igual, que la de la fila del mes y la del Month de Home;
  - "<motivo> $ X" para cada Withdrawal reason con un Stock withdrawal en el mes (por ejemplo "Marketing $ X" u "Own use $ X"), en el orden de la lista del negocio, cada una con su propia marca de pendiente (o solo sus cantidades pendientes cuando está todo pendiente), aparte del Stock shortfall;
  - la pantalla aclara que la tabla de productos suma las ventas del mes menos el envío;
  - la cabecera no lleva un total de Cost of goods sold ni una línea de Profit.
- **Un mes sin ventas ni Gifts**:
  - totales en $0, sin filas de producto y con una línea fija que dice que ese mes no se vendió nada;
  - se siguen mostrando las tres líneas del Average sale, las Purchases y el Cash: el Average sale dice "No sales", las Purchases muestran su cifra ("$ 0" si no hubo) y el Cash muestra su cifra con su signo;
  - su "given away" muestra "$ 0";
  - su Stock shortfall y las líneas de sus Withdrawal reasons se siguen mostrando cuando los tiene.

### El Average sale, las Purchases y el Cash del mes (parte 1 de GH-879)

- **De dónde salen**: de `month.average_sale`, `month.purchases` y `month.cash` de `GET /analysis` (ver "Lo que sumó el Dibujo 9"). La pantalla muestra cada cifra tal como la responde la API: ningún módulo de `web/src/screens/` suma, resta, cuenta ni vuelve a calcular ninguna, y ninguno lee la cantidad de una fila.
- **Siempre las tres**: cada mes muestra las tres líneas, también uno sin ventas ni Gifts. La cabecera tiene la misma forma todos los meses.
- **Average sale**: la etiqueta "Average sale" seguida de la cifra. Cuando la API responde `null` (un mes sin Sales), la etiqueta seguida de "No sales" (clave `analysisNoSales` de `emptyStates.ts`). Nunca muestra $0 y la línea nunca se oculta. "No sales" va en su propio elemento (`analisis__monto-vacio`), en texto común del mismo tamaño y la misma tinta que la etiqueta, solo con tokens: nunca como la marca de pendiente ni con el estilo de una cifra.
- **Purchases**: la etiqueta "Purchases" seguida de la cifra. Un mes sin Purchases muestra "$ 0". Es una línea distinta de la línea de Purchases "Kept apart, added in Stock" de la columna lateral, que no cambia. Nunca reutiliza `COMMON_TEXT.flowerPurchases`, que fija el nombre de un producto concreto (Assume nothing).
- **Cash**: la etiqueta simple "Cash" (`COMMON_TEXT.cash`), sin calificativo y sin clave nueva, seguida de la cifra. Es la última de las tres. Un Cash negativo conserva su signo menos. Es plata movida en el mes, nunca plata en mano.
- **Sin Profit**: la cabecera no lleva una línea de Profit. La API no tiene un Profit del mes, y mostrarlo es una tarea posterior. El ítem Profit (Ganancia) del dibujo queda afuera a propósito, por esta definición escrita.
- **Sin nota**: ninguna nota acompaña a estas líneas. Que las Purchases entran en el Cash y nunca en el Profit lo dice esta definición, no la pantalla.
- **Formato**: plata con el componente de dinero existente, en Tabular figures, con el Money format del negocio. Lo negativo se dice con el signo, nunca solo con el color. Color, tipografía y espacios salen solo de los tokens de diseño.
- **Textos permitidos**: "Average sale", "Purchases", "Cash" y "No sales", todos desde el Copy module. Ninguna clave existente se mueve, y `web/src/copy/inicio.ts` no cambia.
- **What you have left**: no se muestra en Analysis, por decisión del dueño. La API la sigue mandando y el front no la tipa.

### Semana por semana (últimas 8) y mes por mes (últimos 12)

- **Cada fila**: las ventas son su titular (la cifra principal de la tarjeta en el teléfono, la columna Sales en la computadora), y después vienen, en este orden (desde la parte 2 de GH-879):
  1. Average sale;
  2. cantidad vendida ("Sold");
  3. Gift cost ("You gave away"), en plata desde la parte 2 de GH-1438;
  4. Cost of goods sold, en todas las filas;
  5. Stock shortfall, solo cuando el período tiene un Adjustment negativo;
  6. una línea por cada Withdrawal reason con un Stock withdrawal en el período, en el orden de la lista del negocio;
  7. Expenses;
  8. Purchases;
  9. Profit;
  10. Cash.

  Es el orden propio de Analysis, y difiere a propósito del de Week y Month de Home (results.md), que pone los costos primero y lo regalado después de las Expenses. Sold y You gave away son dos cifras, nunca una sola línea. Los gramos retirados y ajustados nunca están en ninguna de las dos. La cifra única de gramos (`quantity`) y la cantidad regalada (`quantity_gifted`) ya no existen en una fila de semana, en una fila de mes ni en la cabecera del mes de la respuesta de `/analysis` (desde GH-1673), y ninguna pantalla las lee ni las muestra; `month.products[*]` conserva `quantity_sold`, `quantity_gifted` y `unit`; la regla de lo vendido por Unit está en `docs/product/sold-quantity.md`.
- **El Cost of goods sold** de una fila es el Cost of goods sold del período, también en los períodos pasados. Un período sin ventas muestra un $0 real. Nunca incluye un Stock shortfall ni un Stock withdrawal.
- **El Stock shortfall** de una fila es el Stock shortfall del período, una cifra aparte que nunca entra en el Cost of goods sold. Un período sin Adjustment negativo no tiene línea de Stock shortfall.
- **Cantidades pendientes en una fila**:
  - El Cost of goods sold, el Gift cost, el Stock shortfall y la línea de cada Withdrawal reason muestran cada uno su monto con costo más su propia marca "and N g without cost", o solo sus cantidades pendientes cuando están todas pendientes (ver Definiciones compartidas y "Marcas de pendiente por Unit").
  - N cuenta solo las cantidades que esa cifra tiene detrás, cada una en el período de su propia fecha y cada Unit en su propia Unit:
    - Cost of goods sold: gramos vendidos y regalados;
    - Gift cost: gramos regalados;
    - Stock shortfall: gramos sacados por Adjustments negativos;
    - la línea de un Withdrawal reason: gramos retirados con ese Withdrawal reason.
  - El Profit sigue su propia regla y su N total.
  - Ejemplo: una semana con 4 g vendidos, 2 g sacados por Adjustment y 1 g retirado con el Withdrawal reason Marketing, todos todavía sin costo, muestra:
    - Cost of goods sold "4 g without cost";
    - Stock shortfall "2 g without cost";
    - Marketing "1 g without cost";
    - Profit "and 7 g without cost".
- **Coincidencia con Home**: para la semana y el mes en curso, el Cost of goods sold, el Gift cost, el Stock shortfall y la línea de cada Withdrawal reason de la fila son iguales a los de Week y Month de Home. Cualquier diferencia es un defecto.
- **El Profit** incluye el Stock shortfall y el costo de cada Withdrawal reason, y lleva la marca de pendiente cuando corresponde.
- **Best week**: la de más ventas; si hay empate, la semana más reciente. Cuando las 8 semanas están en $0, no se marca ninguna. Los Stock withdrawals nunca la afectan.
- **Meses**: sin marca de "mejor".
- No se dibuja ningún gráfico, variación ni comparación entre períodos.

### Lo regalado, en plata (parte 2 de GH-1438)

Decisión del dueño del 2026-12-13: "You gave away" muestra el costo total de lo regalado en el período, como una sola cifra de plata en el Money format del Business, nunca una cantidad por Unit, con la misma regla que Home en GH-1472.

- **Dónde**: una sola cifra, en el mismo Money format, en los tres lugares donde se ve lo regalado de un período:
  - las tarjetas de semana y de mes del teléfono ("You gave away");
  - la columna "You gave away" de la computadora;
  - el "given away" de la cabecera del mes.
- **De dónde sale**: `GET /analysis` lleva el Gift cost de cada fila de semana, de cada fila de mes y de la cabecera del mes, con su monto, su cantidad pendiente por Unit y si está todo pendiente, igual que las demás cifras de costo. Sale del mismo cálculo `totals_between` que el `gift_cost` de `/panel`, nunca de uno paralelo ni de una copia. La pantalla solo le da formato con el componente de dinero y el armador de marcas existentes; ningún módulo de `web/src/screens/` lo calcula.
- **Qué cuenta**: cada Gift en el período de su propia fecha, costeado de sus Lots como están hoy, del más viejo al más nuevo; los Gifts de un Archived product siguen contando en su período, en Analysis y en Home. Es una parte del Cost of goods sold, nunca un segundo descuento del Profit.
- **Cero**: un período sin Gifts muestra el cero del Money format ("$ 0"). Un período cuyos Gifts salieron solo de Lots de $0 también muestra "$ 0", sin marca, porque ese costo se conoce.
- **Sin Unit propia**: la cifra nunca muestra una Unit ni una cantidad propia; las Units aparecen solo dentro de la marca "without cost".
- **Costo pendiente**:
  - con una parte pendiente, el monto con costo seguido de "and {cantidad por Unit} without cost", con la misma redacción y forma que el Profit en Analysis (`pendingMark`), por ejemplo "$ 1.200 and 1,5 kg · 3 u without cost";
  - cada Unit con su propia abreviatura, separadas por " · ", sin sumar nunca Units distintas;
  - sin nada pendiente, no hay marca;
  - todo pendiente, solo sus cantidades pendientes sin "and" (`noCostMark`, por ejemplo "1,5 kg · 3 u without cost"), nunca "$ 0".
- **Disposición**: la cifra de plata nunca se parte en dos líneas y conserva el tamaño, el peso y las Tabular figures de las cifras de plata vecinas. En el teléfono, la marca va en la línea de abajo de su cifra, dentro de la misma tarjeta, y nunca se corta (ver "Ajuste"); nada se desplaza de costado a 320 px ni a 246 px. La columna de la computadora sigue la misma regla, sin pulido dedicado.
- **En la cabecera del mes** (Decisión 1 del humano en GH-1438, Design 1: A), igual en el teléfono y en la computadora:
  - con cifra o en cero, la línea queda corta ("N sold · $ 1.200 given away · average margin", con la Sold escrita como en `docs/product/sold-quantity.md`), con la cifra de plata junto a su etiqueta;
  - con una parte pendiente, la marca va en su propia línea, justo debajo de toda la línea de la cabecera, con el estilo atenuado que Analysis ya usa para las marcas de pendiente, y queda asociada a la cifra con `aria-describedby`; nada se parte;
  - todo pendiente, la cifra de plata no se dibuja, la etiqueta "given away" queda y la marca `noCostMark` va en la misma línea de abajo, nunca "$ 0";
  - cuando el Average margin también está pendiente, su marca sigue dentro de la línea y la del Gift cost va debajo. Ningún dibujo aprobado fija ese orden; si hace falta otro, lo decide el dueño.
- **Lo que no cambia**: las tarjetas y filas de producto muestran su cantidad regalada ("given away"), en su propia Unit (ver `docs/product/sold-quantity.md`); Sold no cambia; Home y su propia nota de Pending cost no cambian. No se agrega ni se cambia ninguna clave del Copy module: las etiquetas "You gave away" y "given away" siguen igual.
- **Pruebas que se migran**: cada afirmación de una prueba o del e2e que ubicaba la cifra regalada de una fila o de la cabecera como gramos ("0 g") se reescribe en la misma tarea, y la cifra en gramos nunca vuelve, ni visible ni oculta (D-69509906).
- **Ante el dueño**: no se comparó con un dibujo aprobado de Analysis: ninguno contiene las tarjetas, la columna ni la cabecera con esta cifra, que el dueño aprueba por la regla del 2026-12-03, y la Design capture las informa como "not compared". Si un dibujo muestra otra cosa bajo "You gave away", lo decide el dueño.

### Las cifras del Dibujo 9 en las filas (parte 2 de GH-879)

- **De dónde salen**: de `average_sale`, `quantity_sold_by_unit` y `purchases` de cada fila de semana (`WeekOut`) y de mes (`MonthRowOut`) de `GET /analysis`, y desde la parte 2 de GH-1438 del Gift cost de la fila (ver "Lo regalado, en plata"). En el front, `AnalysisWeek` y `AnalysisMonthRow` no llevan `quantity`. La pantalla muestra cada cifra tal como la responde la API: ningún módulo de `web/src/screens/` suma, resta, cuenta ni vuelve a calcular ninguna, y ninguno lee la cantidad de una fila.
- **Un solo modelo de presentación**: `periodFigures(period, money)` de `web/src/screens/analisisCards.ts` da las partes de cada cifra de una fila en el orden de la fila, y `withNoSales(figures, noSales)` le pone las palabras "No sales" al Average sale cuando no tiene monto; la pantalla resuelve esa clave una sola vez y la pasa. Las tarjetas del teléfono (`periodRows`) y las tablas de la computadora (`TablaSemanas` y `TablaMeses` de `web/src/screens/AnalisisTablas.tsx`, celdas y subfila de costos) se dibujan desde ahí; las tablas solo ubican las celdas. El Cost of goods sold, el Stock shortfall y las líneas de los Withdrawal reasons salen de `rowCostParts` y `reasonCostParts` (desde la parte 1 de GH-1487, sobre `RowCostView` y `ReasonCostView`), así que el texto de costos de una semana es el mismo en la tarjeta del teléfono y en la subfila de la computadora.
- **Average sale**: la etiqueta "Average sale" seguida de la cifra. Cuando la API responde `null` (un período sin Sales), dice "No sales" (`analysisNoSales` de `emptyStates.ts`), igual que en la cabecera del mes: nunca $0, y la línea o la celda nunca se ocultan.
- **Sold**: la Sold de cada período por Unit, escrita solo por `SoldQuantity` con `zero="collapsed"` (regla en `docs/product/sold-quantity.md`): "1,5 kg · 3 u sold", "1.250 g sold". El texto de la tarjeta es el de la celda más " sold" (`COMMON_TEXT.soldSuffix`, dentro de la última cantidad en la tarjeta); la celda de la computadora no lleva el sufijo. Nunca se suma entre Units. El encabezado de esa columna en la computadora es "Sold" (`ANALYSIS_TEXT.vendido`), una clave propia: nunca se arma recortando ni pasando a mayúscula `COMMON_TEXT.soldSuffix`, ni se toma de `inicio.ts`. El encabezado del mes escribe su Sold igual (parte 2 de GH-1657, ver `docs/product/sold-quantity.md`, "Analysis: la cabecera del mes"). Las filas de Product escriben su cantidad vendida en su propia Unit (ver `docs/product/sold-quantity.md`, "Analysis: las filas y tarjetas de Product").
- **You gave away**: la etiqueta "You gave away" (`ANALYSIS_TEXT.regalaste`); la misma clave rotula la columna de la computadora. Desde la parte 2 de GH-1438 su cifra es el Gift cost del período, en plata (ver "Lo regalado, en plata"), nunca una cantidad.
- **Ceros**: un período sin cantidad vendida nunca queda en blanco: "0 g sold" ("0 g" en la celda) si el negocio tiene una sola Unit en `product_units`, y "0 sold" ("0") con varias o con ninguna; lo decide solo `SoldQuantity`, también en el encabezado del mes (ver `docs/product/sold-quantity.md`). Un período sin Gifts muestra "$ 0" en You gave away. El cero de una fila de Product va en su propia Unit ("0 kg", "0 u", "0 g"), nunca "0 g" fijo (ver `docs/product/sold-quantity.md`).
- **Purchases**: la etiqueta "Purchases" seguida de la cifra; un período sin Purchases muestra "$ 0", porque es un monto real.
- **Cash**: sigue siendo la última cifra de la fila, con su signo menos cuando es negativo.
- **Dos redacciones a propósito**: las filas de semana y de mes dicen "You gave away"; las tarjetas de producto y la cabecera del mes conservan "given away" (`ANALYSIS_TEXT.regalados`).
- **Columnas de la computadora**: Period · Sales · Average sale · Sold · You gave away · Expenses · Purchases · Profit · Cash, declaradas en una sola lista de columnas. La columna única de gramos se reemplaza por Sold y You gave away; ninguna cifra se saca ni se junta. El Cost of goods sold, el Stock shortfall y las líneas de los Withdrawal reasons siguen en su propia subfila `.analisis__fila-costos`, que ocupa las nueve columnas, con su texto, así que una persona lee la misma secuencia en las dos disposiciones.
- **Ventana angosta en la computadora**: la tabla tiene un ancho mínimo para que las nueve columnas no se aplasten, y su contenedor se desplaza de costado (CSS, solo tokens). Solo la columna Period (la etiqueta de la semana o del mes) queda fija, con un borde fino de los tokens (`--linea`) que la separa, nunca solo con color. El bloque de líneas de costo de la subfila también queda a la vista al desplazarse, mientras que la celda de la subfila no es fija. La tabla de productos del mes tiene su propio contenedor que se desplaza de costado, así que una cifra de nueve dígitos nunca ensancha la página.
- **Las marcas, donde están hoy**: esta parte no mueve ninguna marca ni agrega ninguna palabra.
  - La marca de Best week sigue en la celda del Profit, con sus palabras de siempre.
  - La semana actual se sigue distinguiendo en la computadora como hoy, por el sombreado de su fila. La celda fija de Period lleva el mismo fondo de su fila, con el mismo token (`--papel`, o `--superficie` en la semana actual), así que ninguna cifra se ve pasar por debajo al desplazarse y la semana actual conserva su sombreado en la columna que queda a la vista.
  - En el teléfono, la tarjeta de la semana actual sigue con su borde en el lado inicial.
- **Un período vacío**: ninguna celda queda en blanco, y ninguna columna ni fila desaparece.
- **Formato**: plata con el componente de dinero existente, en Tabular figures, con el Money format del negocio. Lo pendiente y lo negativo se dicen con palabras o con el signo menos, nunca solo con el color. Un Cash negativo se lee como lo escribe el Money format (por ejemplo "$ -100.000.000"). Color, tipografía y espacios salen solo de los tokens de diseño.
- **Textos permitidos**: reusa "Average sale", "Purchases" y "No sales" de la parte 1, y agrega exactamente dos claves: "You gave away" (`ANALYSIS_TEXT.regalaste`) y el encabezado de columna "Sold" (`ANALYSIS_TEXT.vendido`). Cada una va en `web/src/copy/analysis.ts` y en `web/src/copy/en.baseline.json`, la única copia de máquina de `ANALYSIS_TEXT`; no se crea ningún namespace de idioma nuevo, y el en-XA sale del inglés por el camino existente. `ANALYSIS_TEXT.regalaste` toma su valor por referencia de `INICIO_TEXT.regalaste` (el mismo "You gave away"), sin editar ese archivo. Ninguna clave existente se mueve, `web/src/copy/inicio.ts` no cambia y ninguna pantalla de Home cambia.
- **Supuesto conocido**: ya no queda ninguno en las filas de Product ni en la cifra Sold de las tarjetas, de la celda y del encabezado del mes: ninguna supone gramos (ver `docs/product/sold-quantity.md`).
- **Hallazgo conocido**: en la computadora, la semana actual se distingue solo por el color (el sombreado de su fila), desde antes de esta parte. Esta parte no lo cambia; darle una forma, como en el teléfono, es una tarea posterior.
- **Ante el dueño**: el PR adjunta la Design capture (teléfono y computadora, los dos temas), informa el cambio de las tablas de `AnalisisCompu` como buscado, lista que dos líneas de cantidad reemplazan a una, nombra las dos claves nuevas y nombra el hallazgo de la semana actual. No se comparó con el Dibujo 9 ni hay un dibujo aprobado de estas filas, celdas ni de la columna fija: si la captura difiere en algo que el dueño leería o haría distinto (el orden de las columnas, la columna fija, la redacción), lo decide el dueño, nunca quien implementa. La definición escrita y los ADRs ganan sobre el dibujo.

### Lo que sumó el Dibujo 9 (parte 5 de GH-497)

La Decisión 3 del humano, Dibujo 9, dice que Week y Month de Analysis conservan cada cifra que hoy muestran Week y Month de Home. La parte 5 de GH-497 lo entregó en `GET /analysis` y en estos docs. Las partes de GH-879 lo muestran en pantalla:

- Desde la parte 1, la cabecera del mes muestra su Average sale, sus Purchases y su Cash (ver "El Average sale, las Purchases y el Cash del mes").
- Desde la parte 2, las filas de semana y de mes muestran su Average sale, su cantidad vendida, lo regalado y sus Purchases (ver "Las cifras del Dibujo 9 en las filas"). Desde la parte 2 de GH-1438, lo regalado de las filas y de la cabecera es el Gift cost en plata, como en Home (ver "Lo regalado, en plata").
- What you have left no se muestra en Analysis, por decisión del dueño.

Lo que lleva la API:

- **Dónde**: cada fila de semana, cada fila de mes y la cabecera del mes, más una lista `stock` en la raíz de la respuesta. Las filas y la cabecera llevan `average_sale` (ausente como `null`), `quantity_sold_by_unit` y `purchases`, y desde la parte 2 de GH-1438 el Gift cost; ninguna fila de semana, fila de mes ni cabecera del mes lleva `quantity_sold`, `quantity_gifted` ni la `quantity` de la fila (desde GH-1673); `month.products[*]` conserva `quantity_sold`, `quantity_gifted` y `unit` (la regla de lo vendido por Unit está en `docs/product/sold-quantity.md`); la cabecera suma `cash`.
- **Las cifras que sumó el Dibujo 9**:
  - **Average sale**: el total de Sales del período, envío incluido, dividido por la cantidad de Sales (no de líneas), redondeado con mitad hacia arriba, tal como lo calcula el Panel (CONTEXT.md, Average sale). No está cuando el período no tiene Sales; nunca es 0.
  - **Cantidad vendida** y **cantidad regalada**: dos cifras aparte. Las filas de Product de `/analysis` (`month.products[*]`) las llevan como `quantity_sold` y `quantity_gifted`, junto a su `unit`; la API las llama "quantity sold" y "quantity gifted", no "grams", en línea con Assume nothing y la Unit planificada (ADR-0056). Las filas de semana, las filas de mes y la cabecera del mes ya no llevan ni la cifra única de gramos ni la cantidad regalada (desde GH-1673), y un período sin ventas lleva `quantity_sold_by_unit` vacía (la regla de lo vendido por Unit está en `docs/product/sold-quantity.md`).
  - **Gift cost** (parte 2 de GH-1438): lo que costaron los Gifts del período, la misma cifra que el `gift_cost` de `/panel`, con su monto, su cantidad pendiente por Unit y si está todo pendiente.
  - **Purchases**: el costo de las Purchases del período, cada una en su fecha. Nunca entra en las Expenses. Un período sin ninguna da un 0 real.
  - **Cash, solo en la cabecera del mes**: Payments − Expenses − Purchases del mes. Puede ser 0 o negativo y conserva su signo. Las filas ya tenían Cash y no se les agrega otro.
- **Mismo cálculo que Home**: cada cifra sale del mismo cálculo `totals_between` que el Panel, nunca de uno paralelo ni de una copia; el front nunca suma, cuenta ni ordena. Una semana pasada lleva lo que `totals_between` da para esa semana. Los días se cuentan exactamente como ya los cuenta Analysis.
- **What you have left**: una sola lista por respuesta, la misma de Home.
  - Es el Stock de hoy, en el hoy del negocio, no el del final del mes que se está viendo: no cambia con el mes elegido, y ninguna fila de semana ni de mes lleva su propio Stock.
  - Lleva cada Product sin archivar, por nombre, el mismo orden que Home (results.md), con su nombre, Stock, Stock status y Days left. Incluye los Products sin movimientos, los Hidden products y los Products sin precio.
  - Un Stock negativo se muestra, nunca se oculta.
  - Los Days left no están donde el glosario lo dice: Stock en cero o menos, o nada salido en los últimos 30 días.
  - Un Archived product nunca aparece.
- **Superposiciones**: nada de lo que Analysis ya informaba cambia. Una cifra que ya informaba con el mismo significado para el mismo período no se agrega de nuevo, y una prueba verifica que es igual a la de Home. Esas cifras son, en las filas, las ventas, la cantidad vendida por Unit (`quantity_sold_by_unit`, desde GH-1673; la regla de lo vendido por Unit está en `docs/product/sold-quantity.md`), el Cost of goods sold, el Stock shortfall, el costo de cada Withdrawal reason, las Expenses, el Profit y el Cash.

### Por día de la semana, desde el First record

- **Cada día de la semana, de lunes a domingo**: el total de ventas y la cantidad de ventas, según la fecha de cada venta en hora argentina. Los Stock withdrawals nunca cuentan.
- **Best weekday**: el de mayor total de ventas; si hay empate, el día que va antes en el orden de lunes a domingo. Cuando todos los días están en $0, no se marca ninguno.

### Desde el First record

- Ventas, Expenses, Profit y Cash, con las mismas definiciones que las filas de semana y de mes. El Profit lleva la misma marca por Unit (ver "Marcas de pendiente por Unit").
- Cuando los hay, se agregan "Stock shortfall $ X" y una línea "<motivo> $ X" por cada Withdrawal reason con Stock withdrawals, en el orden de la lista. Cada uno lleva su propia marca de pendiente, o solo sus cantidades pendientes cuando está todo pendiente.
- No hay total de Cost of goods sold.
- Se rotula como plata movida desde el First record, nunca como plata en mano: la app no tiene un monto inicial de Cash.

### Expenses por Expense category: el mes elegido y desde el First record

- Dos desgloses, cada uno con solo las Expense categories que tienen Expenses en su ventana, ordenadas por nombre como en Expenses, cada una con su total.
- **La parte de cada Expense category** (parte 1 de GH-1233): en la API de `/analysis`, cada Expense category de `month_expenses` y de `since_first_record_expenses` lleva `share`.
  - `share` es el porcentaje entero de su total sobre la suma de los totales de todas las Expense categories del mismo desglose. Las Purchases nunca entran en esa base.
  - Lo calcula `app.shared.rounding.percent` en `_expense_breakdown`, sobre los enteros guardados del dominio, con mitad hacia arriba. Por eso es el mismo con Money scale 0 o 2.
  - Es nulo solo cuando la base es 0. Hoy `/analysis` no puede dar ese caso: cada Expense category listada tiene al menos una Expense, y el dominio rechaza una Expense de monto 0.
  - Las partes no se normalizan. Cada una se redondea por su cuenta, así que un desglose puede sumar 99 o 101. Nunca se ajusta una Expense category para llegar a 100, ni en la API ni en la pantalla que la muestre después.
  - Un período sin Expenses no lista ninguna Expense category (`categories == []`), así que no hay ninguna parte para leer.
  - Todavía ninguna pantalla la muestra; la muestra una parte posterior de GH-1233.
- Las Purchases son siempre una línea propia en los dos, $0 incluido, con "Kept apart, added in Stock". Nunca se cuentan dentro de las Expenses.
- Los Stock withdrawals nunca son Expenses y nunca aparecen acá.
- Cómo se ubican los dos desgloses lo decide diseño.

### En pantalla (`Analisis`, `AnalisisCompu`)

![Analysis en el teléfono](../assets/screens/Analisis.webp)

- **Dónde**: en el teléfono, una Tab root a la que se llega con el segmento Home | Analysis de Home: muestra la barra con Home marcada como activa y su + (navigation.md). En la computadora, "Analysis" en la barra lateral, debajo del separador (navigation.md). More ya no existe (GH-651).
- **Encabezado del teléfono** (compartido con Home desde la parte 2 de GH-723, navigation.md): el mismo encabezado de Home, en el mismo lugar, dibujado por el layout de ruta `HomeLayout` arriba del contenido y fuera de su área de contenido. Es un `div`, no es fijo y se va con el scroll. En este orden:
  1. Una fila con la línea de fecha, un lugar vacío y el avatar "Settings" al final.
     - La línea de fecha es el hoy del Business como dd/mm, tomado del `me.today` de la Session, nunca el mes que se lee: ese lo nombra el selector de mes.
     - La línea de fecha nunca se parte en dos líneas, y se corta con puntos suspensivos antes de que el avatar se achique.
     - El lugar vacío ocupa el lugar que el dibujo le da a "Sumar gráfico" y no tiene link, botón, rol, texto ni elemento enfocable.
  2. El segmento Home | Analysis.
  3. El único h1 de la pantalla, "Analysis", oculto a la vista: solo lo leen los lectores de pantalla. No hay título visible.

  No espera las cifras: está en los estados cargando, error, vacío y con datos, así que siempre se puede volver a Home o abrir Settings, y el `aria-busy` sigue en el área de contenido.
- **El segmento Home | Analysis** (solo en el teléfono): dentro del encabezado, debajo de la fila de la fecha, el mismo control de navegación de Home.
  - Es un grupo con nombre accesible "Home view" de dos links de al menos 44 px, "Home" y "Analysis".
  - "Analysis" está elegido (`aria-current="page"` y peso, nunca solo color). "Home" vuelve a Home.
  - Ninguna opción dice "Today" (#733).
- **La tarjeta Expenses** (solo en el teléfono): debajo del segmento y antes de las cifras, con el título "Expenses" y dos acciones de al menos 44 px cada una (expenses.md):
  - "Record expense" abre el formulario de la Expense con la fecha de hoy;
  - "See expenses" abre Expenses.

  No espera las cifras: está en los estados cargando, error, vacío y con datos. Es solo una entrada; no muestra ninguna cifra.
- **Computadora**: la disposición de `AnalisisCompu`, con las tres secciones como tablas, y arriba solo el h1 visible "Analysis", sin nombre del Business.
  - Desde la parte 1 de GH-879, la cabecera del mes suma sus tres líneas (Average sale, Purchases, Cash) en el mismo orden que en el teléfono.
  - Desde la parte 2 de GH-879, las tablas de semanas y de meses tienen las columnas Period · Sales · Average sale · Sold · You gave away · Expenses · Purchases · Profit · Cash y se desplazan de costado en una ventana angosta, con la columna Period fija (ver "Las cifras del Dibujo 9 en las filas").
  - Desde la parte 2 de GH-1438, la columna You gave away y el "given away" de la cabecera muestran el Gift cost en plata (ver "Lo regalado, en plata").
  - Fuera de la cabecera del mes y de las tablas de semanas y de meses, la disposición de la computadora no cambia.
  - La disposición del teléfono nunca la cambia, y la línea de fecha, el segmento, el avatar y la tarjeta Expenses no se dibujan.
- **Filas de semana y de mes**: en el teléfono son tarjetas (ver En el teléfono). En la computadora, el Cost of goods sold, el Stock shortfall y las líneas de los Withdrawal reasons van en la subfila `.analisis__fila-costos` de cada fila. Cada cifra va en palabras, y lo pendiente y lo negativo se dicen con una palabra o un signo, nunca solo con el color, en los dos temas.
- **Las cifras del Dibujo 9**:
  - las de la cabecera del mes se muestran desde la parte 1 de GH-879;
  - las de las filas de semana y de mes se muestran desde la parte 2 de GH-879;
  - What you have left no se muestra en Analysis.
- **Gráficos**: solo el acento y los tokens; cada barra lleva su cifra. Las marcas de mejor, las marcas de pendiente y los negativos se dicen con una palabra o una forma, nunca solo con el color.
- **Idioma y formatos**: los textos están en el Product language (product-language.md), y cada uno sale del Copy module. El nombre de un Withdrawal reason es un dato del negocio y se muestra tal como está guardado. Los formatos siguen siendo argentinos: plata `$ 11.000`, gramos `3,5 g`, fechas `dd/mm`.
- **Solo lectura**: sin formularios y sin avisos emergentes; la tarjeta Expenses solo lleva a otras pantallas. Las cifras, y qué líneas de Withdrawal reason se muestran y en qué orden, vienen de la API cada vez que se abre la pantalla. El navegador no calcula ni ordena nada, tampoco si una cifra está toda pendiente.
- **Respuesta ante fallas**: la pérdida de red y los errores del servidor siguen accounts.md. Desde la parte 1 de GH-1487, una cantidad pendiente ilegible o menor que 0 en la respuesta, o una cifra toda pendiente sin cantidad pendiente, hace fallar toda la lectura y muestra el error genérico existente ("Something went wrong. Try again."), nunca el Offline notice, nunca el valor malo ni un mes a medias (ver "Marcas de pendiente por Unit"). Desde GH-1483 también una entrada pendiente con una Unit que no es una de las siete, o un `unit` así al lado del Margin o el costo de un Product.

### En el teléfono (debajo del corte de 900 px)

- **El selector de mes primero**: es el primer control del contenido de Analysis, después del encabezado, el segmento Home | Analysis y la tarjeta Expenses. La regla de orden que Expenses aplica a su propio selector de mes está acotada a Expenses y nunca llega a Analysis.
- **Una sola disposición a la vez**:
  - En ancho de teléfono, las tres secciones (por producto, últimas 8 semanas, últimos 12 meses) se muestran como listas de tarjetas, y no hay ninguna tabla en la página.
  - En ancho de computadora se muestran como tablas, y no hay ninguna tarjeta en la página.
  - El selector de mes, los títulos de las secciones, la cabecera del mes y la columna lateral son los mismos elementos en las dos disposiciones.
  - Ninguna cifra queda expuesta dos veces a la tecnología de asistencia.
  - Analysis no tiene formularios, así que cruzar los 900 px no pierde nada.
- **Tarjeta de producto**: el nombre, después las ventas, la participación en el mes, los gramos vendidos, los gramos regalados ("given away"), el Cost of goods sold y el Margin con su Margin percentage. La participación y el Margin percentage aparecen con las mismas reglas que en la computadora.
- **Tarjeta de semana y tarjeta de mes**: la etiqueta del período, las ventas como cifra principal y después las cifras de la fila en el orden de la fila (ver Semana por semana, más arriba): Average sale, Sold, You gave away (el Gift cost, en plata), Cost of goods sold, Stock shortfall, cada Withdrawal reason, Expenses, Purchases, Profit y Cash. El Stock shortfall y la línea de cada Withdrawal reason aparecen solo cuando el período los tiene; ninguna otra línea se oculta.
- **Mismas cifras, mismo orden, mismas etiquetas**: cada tarjeta lleva cada cifra de la fila que reemplaza, en el orden de esa fila, con las etiquetas del Copy module (y, para un Withdrawal reason, su nombre). Nada se reordena, se esconde detrás de un toque ni se pliega, y no hay saltos entre secciones.
- **Cifra principal**: las ventas son la cifra principal de una tarjeta. Entran en una línea, y su "$" nunca se separa de su número.
- **Ajuste**:
  - Los nombres, los nombres de Withdrawal reason y las etiquetas de período se cortan con puntos suspensivos. El nombre completo de un producto se sigue leyendo en la computadora y en su página, y el de un Withdrawal reason en Settings → Withdrawal reasons.
  - Las cifras nunca se cortan, nunca se parten en dos líneas y nunca pierden su "$" ni su signo menos; las líneas Average sale, Purchases, Cash y You gave away de las tarjetas incluidas. Cuando una etiqueta y su cifra no entran una al lado de la otra, la cifra baja entera debajo de su etiqueta, en la misma tarjeta, como ya pasa con los nombres largos (Decisión 1 del humano en GH-879).
  - Una marca de pendiente ("and N g without cost", o "N g without cost" cuando toda la cifra está pendiente) va en la línea de abajo de su cifra, dentro de la misma tarjeta, y nunca se corta ni se recorta, la del Gift cost incluida. Así, una cifra con parte pendiente nunca se lee como completa. Desde la parte 1 de GH-1487, una marca con varias Units puede ocupar más de una línea, y ninguna Unit se deja afuera para que entre: una Unit escondida escondería costo faltante. Si un dibujo aprobado la limita a una línea no se verificó, y lo decide el dueño.
  - Nada se desplaza de costado a 320 px ni a 246 px (texto al 130 %), con un nombre de 60 caracteres y cifras de nueve dígitos. Ningún texto mide menos de 12 px. Cada zona de toque mide al menos 44×44, las flechas del mes incluidas. Las dos acciones de la tarjeta Expenses pasan a dos líneas antes que achicarse.
- **Marcas**: la marca de Best week, la línea de "no hubo mejor semana" y la línea del mes vacío se muestran con las mismas palabras que en la computadora. La tarjeta de la semana actual se distingue por la forma (un borde en su lado inicial), nunca solo por el color de fondo, y con una palabra solo si el Copy module ya la tiene.
- **Columna lateral**: las barras por día de la semana, las líneas desde el First record, los dos desgloses de Expenses y la línea de Purchases "Kept apart, added in Stock" conservan su contenido y su orden, y no se convierten en tarjetas. Cumplen los mismos límites de ajuste; los nombres largos de Expense category y de Withdrawal reason se cortan con puntos suspensivos.

### Restricciones

- El negocio sale de la Session. Cada ruta entra en el barrido de aislamiento y en la prueba de rutas protegidas; el barrido cubre cada campo que sumó el Dibujo 9, la lista What you have left incluida, y el Gift cost de las filas y de la cabecera.
- Ningún monto ni nombre, los de los Withdrawal reasons y los de los Products de What you have left incluidos, va a los logs, a un mensaje de error, a la consola ni al almacenamiento del navegador (CODING_STANDARDS §9, ADR-0005). El error de `assertPendingReadable`, y el de una cifra toda pendiente sin cantidad pendiente, nombran la regla y no llevan ninguna cantidad ni Unit.
- El código de dominio de `app/results/domain/` recibe la zona horaria como un `tzinfo` y nunca importa `app.clock` ni `zoneinfo`.
- La cantidad de sentencias de `GET /analysis` no crece con el tamaño de la historia (estilo ADR-0038); What you have left se arma una sola vez por respuesta.
- Cada regla del teléfono va debajo del corte de 900 px; por ellas, las capturas de la computadora no cambian.
- `percent` se importa solo desde `app.shared.rounding`; no queda ningún alias ni shim en `app/results/domain/rounding.py`, que no existe más. `HEXAGON_ROOTS` no cambia.
- Las listas de infractores `web/src/mobile-standard/offenders/*.json` y el fixture fijado del Mobile check no cambian por las líneas del Average sale, las Purchases y el Cash del mes, por las cifras nuevas de las filas de semana y de mes ni por el Gift cost.
- Un cambio que saca un elemento que usaban las pruebas (como la línea o la columna única de gramos de las filas, o la cifra regalada en gramos de una fila o de la cabecera) reescribe en la misma tarea cada afirmación que lo usaba y nunca lo vuelve a poner, ni visible ni oculto (D-69509906).
- `web/src/e2e/analysis.spec.ts` no se edita para probar las marcas por Unit, y las pruebas de valores malos usan copias en memoria. `web/src/api/fixtures/*.json` cambian solo para seguir la forma de la API de GH-1483 (la lista por Unit y el `unit` de un Product), y siguen en gramos: el caso con varias Units se prueba con TestClient y en los armadores. No se agrega ningún comentario que silencie tsc u oxlint, ni una lista de exclusión a un candado.
- Ni `app/results/adapters/legacy_total.py` ni `legacyPendingByUnit` existen, y ningún esquema de respuesta de una cifra que suma varios Products declara `pending_quantity` (GH-1483). Dos cantidades de Units distintas nunca se suman en la API (invariante de `QuantityByUnit`).

## Métricas

- **Respuestas sin cuentas (criterio 1)**: una prueba del front sobre un negocio sembrado lee, solo desde la pantalla, el mejor y el peor producto por Margin, la Best week marcada, el Best weekday marcado y la Expense category más grande del mes. Cada una coincide con la respuesta esperada.
- **Un solo cálculo (criterio 2)**:
  - En cada semana, cada mes y la ventana histórica de una historia sembrada, las ventas, el Cost of goods sold, el Stock shortfall, el costo de cada Withdrawal reason, las Expenses, el Profit y el Cash son iguales a las cifras de Resultados (#7) y a un cálculo directo. 0 diferencias.
  - Las ventas de la tabla de productos suman las ventas del mes menos su envío.
  - La historia sembrada incluye un Adjustment negativo con costo, uno pendiente, una Sale line con gramos pendientes, tres o más Withdrawal reasons (uno renombrado y uno reordenado), un Stock withdrawal con costo de cada Withdrawal reason y un Stock withdrawal pendiente.
    - Sobre ella, el Cost of goods sold, el Stock shortfall y la línea de cada Withdrawal reason de cada fila de semana y de mes son iguales a un cálculo directo.
    - La semana y el mes en curso son iguales a `periods.week` y `periods.month` de `/panel`.
    - El Stock shortfall del mes en curso es el mismo, y se lee igual, en la cabecera, en la fila y en el Panel.
    - Las líneas de los Withdrawal reasons siguen el orden de la lista y llevan el nombre actual del Withdrawal reason.
    - 0 diferencias.
  - `tests/design/test_muestra_seed.py` compara las filas con el Panel en vez de afirmar que el Stock shortfall no está.
- **Todo lo de Home, en Analysis (criterio 16)**: 0 diferencias, 100% de aprobación.
  - Pruebas de comportamiento con TestClient: para la semana y el mes en curso, el Average sale, la cantidad vendida, la cantidad regalada, las Purchases y el Cash de la cabecera del mes de `GET /analysis` son iguales a `periods.week` y `periods.month` de `/panel`; las cifras que Analysis ya tenía, el Cash de las filas incluido, también.
  - Una fila de semana pasada es igual a `totals_between` para esa semana.
  - What you have left es igual a la lista de Home: mismos Products, mismo orden, Stock negativo a la vista, Days left ausentes donde el glosario lo dice, Products sin movimientos, ocultos y sin precio adentro, Archived products afuera; y es la misma al pedir otro mes.
  - Una prueba de dominio por cada cifra nueva: Average sale, cantidad vendida, cantidad regalada, Purchases, Cash de la cabecera y What you have left.
  - Un período vacío: Average sale ausente (nunca 0), cantidades y Purchases en 0 real, Cash con su signo.
- **Lo regalado, en plata (criterio 20, parte 2 de GH-1438)**: 0 diferencias, 100% de aprobación.
  - TestClient sobre `/api/panel` y `/api/analysis` para un negocio con Units mezcladas y un Gift de un Archived product: el Gift cost de `periods.week` es igual al de la fila de la semana en curso, y el de `periods.month` es igual al de la fila del mes en curso y al de la cabecera del mes (monto, cantidad pendiente y todo pendiente).
  - Un período sin Gifts da un Gift cost de 0 real, sin pendiente; un período con Gifts solo de Lots de $0 da 0 sin pendiente; uno con parte pendiente da su monto con costo y su cantidad pendiente; uno todo pendiente lo marca como todo pendiente.
  - El barrido de aislamiento cubre el Gift cost de las filas y de la cabecera.
  - Testing Library (`Analisis.test.tsx`, `analisisCards.test.ts`, con `fetch` simulado), en una fila de semana, una fila de mes, la columna de la computadora y la cabecera del mes: "$ 0" sin Gifts; el monto seguido de "and … without cost" con cada Unit en su abreviatura cuando hay parte pendiente; solo las cantidades seguidas de "without cost", sin "$ 0", cuando está todo pendiente; ninguna Unit ni cantidad fuera de la marca. Las tarjetas de producto siguen mostrando sus gramos "given away".
  - Ningún módulo de `web/src/screens/` calcula el Gift cost: cada cifra es la de la respuesta simulada.
  - e2e (`web/e2e/analysis.spec.ts`): a 320 px y a 246 px, con cifras de nueve dígitos, el "You gave away" de una tarjeta no se parte, conserva su "$", su marca va debajo y entera, y no hay desplazamiento de costado. Toda afirmación previa de "0 g" o de gramos sobre esta cifra se migra (D-69509906); Sold conserva "0 g".
  - e2e de la cabecera del mes (Design 1: A): a 320 px y a 246 px, con una cifra de nueve dígitos y una parte pendiente, la marca queda debajo de la cifra y de la etiqueta "given away", la cifra queda en una sola línea y no hay desplazamiento de costado; un mes anterior sin Gifts, abierto con "Previous month", muestra "$ 0" sin marca.
  - El Mobile check no tiene ningún infractor nuevo; ninguna clave del Copy module se agrega ni cambia.
- **El mes de un vistazo (criterio 17, parte 1 de GH-879)**: 100% de aprobación en `Analisis.test.tsx` (Testing Library, con `fetch` simulado).
  - En ancho de teléfono y en ancho de computadora, las líneas "Average sale", "Purchases" y "Cash" aparecen después de la línea del Average margin y antes de las de `WithdrawalLines`, en ese orden, con el Cash al final.
  - Con `average_sale: null`, la línea dice "No sales" en un elemento que no es la marca de pendiente ni lleva estilo de cifra, y no hay ningún "$ 0" como promedio.
  - Con `purchases: 0`, la línea muestra "$ 0".
  - Con un `cash` negativo, la cifra muestra su signo menos.
  - Un mes sin ventas ni Gifts muestra igual las tres líneas.
  - "What you have left" no aparece en Analysis.
  - Ningún módulo de `web/src/screens/` calcula una de estas cifras: cada una es la de la respuesta simulada.
  - vitest y e2e en verde; el Mobile check no tiene ningún infractor nuevo, y `web/src/mobile-standard/offenders/*.json` no cambia.
- **Cada fila, completa (criterio 18, parte 2 de GH-879)**: 100% de aprobación.
  - `analisisCards.test.ts` cubre `periodFigures` y `withNoSales`: el orden de las cifras, con y sin Stock shortfall y Withdrawal reasons; un Average sale `null` que da "No sales" y nunca "$ 0"; unas Purchases de 0 que dan "$ 0"; una cifra de costo toda pendiente (solo "N g without cost") y una con parte pendiente (monto más "and N g without cost"); y cifras negativas con su signo menos.
  - `Analisis.test.tsx`, en ancho de teléfono: el orden de las cifras en las tarjetas de semana y de mes, las dos líneas Sold y You gave away sin ninguna línea única de gramos, y "No sales" en un período sin ventas.
  - `Analisis.test.tsx`, en ancho de computadora: los encabezados de columna Period, Sales, Average sale, Sold, You gave away, Expenses, Purchases, Profit y Cash, encontrados por rol y no por posición; la marca de Best week sigue en la celda del Profit; la celda de Period es la fija y ninguna celda de la subfila de costos lo es.
  - Una prueba dibuja una tarjeta de semana al lado de una tarjeta de producto y encuentra "You gave away" en la primera y "given away" en la segunda.
  - El texto de costos de una misma semana es idéntico en la tarjeta del teléfono y en la subfila de la computadora.
  - Cada afirmación sobre la línea o la columna única de gramos se reescribe, y el elemento viejo nunca vuelve (D-69509906). Nada en `web/e2e/` lo ubica.
  - En `web/e2e/analysis.spec.ts`, la prueba de ajuste a 320 px y a 246 px sube el costo de la Purchase a un valor de nueve dígitos (100000000), que da unas Purchases de nueve dígitos y un Cash negativo de nueve dígitos. El Profit y el Cash quedan en nueve dígitos o menos, las afirmaciones de pendiente existentes se siguen cumpliendo, y las líneas Average sale, Purchases y Cash no se parten, conservan su "$" y su signo menos y no causan desplazamiento de costado. Las afirmaciones de valor van en las tarjetas de semana, ubicadas por su título calculado desde hoy; las de mes solo prueban el ajuste.
  - En la misma prueba, a 900 px de ancho, la tabla de semanas desplazada hasta el final conserva dentro de su contenedor la celda de Period y la primera línea de costos, y el documento no se desplaza de costado.
  - Las únicas claves nuevas del Copy module son `ANALYSIS_TEXT.regalaste` y `ANALYSIS_TEXT.vendido`, en `analysis.ts` y en `en.baseline.json`; ningún archivo de idioma nuevo.
  - Ningún módulo de `web/src/screens/` calcula una de estas cifras ni lee `quantity`: cada una es la de la respuesta simulada.
  - vitest y e2e en verde; el Mobile check no tiene ningún infractor nuevo, y `web/src/mobile-standard/offenders/*.json` y el fixture fijado no cambian.
- **Marcas por Unit (criterio 19, parte 1 de GH-1487)**: 100% de aprobación.
  - `analisisCost.test.ts` y `analisisCards.test.ts` arman objetos de vista con `pending_by_unit`, con al menos un caso de una Unit que no es gramos: la marca lleva la abreviatura y los decimales de esa Unit, varias Units van separadas por " · " sin sumarse, una entrada en 0 se deja afuera, sin nada pendiente no hay marca y una cifra toda pendiente usa la forma sin "and", nunca "$ 0". Un `null` de `formatQuantityByUnit` hace fallar el armado, nunca da ''.
  - En esa parte, `Analisis.test.tsx` servía `pending_quantity` con la forma de la API de entonces en el `fetch`; desde GH-1483 sirve la lista por Unit. Con el fixture de gramos muestra las mismas marcas que antes. Con una copia en memoria de `analysis.json` con una sola cantidad pendiente mala (un costo de semana negativo, una cantidad de Product que no son centésimos, un Average margin negativo o un Withdrawal reason negativo) muestra un rol `alert` con `t('common:genericError')`, leído por su clave, y en toda la pantalla no aparece "You're offline", "$ 0", "without cost" ni el valor malo. Un Average margin sin nada pendiente no lleva marca.
  - Pruebas de la API: `toReasonCostView` con una cantidad pendiente de -1 lanza un `Error` que no es `instanceof` `NetworkError` ni `ApiError` y cuyo mensaje no tiene ningún dígito; lo mismo vale para cada cantidad pendiente del fixture puesta en -1 en una copia, y para una cifra toda pendiente (`all_pending` o un Withdrawal reason con monto nulo) sin cantidad pendiente. `toAnalysisView` del fixture no falla, y el `pending_by_unit` del Average margin es la lista en gramos de la API.
  - Ningún módulo de pantalla de Analysis importa `Analysis`, `ReasonCost` ni `RowCost`. Desde la parte 2 de GH-1487, `inicio/PeriodFigures.tsx` usa `reasonCostParts` y el candado `pendingMarkBuilder.test.ts` lo cuida en toda `src/screens/` (results.md).
  - En esa parte, `web/src/api/fixtures/*.json` y `web/e2e/analysis.spec.ts` no cambiaron y el e2e pasó sin editarse. Al PR se adjuntaron el resultado del proyecto e2e `mobile` y la cantidad de entradas de las listas de infractores, sin ningún infractor nuevo, y la nota para el dueño de que no se verificó si un dibujo aprobado limita la marca a una línea ni cómo dibuja el estado de error. Ningún comentario silencia tsc u oxlint.
- **Lo pendiente por Unit, desde el servidor (criterio 21, GH-1483)**: 100% de aprobación; el Gate es el job de CI `ci-ok`.
  - TestClient sobre `/api/analysis` y `/api/panel` en un negocio armado para la prueba, con Products en gramos y en unidades y cantidades pendientes en los dos: el Profit, el Average margin, el Cost of goods sold y el Stock shortfall de una fila, la línea de un Withdrawal reason y `today.month_profit` leen exactamente una entrada por Unit, comparadas con listas literales enteras, y ninguna cantidad es la suma de dos Units; el costo y el Margin de cada Product llevan el `unit` de su Product.
  - TestClient en un negocio de gramos: las mismas cifras que antes, con una sola entrada `{unit: "gram", quantity}` donde hay algo pendiente.
  - Sin nada pendiente, cada lista es `[]`, nunca falta y nunca tiene una entrada en 0; un `month_profit` sin nada registrado es `{amount: 0, pending_quantity_by_unit: []}`.
  - El orden de las entradas es el de `QuantityByUnit` y es igual en dos lecturas seguidas.
  - vitest: una entrada mala (ilegible, menor que 0 o con una Unit que no es una de las siete), o un `unit` así al lado del Margin o el costo de un Product, rechaza toda la lectura de Analysis y de Home con el error genérico, nunca el Offline notice, "$ 0" ni una marca a medias.
  - Una búsqueda en el repositorio no encuentra `legacy_total` ni `legacyPendingByUnit`, y el snapshot de OpenAPI no declara `pending_quantity` en ninguna cifra que suma varios Products; `LineCostOut` y el Gift cost no cambian.
  - Los pins, el snapshot de OpenAPI, `web/src/api/fixtures/*.json` y `scripts/design/capture_muestra.py` llevan la forma nueva; el negocio de muestra sigue en gramos y ninguna Screen image cambia; `web/e2e/analysis.spec.ts` pasa sin editarse. El PR lleva su línea `Breaking-API:` y el chequeo de cambios de API de `docs` pasa en verde.
- **Nada cambia para un negocio existente (criterio 11)**: sobre una historia sembrada, antes y después de la migración de los Withdrawal reasons, cada fila, la cabecera del mes y las líneas desde el First record son idénticas; la única etiqueta que difiere es "Promotion" → "Marketing".
- **El First record incluye los Stock withdrawals (criterio 2)**: un Stock withdrawal con fecha anterior a todos los demás registros arranca la historia.
  - Sus filas de semana y de mes, y el Profit desde el First record, llevan su costo y son iguales a las cifras de Home para la misma semana y el mismo mes. 0 diferencias.
  - Un negocio cuyo único registro es un Stock withdrawal muestra esa historia, no la línea de que no hay nada para analizar.
- **Costo honesto (criterio 3)**: 100% de aprobación.
  - Una Stock entry o un Stock withdrawal con fecha atrasada o editados mueven el costo y el Margin de las semanas, los meses y los productos pasados afectados en la siguiente lectura, y nada más.
  - Las cantidades pendientes siempre muestran su cantidad, en su propia Unit, y nunca se costean en $0.
  - Un Adjustment negativo baja el Profit en su fecha por el costo de sus Lots, aparece en el Stock shortfall de su período y no mueve el Margin ni el Cost of goods sold de ningún producto.
  - Un Stock withdrawal de cada Withdrawal reason baja el Profit en su fecha por el costo de sus Lots y aparece en la línea de su Withdrawal reason. No mueve nada de esto:
    - la fila, los gramos, el Margin ni la participación de un producto;
    - el Average margin;
    - la Best week ni el Best weekday;
    - el Cost of goods sold, el Gift cost ni el Stock shortfall.
  - La semana de ejemplo de 4 g / 2 g / 1 g muestra:
    - Cost of goods sold "4 g without cost";
    - Stock shortfall "2 g without cost";
    - Marketing "1 g without cost";
    - Profit "and 7 g without cost".
  - El N de cada cifra de una fila cuenta solo sus propios gramos. El N del Profit no cambia.
  - Una cifra toda pendiente muestra su cantidad, nunca "$ 0": en una fila, en la cabecera del mes (Gift cost, Stock shortfall y la línea de cada Withdrawal reason) y en las líneas desde el First record. Un mes en curso cuyo único Stock shortfall es de 2 g sin costo muestra "2 g without cost" tanto en la cabecera como en la fila.
- **Las filas explican el Profit (criterio 6)**: una prueba del front sobre una historia sembrada lee:
  - el Cost of goods sold en las 8 filas de semana y las 12 filas de mes, en el orden indicado;
  - el Stock shortfall solo en los períodos con un Adjustment negativo;
  - la línea de cada Withdrawal reason solo en los períodos con un Stock withdrawal de ese Withdrawal reason, en el orden de la lista.
- **Matriz de Margin**: 100% de aprobación. Cubre:
  - un producto solo regalado (Margin negativo, sin Margin percentage);
  - una mezcla de vendida y regalada;
  - gramos pendientes: 10 g por $10.000, con 6 g que cuestan $3.000, muestran $3.000 "and 4 g without cost" y 50%, ordenada por la cifra que muestra;
  - una línea partida entre gramos con costo y pendientes, con el redondeo de mitad hacia arriba de sus ventas con costo;
  - un Adjustment negativo que queda afuera de la tabla de productos y cuenta como Stock shortfall;
  - un Stock withdrawal que queda afuera de la tabla de productos y cuenta en la línea de su Withdrawal reason;
  - un mes con solo Gifts (sin participación ni porcentaje de Average margin).
- **Best week y Best weekday**: 100% de aprobación. Cubre:
  - una Best week elegida por ventas, no por Profit;
  - un empate de semanas que va a la semana más reciente;
  - un empate de días que va al día que va antes;
  - todo en $0 sin ninguna marcada.
- **Nada inventado (criterio 4)**:
  - ninguna semana ni mes antes del First record;
  - filas en $0 dentro de la historia, Cost of goods sold y Gift cost incluidos;
  - un mes vacío muestra su línea fija y ninguna fila de producto;
  - un período sin Adjustment negativo no muestra línea de Stock shortfall;
  - un período sin Stock withdrawal de un Withdrawal reason no muestra línea para ese Withdrawal reason;
  - un negocio sin registros muestra su línea fija;
  - cada barra lleva su cifra, y ningún estado se dice solo con el color.
- **Cifras que no cambian**: sobre la misma historia sembrada, estas conservan sus valores antes y después de que las filas sumaran el Cost of goods sold y el Stock shortfall, antes y después de que la API sumara las cifras del Dibujo 9, antes y después del Gift cost de la parte 2 de GH-1438, y antes y después de la forma por Unit de GH-1483:
  - el Profit y el Cash;
  - las demás cifras de la cabecera del mes;
  - las cifras desde el First record;
  - la tabla por producto;
  - la Best week.

  El único cambio de presentación fuera de las filas es un Stock shortfall o la línea de un Withdrawal reason toda pendiente en la cabecera o desde el First record, que ahora muestra solo sus gramos en vez de "$ 0 and N g without cost". Además, desde la parte 1 de GH-879, la cabecera del mes suma sus tres líneas, desde la parte 2 las filas de semana y de mes suman su Average sale, sus dos cifras de lo vendido y lo regalado y sus Purchases en lugar de la cifra única de gramos, y desde la parte 2 de GH-1438 lo regalado de las filas y de la cabecera se muestra en plata.
- **La parte de cada Expense category (criterio 15, parte 1 de GH-1233)**: 100% de aprobación.
  - Una prueba HTTP en `tests/results/test_analysis_api.py`:
    - un mes con Expenses de 1, 3 y 4 en tres Expense categories da `share` 13, 38 y 50;
    - Expenses de 1 y 2 dan 33 y 67;
    - las dos cosas se afirman en `month_expenses` y en `since_first_record_expenses`;
    - un mes sin Expenses da `categories == []`.
  - `tests/shared/test_rounding.py`, que junta las dos pruebas viejas de `percent` con cada caso una sola vez, cubre:
    - la tabla de mitad hacia arriba en los dos signos;
    - una base 0 que da `None`;
    - valores grandes;
    - que multiplicar los dos argumentos por 100 da el mismo porcentaje (Money scale 0 contra 2).
  - El pin `tests/results/pins/analysis.json` (con `"share":100`), el snapshot de OpenAPI y `web/src/api/fixtures/analysis.json` (62/38 y 55/45) llevan la clave nueva. Toda otra prueba de `/panel` y `/analysis` pasa sin editarse, y la forma vacía de `tests/test_business_isolation.py` queda igual.
  - Buscar `results.domain.rounding` en todo el repositorio no da ningún resultado. `mypy --strict` y `ruff` pasan sin silenciar nada, y `HEXAGON_ROOTS` no cambia.
- **Se lee de arriba abajo en el teléfono (criterio 7)**: con los datos extremos de la semilla (un nombre de 60 caracteres, un nombre de Withdrawal reason de 60 caracteres y cifras de nueve dígitos), a 320 px y a 246 px (130 %):
  - el Mobile check no encuentra desplazamiento de costado en ninguno de los estados recorridos de Analysis;
  - los nombres terminan en puntos suspensivos;
  - cada cifra está entera, con su "$";
  - una marca de pendiente se ve entera, en la línea de abajo de su cifra.
- **Nada se pierde en el teléfono (criterio 8)**: una prueba del front con `fetch` simulado, en una ventana de teléfono, encuentra:
  - el selector de mes como primer control del contenido, después del encabezado, el segmento y la tarjeta Expenses;
  - en cada sección, tarjetas que llevan cada cifra de las filas de su tabla, con sus etiquetas del Copy module y en el orden de la fila;
  - ninguna tabla en la página;
  - la marca de Best week, "no hubo mejor semana" y la línea del mes vacío con sus palabras existentes;
  - la tarjeta de la semana actual distinguida por algo que no es el color de fondo.
- **Una sola disposición a la vez**: en una ventana de computadora, la misma prueba encuentra las tablas y ninguna tarjeta. En las dos ventanas, el selector de mes, los títulos de las secciones y la columna lateral son los mismos elementos.
- **La computadora cambia solo donde se pidió (criterio 9)**: la captura de `AnalisisCompu` de `scripts/design/compare.sh` es idéntica antes y después fuera de la cabecera del mes y de las tablas de semanas y de meses. Las únicas diferencias admitidas son la etiqueta "Promotion", que ahora dice "Marketing", las tres líneas de la cabecera del mes, desde la parte 2 de GH-879 las columnas de las tablas de semanas y de meses, y desde la parte 2 de GH-1438 la cifra de lo regalado en plata. En ancho de computadora, las pruebas del front no encuentran el avatar "Settings", el segmento ni la tarjeta Expenses.
- **Se lee de un vistazo (criterio 10)**: el Mobile check pasa en los estados recorridos de Analysis.
  - No queda ninguna entrada `touch-target`, `text-size`, `h-scroll`, `name-overflow` ni `figure-split` para una celda de contenido de Analysis que este trabajo arregló.
  - Cada entrada que pasó a verde se borra.
  - No se agrega ninguna fuera de las reglas de gate.md.
- **Se llega sin More (criterio 12)**: 100% de aprobación en pruebas de Testing Library a través del router real, en ancho de teléfono:
  - tocar "Analysis" en el segmento de Home lleva a `/analysis`;
  - tocar "Home" en el de Analysis lleva a `/`;
  - "Record expense" de la tarjeta abre el formulario de la Expense y "See expenses" abre Expenses;
  - Analysis tiene la barra con su + y Home marcada como activa.
- **El segmento nombra sus vistas (criterio 13, #733)**: 100% de aprobación.
  - En ancho de teléfono, el grupo "Home view" de Analysis tiene exactamente dos links, de nombre accesible "Home" y "Analysis", y ninguno "Today".
  - El proyecto e2e `mobile` pasa en `Analisis` y `AnalisisOscuro` sin ningún infractor agregado.
- **El mismo encabezado que Home (criterio 14, parte 2 de GH-723)**: 100% de aprobación.
  - Pruebas de Testing Library a través del router real (`HomeLayout.test.tsx`):
    - en `/analysis` hay exactamente un h1, con `visualmente-oculto` en el teléfono y visible en la computadora, también cargando y con error;
    - la línea de fecha muestra el hoy de la Session (`03/10` para 2026-10-03);
    - la fila del encabezado no tiene otro elemento interactivo que las dos opciones del segmento y el avatar;
    - cambiar de opción deja `router.state.historyAction === 'REPLACE'` con el índice del historial sin cambios, y la vista elegida abre arriba.
  - El proyecto e2e `mobile` pasa en `Analisis` y `AnalisisOscuro` a 320, 360 y 390 px y al 130 %, con la línea de fecha en una sola línea y sin ningún infractor agregado.
  - La captura de `AnalisisCompu` no cambia fuera de la cabecera del mes.
- **Aislamiento (criterio 5 y 16)**: cada ruta de Analysis está en el barrido y responde solo las cifras, los nombres de Withdrawal reason y los Products de su propio negocio, nunca los datos del otro negocio sembrado; el barrido cubre cada campo que sumó el Dibujo 9, la lista What you have left incluida, y el Gift cost.
- **Sentencias que no crecen**: una prueba al estilo de ADR-0038 verifica que la cantidad de sentencias de `GET /analysis`, con las cifras del Dibujo 9, el Gift cost y What you have left, no crece con el tamaño de la historia.
- **Aislamiento de la parte de cada Expense category (criterio 15)**: cada ruta de Analysis está en el barrido y responde solo las cifras y los nombres de Withdrawal reason de su propio negocio, nunca los datos del otro negocio sembrado. La parte de cada Expense category sale solo de las Expenses del propio negocio.
- **Sin eco**: después de una corrida completa del front, la consola y el almacenamiento del navegador no tienen montos ni nombres.
- **Velocidad**: la pantalla responde en menos de 300 ms con un año de unos cientos de ventas y unas decenas de productos (el disparador de revisión de ADR-0010).
- **Sin curl**: la corrida de punta a punta del front:
  - abre Analysis con el segmento Home | Analysis de Home en el teléfono, y con la opción de la barra lateral en la computadora;
  - retrocede un mes;
  - lee cada sección, incluidos el Cost of goods sold, el Stock shortfall, lo regalado en plata y la línea de cada Withdrawal reason en las filas (tarjetas en el teléfono), un Withdrawal reason agregado por el dueño incluido.
- **Diseño**: `scripts/design/compare.sh` corre antes y después para Analysis, en teléfono y computadora y en los dos temas. Al PR se adjuntan las capturas, el resultado del e2e `mobile` y la cantidad de entradas en las listas de excepciones. Una pantalla que la herramienta no puede capturar se informa como "not compared". En la parte 1 de GH-879, el PR dice que la cabecera deja afuera a propósito el ítem Profit (Ganancia) del dibujo, por la definición escrita. En la parte 2 de GH-879, el PR informa como buscado el cambio de las tablas de `AnalisisCompu`, lista para el dueño que dos líneas de cantidad reemplazan a una, nombra las dos claves nuevas (`regalaste` y `vendido`) y nombra el hallazgo de la semana actual distinguida solo por color en la computadora. En la parte 2 de GH-1438, el PR informa como buscado que lo regalado de las filas y de la cabecera pasa a plata, describe el campo que suma la API (en lugar del texto "Breaking-API" y de los huecos conocidos del pedido original) y avisa que no se comparó con un dibujo aprobado. En GH-1483 nada de lo que se ve cambia, así que no hay comparación que hacer.

## Fuera de alcance

- Un rango de fechas a medida (Dates) o un selector de semana.
- Editar cualquier cosa desde Analysis, la lista de Withdrawal reasons incluida (se edita en Settings → Withdrawal reasons).
- Un monto inicial de Cash o la plata en mano.
- Stock shortfall por producto; el costo de cada Withdrawal reason por producto.
- Un total de Cost of goods sold en la cabecera del mes o desde el First record.
- Una línea de Profit en la cabecera del mes: la API no tiene un Profit del mes, y es una tarea posterior.
- Una nota o texto explicativo junto al Average sale, las Purchases o el Cash del mes.
- Gráficos, variaciones o comparaciones entre períodos.
  - Cuando lleguen los gráficos se van a dibujar con Recharts 3 detrás de un solo módulo cargado bajo demanda y bajo un presupuesto de bundle (ADR [20261127-charts-are-drawn-with-recharts-3-behind-one-lazy-loaded-module-under-a-bundle-budget](../adr/20261127-charts-are-drawn-with-recharts-3-behind-one-lazy-loaded-module-under-a-bundle-budget.md)).
- Cambiar la nota fija de Home "includes pending cost", o cualquier otra cosa de Home por el Gift cost de Analysis.
- Una cantidad regalada por Unit en las filas de semana, de mes o en la cabecera del mes: por decisión del dueño del 2026-12-13, lo regalado de un período es su Gift cost en plata (parte 2 de GH-1438).
- Un Gift cost por producto: las tarjetas y filas de producto muestran su cantidad regalada, en su propia Unit (`docs/product/sold-quantity.md`).
- Un control de reintento o el selector de mes en el estado de error de Analysis.
- En GH-1483: agregar `unit` al costo de una Sale line (`LineCostOut`); cambiar la forma del Gift cost o darle una cantidad pendiente a una cifra que no la manda (el `shortfall` y el `cost_of_goods` de `/panel`); un Product con otra Unit en el negocio de muestra (sería una decisión aparte, con su propia tarea); cambiar cualquier texto de Home o de Analysis (sacar a Home de los gramos en lo que muestra es #1377); pasar a una cantidad por Unit las cantidades vendidas y regaladas; y un período en que convivan la forma vieja y la nueva.
- Cargar la historia de la planilla con el Spreadsheet import: #11.
- Exportar, imprimir o compartir lo que muestra Analysis.
- Actualizaciones en vivo entre socios mientras la pantalla está abierta.
- Pronósticos más allá de los Days left.
- Atar un Stock withdrawal a ventas posteriores: las promociones aplicadas se van a registrar en la venta misma (docs/adr/0060-the-applied-promotion-snapshot-is-typed-sale-promotion-rows-recorded-as-the-sale-stood-when-saved-and-never-recomputed.md; `sales.md`), no atadas después.
- Mostrar una línea en $0 para un Withdrawal reason sin Stock withdrawals en el período.
- En el teléfono: secciones plegables, saltos entre secciones, o textos nuevos para las tarjetas o la semana actual, salvo la etiqueta "You gave away" de la parte 2 de GH-879.
- La barra inferior con su + y las etiquetas de la barra en Analysis (son de Navigation, parte 1 de GH-319 y parte 3 de GH-727; el "+ New sale" flotante ya no existe).
- La pantalla Analysis rediseñada completa (sus pestañas Day/Week/Month/Year, la tarjeta Expenses con superficie propia y ubicada después de los resúmenes) y un conteo de Expenses en la tarjeta: los construye su propio issue de rediseño.
- Mostrar en el encabezado el período que se lee ("Octubre de 2026" en el dibujo) y una función detrás del lugar vacío ("Sumar gráfico" en el dibujo) (parte 2 de GH-723).
- Mostrar en pantalla la parte de cada Expense category: lo hace una parte posterior de GH-1233.
- Normalizar las partes de las Expense categories para que sumen 100.
- Barrer el supuesto de gramos de `formatGrams` y de las etiquetas de cantidad: #330, y volverlo configurable: #318.
- Una segunda columna fija en las tablas de la computadora.
- Mover la marca de Best week de la celda del Profit, o darle a la semana actual de la computadora una palabra o una forma: hoy se distingue solo por el sombreado, y eso queda para una tarea posterior.
- Un archivo o namespace de idioma nuevo para `ANALYSIS_TEXT`.
- Mostrar What you have left en Analysis: por decisión del dueño queda fuera de la pantalla, aunque la API la siga mandando.
- Sacar Week o Month de Home (la parte 5 de GH-497 no saca nada de Home), o cambiar cualquier pantalla de Home o `web/src/copy/inicio.ts`.
- Una lista de Stock por fila de semana o de mes, o un Stock histórico.

## Planificado en GH-318

Todavía no está construido. Hasta que salga la parte indicada, las secciones de arriba son lo que hace la app.

Cada pasaje nombra el ADR que lo decide, la parte que lo va a entregar y la oración actual que va a reemplazar. La parte que entrega un pasaje lo saca de acá y edita Comportamiento y Fuera de alcance en el mismo diff.

### Unidades: cantidades vendidas y regaladas por unidad

Decidido en docs/adr/0056-a-stored-quantity-is-a-whole-number-of-hundredths-whatever-the-unit-and-decimals-only-validate-and-display.md; lo entrega la parte de unidades. Las marcas "without cost" por Unit de Analysis ya las entregó la parte 1 de GH-1487 (ver "Marcas de pendiente por Unit"), las de Home la parte 2 (results.md), y la cantidad pendiente por Unit en la respuesta de la API GH-1483 (ver "Lo pendiente en la respuesta de la API").

- Los gramos vendidos de una semana, de un mes y de un producto, y los gramos regalados de un producto, van a pasar a ser un monto por unidad, cada uno con su etiqueta (la línea y la columna Sold de las filas incluidas). Lo regalado de las filas de semana y de mes y de la cabecera del mes no entra: desde la parte 2 de GH-1438 es el Gift cost en plata, por decisión del dueño del 2026-12-13.
- Va a reemplazar: "**Gramos**: gramos vendidos y gramos regalados, como dos cifras."

### Plata

Decidido en docs/adr/0058-money-crosses-the-wire-in-currency-units-as-decimal-and-is-stored-per-business-at-scale-0-or-2-behind-one-adapter-helper.md; lo entrega la parte de plata.

- Las ventas, los Margins y el Profit se van a calcular a partir de montos guardados en la escala del negocio.
- El redondeo de las ventas de cantidad con costo va a pasar por `round_half_up`, que la parte de plata crea en `app/shared/money.py` (ADR-0058).
- Subir los decimales de plata de un negocio va a dejar cada cifra con el mismo valor.
- Va a reemplazar: "**Ventas de gramos con costo**: por Sale line, total de la línea × gramos con costo ÷ gramos de la línea, redondeado al peso con mitad hacia arriba."

### El día del negocio

Decidido en docs/adr/0057-the-business-time-zone-replaces-argentina-days-today-is-worked-out-per-business-and-upkeep-is-due-when-its-last-check-was-not-on-the-business-s-own-today.md; lo entrega la parte de zona horaria.

- Las ventanas, las semanas, la tabla por día de la semana y el hoy de What you have left van a seguir la zona horaria propia del negocio.
- Va a reemplazar: "**Mes elegido**: abre en el mes en curso en hora argentina" y "**Cada día de la semana, de lunes a domingo**: el total de ventas y la cantidad de ventas, según la fecha de cada venta en hora argentina."

### Agrupar por categoría

Decidido en docs/adr/0055-configuration-is-stored-per-business-in-hexagons-split-by-reason-to-change-with-frozen-shared-values-read-through-each-reader-s-own-protocol.md; lo entrega la parte de categorías.

- La tabla del mes elegido se va a poder agrupar por categoría y subcategoría, además de por producto.
- Va a reemplazar: "**Mes elegido**: abre en el mes en curso en hora argentina" y "la pantalla aclara que la tabla de productos suma las ventas del mes menos el envío".
