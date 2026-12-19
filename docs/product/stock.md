## Jobs

**Cuando** compro, cosecho o cuento Stock, **quiero** registrarlo desde el teléfono en pocos toques (fecha, Product, cantidad en la Unit del Product, de dónde vino y cuánto costó), **para** saber cuánto tengo de cada Product, ver que uno se está por terminar antes de que un Customer me lo pida y saber cuánto me costaron los gramos que vendo o regalo.

**Cuando** entra Stock de un Product (lo compré, lo coseché, lo conté o lo ajusté), **quiero** registrar qué entró, cuánto, de dónde vino y, en una Purchase, cuánto pagué, y ver enseguida cuánto me costó cada unidad, **para** confiar en mi Stock y en mi Profit sin rehacer las cuentas a mano. Corregir una Stock entry mal registrada, su fecha incluida, es parte del mismo job: los Lots y costos posteriores se vuelven a calcular (ADR-0009). (GH-1049, el nuevo formulario "Stock came in". Afina el job de stock de BRIEF.md; no es un job nuevo. Hoy el vendedor saca el costo por unidad a mano o en la planilla, y el formulario actual no da ninguna devolución mientras tipea.)

**Cuando** saco gramos de mi propio stock sin venderlos (para convidar en una fiesta y que la gente conozca el negocio, o para consumo propio), **quiero** registrarlo desde el teléfono en pocos toques (fecha, Products y gramos, motivo), **para** mantener bien el stock y ver en el Profit lo que me costó promocionar el negocio y lo que consumí, sin registrar una venta que nadie hizo ni un ajuste que se lee como Stock perdido.

Este job afina el job de stock y el de resultados de BRIEF.md; no es un job nuevo. Antes, el vendedor registraba esos gramos como una Sale without a customer hecha de líneas de Gift (una venta que nadie hizo), como un Adjustment negativo (Stock perdido, contado como faltante) o directamente no los registraba (el stock se iba corriendo hasta que el próximo conteo lo corregía como faltante).

**Cuando** saco stock sin venderlo, **quiero** archivarlo bajo un motivo con mis propias palabras, **para que** Home y Analysis muestren cuánto me cuesta cada tipo de retiro y cuánto baja mi Profit. (GH-318, motivos de retiro. Afina el job anterior para cualquier Business: los motivos dejan de ser fijos en el código y pasan a ser la lista propia del Business, de acuerdo con el criterio 4, "Assume nothing". Antes, un retiro que no encajaba se metía en el motivo fijo más parecido, o no se registraba, y su línea de costo mezclaba cosas distintas.)

**Cuando** saco uno o más Products del stock en un mismo Stock withdrawal, y se miden en Units distintas (gramos, kilogramos, unidades), **quiero** que el total del retiro sea una cifra por Unit, **para** leer cuánto salió de verdad y nunca una suma inventada de kilogramos más unidades. (GH-1376 parte 1. Afina el job de stock de BRIEF.md bajo el criterio 4, "Assume nothing"; no es un job nuevo. Hoy el total del retiro es una sola cifra que suma entre Products; no se nota porque los primeros Businesses trabajan en gramos. En esta parte solo la API lleva la cifra por Unit; las pantallas de retiro la muestran en partes posteriores de GH-1376.)

**Cuando** abro un Stock withdrawal que registré, para revisar qué saqué o porque estoy por eliminarlo, **quiero** ver la cantidad de cada Product en su propia Unit y un total que nunca suma Units distintas, **para** saber exactamente qué salió de mi stock y qué vuelve si lo elimino. (GH-1467 parte 2, dentro de GH-1376 y GH-390. Afina el job de stock de BRIEF.md bajo el criterio 4, "Assume nothing"; no es un job nuevo, y es el mismo para cualquier Withdrawal reason y cualquier Unit. Antes, el detalle mostraba cada línea en gramos y un total que sumaba todos los Products, así que no coincidía con la página de Stock del mismo Product y un retiro de 2 kg y 3 u se leía como una cifra sin sentido.)

**Cuando** reviso lo que me queda de un Product, o miro lo que entró y salió de él, **quiero** que cada cantidad esté escrita en la Unit de ese Product ("1,25 kg", "5 u"), **para** leer mi stock tal como lo cuento, sin hacer cuentas de cabeza y sin confundir un conteo de unidades con gramos. (GH-1378 parte 3. Afina el job de stock de BRIEF.md bajo el criterio 4, "Assume nothing"; no es un job nuevo. Lo sirven acá la lista de Products, en la vista Stock del celular y en la computadora; el bloque de estado de la página de un Product, activo o archivado; su "Stock and entries"; "See all" y "All entries". Antes, el vendedor leía todo en gramos y deducía la medida real del nombre del Product o de memoria. Hoy todo Product está en `gram` y ninguna pantalla deja elegir la Unit, así que nadie ve todavía una diferencia.)

**Cuando** entra Stock o sale sin venderse (lo compré, lo coseché, lo conté o saqué un poco por un motivo propio), **quiero** elegir el Product correcto, y en un retiro el motivo correcto, desde el teléfono en pocos toques, tenga los Products y los motivos que tenga, **para que** el stock por Product quede bien y sepa qué puedo ofrecer. (GH-581, parte 3. Afina el job de stock de BRIEF.md; no es un job nuevo. Antes, el Product se elegía de una lista nativa sin búsqueda que crecía con los Products, el motivo era una fila de opciones para tocar sobre los datos del Business (lo que ADR-0074 prohíbe para un Growable set), un Product guardado que ya no está aparecía como una opción desactivada, y en el teléfono volver podía actuar sobre el formulario en lugar de la lista.)

**Cuando** llevo el negocio desde el teléfono, **quiero** mantener el stock al día desde el teléfono, **para** dejar de llevarlo en la pestaña de stock de la planilla.

**Cuando** llevo el negocio desde el teléfono entre pedidos o en medio de un chat con un Customer, varias veces por día, **quiero** que la app esté ordenada según lo que hago de verdad y con qué frecuencia, **para** volver al Customer en vez de buscar entre menús. (Es el job de navegación, navigation.md. Acá lo sirven "+ Stock entry" y "Take from stock" en Products, a 3 toques como máximo desde cualquier Tab root del celular (Products → Stock → la acción; 2 en la computadora), y el stock de un Product en su propia página.)

**Cuando** necesito registrar una Expense, sacar Stock, ver cómo va el negocio o cambiar una configuración desde el celular, **quiero** encontrarlo donde ya vive ese contexto (Analysis en Home, "Take from stock" en la vista de stock de Products, Settings en el encabezado), **para** terminar en pocos toques sin pasar por un menú que lo junta todo. (GH-651, el retiro de More, navigation.md: acá lo sirve "Take from stock" en Products, junto a "+ Stock entry".)

**Cuando** un Product que cargué por error, o uno con el que ya no trabajo, sigue apareciendo en mis listas y selectores, **quiero** sacarlo desde el teléfono en pocos toques, eliminándolo si nunca se movió y archivándolo si tiene historial, **para que** mis listas muestren solo lo que todavía vendo, ninguna cifra pasada de ventas, stock, costo o Profit cambie, y pueda volver a tenerlo exactamente como estaba si empiezo a venderlo de nuevo. (Acá lo sirve rechazar Stock entries y líneas de retiro nuevas sobre un Archived product, mientras las que ya existen siguen editables; se define en varieties.md.)

Criterios de éxito:

1. **Stock exacto**: el stock de un Product siempre es igual a sus Stock entries menos los gramos vendidos, regalados o retirados, exacto al centésimo, sin corrimientos ni redondeos. Se cumple apenas se registra, edita o elimina una Stock entry o un retiro, y apenas se registra o elimina una Sale.
2. **Un conteo lo corrige**: el vendedor pesa lo que tiene y registra la diferencia como un Adjustment, en más o en menos. Después, el stock que se muestra es igual al conteo. La app nunca se concilia sola.
3. **Costo rastreable y acotado**: cada línea de venta o de Gift y cada línea de retiro sabe de qué Lot o Lots salieron sus gramos, primero el más antiguo, y cuánto costaron.
   - Sumando todos los Draws, el costo tomado de un Lot nunca supera el costo del Lot.
   - Una vez agotado un Lot, los costos tomados de él suman exactamente su costo.
   - Los gramos sin Lot detrás están pendientes, nunca en $0.
4. **Estado visible, sin sorpresas**: Products (la lista y la página de cada Product) dice por sí sola, por forma y palabra y nunca solo por color, cuándo un Product está agotado o por debajo de su umbral, para que el vendedor nunca se entere en medio de una venta. Un Product sin umbral igual muestra agotado. Al lado de la cantidad de cada Product van los Days left al ritmo de los últimos 30 días.
5. **Arranque limpio**: un Business nuevo registra su stock inicial como Stock entries comunes de origen `opening stock` antes de su primera venta. Un Business que trae historial real lo pasa con el Spreadsheet import (#11). No hay regla de fechas entre el stock inicial y las ventas.
6. **Desde el teléfono**: una Stock entry se registra desde el teléfono en menos de un minuto, y todo lo de acá se hace sin llamar a la API a mano.
7. **Retiros, rápidos desde el teléfono**: un retiro se registra en menos de un minuto. Su formulario abre a 3 toques como máximo desde cualquier Tab root (Products, Stock, después "Take from stock"), y en la computadora nunca con más toques que en el teléfono (2).
8. **Los retiros mantienen bien el stock**: una vez que se registra, edita o elimina un retiro, el cambio se ve enseguida en el stock del Product, su estado, sus Days left y su historial, y en los Lots posteriores. Los gramos pendientes están pendientes, nunca en $0.
9. **Un retiro no es una venta ni una pérdida**: la cantidad de ventas, el total de ventas, el Average sale, Sales, el historial de cada Customer y el Cash quedan exactamente como estaban, y el Stock shortfall nunca incluye un retiro. Su costo se muestra solo en la línea de su Withdrawal reason (results.md, analysis.md).
10. **Los Businesses nunca se mezclan** (ADR-0004), ni en los retiros ni en sus motivos ni en las Stock entries.
11. **Nada nuevo sobre un Archived product, nada pasado bloqueado**: una Stock entry o una línea de retiro nueva que nombra un Archived product se rechaza como que ya no está, tanto por la API como por los formularios. Una Stock entry o un retiro que ya nombra un Product archivado después sigue siendo editable y eliminable, y lo conserva. Un formulario abierto mientras un socio archiva un Product no pierde nada de lo tipeado.
12. **Nada cambia para un Business existente** (GH-318, motivos de retiro): ve los mismos retiros, costos, Profit y Cash. El único cambio visible es que "Promotion" ahora dice "Marketing".
13. **Un motivo propio desde el teléfono**: el dueño agrega un motivo en Settings → Withdrawal reasons. La próxima vez que usa "Take from stock", el motivo nuevo aparece junto a los demás y puede registrar un retiro con él.
14. **Una línea por motivo**: Home (Week y Month) y Analysis muestran una línea de costo por motivo, en el orden de la lista del Business, y cada una baja el Profit igual que hoy (results.md, analysis.md).
15. **Encontrar entre muchas** (GH-581, parte 3): con 12 o más Products o motivos, el vendedor encuentra y elige uno en el teléfono tipeando parte de su nombre, sin recorrer toda la lista.
16. **Volver cierra solo la lista**: en el teléfono, abrir una lista y volver cierra solo la lista; el formulario y lo tipeado quedan, y el formulario pide confirmación al salir solo cuando tiene algo tipeado.
17. **No se pierde nada de lo que hacían las pantallas**: la línea de lo que hay en existencia ("It has {quantity} today", en la Unit del Product), el Product fijo del Onboarding, conservar en una edición un Product archivado después, la negativa sobre una línea que ya no está, el aviso de motivo eliminado, las opciones de origen y el signo de un Adjustment tipeado en la cantidad.
18. **Los formularios no engañan**: mientras una lista carga, el campo muestra que carga y nunca un texto de conjunto vacío; con un conjunto vacío, dice dónde se crean las opciones.
19. **El costo por unidad, de una sola fuente** (GH-1049, juzga el formulario terminado): "That is $X each" es siempre el costo pagado dividido por la cantidad, redondeado la mitad hacia arriba a los decimales del Money format, y sale solo de `unitCost`. Nunca es $0, nunca se muestra cuando `unitCost` no da monto, y no se dibuja antes de que la cantidad sea válida, sin un costo mayor que 0 ni mientras carga la lectura del stock o del Product.
20. **Ninguna fecha futura en una edición** (GH-1049): al editar una Stock entry, una fecha posterior al día de hoy del Business nunca se guarda; se rechaza con el mensaje en línea.
21. **Neutral en unidades** (GH-1049): cada palabra del formulario nuevo sale del Copy module (`copy/stock.ts`), sin una "g", un tipo de producto ni una moneda escritos como literal (criterio 4, "Assume nothing").
22. **El total de un retiro, por Unit** (GH-1376 parte 1):
    - registrar, leer y editar un retiro responden `total_quantity_by_unit`, con una entrada por Unit presente, en el orden fijo de las Units y sin las Units en cero;
    - dos Units distintas nunca se suman, y dos líneas en la misma Unit se suman en una entrada;
    - un Product archivado después del retiro sigue contando en su propia Unit;
    - una línea cuya Unit no se encuentra es un error (`UnitMissing`), nunca gram ni otra Unit por defecto;
    - `total_quantity` ya no está en la respuesta: la parte 4 de GH-1376 lo retiró y `total_quantity_by_unit` es el único total del retiro.
23. **Cada cifra de stock, en la Unit de su Product** (GH-1378 parte 3):
    - en la lista de Products (vista Stock del celular y computadora), en el bloque de estado de la página de un Product (también la de un Archived product), en su "Stock and entries", en "See all" y en "All entries", un Product en `kilogram` y uno en `unit` muestran su propia abreviatura en cada cifra de stock y nunca "g", el Stock negativo y en cero incluidos. La abreviatura sola alcanza para leer la cifra;
    - un Product en `gram` no muestra ninguna diferencia visible ("No grams", "No grams since dd/mm", el signo de un Stock negativo y el signo menos de los retiros incluidos); el único cambio es que el espacio entre la cifra y "g" pasa a ser no separable, lo que no se ve;
    - una cantidad ilegible o una Unit desconocida en una respuesta de Stock o de movimientos muestra el estado de error genérico en cada una de esas pantallas, nunca una cifra a medias ni un gramo supuesto.
24. **El detalle de un retiro, en la Unit de cada Product** (GH-1467 parte 2):
    - cada línea se lee en la Unit de su Product ("2 kg", "3 u"), y un retiro que mezcla Units muestra un total con un grupo por Unit, en el orden en que lo manda el servidor ("3 u · 2 kg"); ninguna cifra mezcla Units ni vuelve a gramos;
    - la confirmación de eliminación nombra el mismo total que muestra el detalle;
    - una cantidad que no se puede leer nunca se muestra como 0 ni en gramos: muestra la oración compartida de cantidad ilegible con el Attention icon, y el retiro se puede eliminar igual;
    - en el teléfono, hasta 246 px, cada cifra queda entera y legible: un nombre de Product largo pasa a más líneas, entero, y una cifra nunca se corta ni se achica.

# Stock

Lo que entra a un **Business** (**Stock entries**), lo que sale de él sin una venta (**Stock withdrawals**), lo que tiene en existencia por **Product**, y lo que costó cada gramo vendido, regalado o retirado, tomado de los **Lots** de los que salió, primero el más antiguo. Lo ve solo su Business (ADR-0004). Lee las **Sale lines** de sales y los Products de varieties. Su **Cost of goods sold** alimenta el **Profit** (#7) y los márgenes (#8). El costo de los gramos retirados alimenta el Profit en una línea por **Withdrawal reason**, nunca el Cost of goods sold ni los márgenes. El costo sigue a los Lots tal como están y nunca se congela (ADR-0009). Stock no tiene pestaña propia: se muestra en Products, en la lista y en la página de cada Product (varieties.md). Contra un **Archived product** no se registra nada nuevo, ni una Stock entry ni una línea de retiro (varieties.md, ADR-0032). Los Withdrawal reasons son la lista propia de cada Business, que se edita en Settings → Withdrawal reasons (ADR-0055). El Product de una Stock entry, el motivo de un retiro y el Product de cada línea de retiro se eligen con el **Selector** (selector.md, ADR-0074); el origen de una Stock entry es un **Fixed set**, y el signo de un Adjustment se tipea en la cantidad.

## Comportamiento

### Stock entry

- **Campos**: una fecha, un Product, una cantidad, un origen, un costo total opcional y una nota opcional.
- **Fecha**: por defecto, hoy en hora argentina. Se permiten días anteriores; una fecha futura se rechaza.
- **Product**: tiene que ser uno del propio Business. Cualquier otro id responde 404.
- **Archived products**: una Stock entry nueva que nombra un Archived product se rechaza como que ya no está (`variety.archived`, 404). Una edición puede conservar el Archived product que la Stock entry ya tiene, pero nunca puede pasar la Stock entry a otro Archived product distinto (varieties.md).
- **Cantidad** (el campo Quantity): se tipea en la Unit del Product, nunca en gramos supuestos, con los decimales que esa Unit admite, y nunca es cero.
  - Mayor que cero para Purchase, Harvest y Opening stock: un negativo se rechaza.
  - Un Adjustment puede ser positivo o negativo; el negativo se tipea con signo menos en la cantidad, sin un control de signo aparte. El cero se rechaza igual.
- **Origen**: Purchase, Harvest, Opening stock o Adjustment.
  - Opening stock no tiene límite por Product: es un origen común.
- **Costo total**: en pesos enteros.
  - Obligatorio y mayor que $0 para una Purchase.
  - Opcional para Harvest, Opening stock y un Adjustment positivo; mayor que $0 cuando se da.
  - Se rechaza en un Adjustment negativo.
- **Costo por gramo** (`cost_per_gram` en la lista de movimientos): el costo total dividido por la cantidad en Units enteras del Product, sea cual sea su Unit. Por ejemplo, una Purchase en kilogramos de costo 5000 y cantidad 1,25 responde 4000, y una en unidades de costo 900 y cantidad 3 responde 300 (fijado en GH-1376 parte 1).
- **Nota**: opcional. Se recorta, admite hasta 200 caracteres, y vacía significa que no hay. Nunca se registra en logs, ni se busca, ni se repite en errores.
- **Edición**: todos los campos, el Product incluido, con la misma validación que al registrar. Se confirma antes de guardar.
- **Eliminación**: definitiva, confirmada antes.
- **Stock entries ya consumidas**: ni una edición ni una eliminación se rechazan nunca porque los gramos de la Stock entry ya se hayan usado (ADR-0009). Los gramos que deja de cubrir salen del Lot siguiente, o pasan a ser Pending cost y stock negativo.

### Withdrawal reasons (motivos de retiro)

- **La lista**: cada Business tiene su propia lista de Withdrawal reasons, cada uno con un nombre y una posición.
- **Valores por defecto**: un Business nuevo arranca con "Marketing" y "Own use" en su Stored language, tomados por el puerto `BusinessDefaults` como las Expense categories. Un cambio de idioma nunca los renombra: son datos propios del vendedor.
  - Cada Business existente recibió los mismos dos, en inglés, al actualizarse la app. Cada retiro existente quedó atado al motivo que le corresponde: el que era Promotion, a "Marketing"; el que era Own use, a "Own use". Ningún retiro cambió de motivo y no se reescribió ningún valor guardado; la columna vieja del motivo queda congelada.
  - Cada Business recibe los valores por defecto una sola vez. Un motivo por defecto que se elimina nunca se vuelve a crear.
  - Los dos valores por defecto son motivos comunes, sin ningún trato especial.
- **No es una pérdida**: un Withdrawal reason nunca es una segunda forma de registrar Stock perdido. Los gramos que faltan en un conteo físico siguen siendo un Adjustment negativo y se muestran como Stock shortfall.
- **Nombre**: se recorta, los espacios internos se colapsan, no puede quedar en blanco y admite hasta 60 caracteres. Es único dentro del Business sin importar mayúsculas, minúsculas ni espacios; dos Businesses pueden tener cada uno un motivo con el mismo nombre. Un nombre en blanco, repetido (también uno que un socio acaba de guardar) o demasiado largo se rechaza en línea y se conserva lo tipeado.
- **Agregar**: un motivo nuevo va al final de la lista.
- **Renombrar**: el nombre cambia en todos lados, retiros y períodos pasados incluidos. Las cifras no cambian.
- **Eliminar**: definitivo y confirmado antes. No hay estado archivado.
  - Un motivo sin retiros se puede eliminar.
  - Un motivo con retiros, de cualquier fecha, no se puede eliminar, y la pantalla dice por qué: "It can't be deleted: it still has withdrawals. You can rename it."
  - La lista siempre conserva al menos un motivo. Eliminar el último se rechaza, y la pantalla dice por qué: "It can't be deleted: you need at least one reason."
- **Orden**: cada fila tiene un botón para subir y otro para bajar, sin arrastrar. La primera fila no tiene subir y la última no tiene bajar. Mover intercambia el motivo con su vecino y se aplica enseguida. El orden decide el orden de las opciones de Reason en "Take from stock" y el de las líneas de costo en Home y Analysis.
- Cualquier User del Business puede editar la lista. No hay roles.
- Agregar un motivo desde adentro del formulario de retiro queda afuera: la lista se edita solo en Settings.

### Stock withdrawal (retiro)

- **Campos**: un Withdrawal reason, una fecha, una o más líneas de Product y gramos, y una nota opcional.
- **Motivo**: uno de los Withdrawal reasons del Business. Se fija una vez para todo el retiro, nunca por línea. Es obligatorio y no tiene valor por defecto, ni siquiera cuando el Business tiene un solo motivo: se elige cada vez, y el formulario nunca preselecciona ninguno. Un motivo de otro Business responde 404, igual que uno que ya no existe. Una fiesta que mezcla dos motivos son dos retiros.
- **Fecha**: por defecto, hoy en hora argentina. Se permiten días anteriores; una fecha futura se rechaza. Es el día en que los gramos salieron del stock; no hay retiros planificados ni borradores.
- **Líneas**: cada una es un Product del Business (cualquier otro id responde 404) y gramos mayores que cero con dos decimales como máximo. El mismo Product puede aparecer en varias líneas, sin fusionarse. Un retiro sin líneas se rechaza.
- **Total por Unit** (GH-1376 parte 1): la respuesta de registrar (POST), leer (GET) y editar (PUT) un retiro lleva `total_quantity_by_unit`, una lista con una entrada por Unit presente en sus líneas, en el orden fijo de las Units y sin las Units en cero.
  - Lo arma el caso de uso de stock (`_viewed` en `manage_withdrawals.py`) con `QuantityByUnit`, leyendo la Unit actual del Product de cada línea con `require_units` a través del puerto `VarietyCatalog` del Business. Ningún código de dominio ni de esquema suma cantidades de Products distintos, y dos Units distintas nunca se suman.
  - Dos líneas en la misma Unit se suman en una entrada; una línea cuyo Product se archivó después cuenta igual, en su propia Unit.
  - Si no se encuentra la Unit del Product de una línea, el caso de uso lanza `UnitMissing`: nunca se toma gram ni ninguna otra Unit por defecto.
  - `WithdrawalView` lleva `units` (la Unit de cada Product de las líneas) y `total_quantity_by_unit`; `WithdrawalOut.of(view)` los lee de la vista, así que las tres respuestas tienen la misma forma.
  - `total_quantity`, la suma vieja entre Products, la retiró la parte 4 de GH-1376 de la respuesta, del dominio y del tipo del front (`Withdrawal` en `web/src/api/stock.ts`); `total_quantity_by_unit` es el único total del retiro. Desde GH-1467 parte 2 el detalle de un retiro muestra `total_quantity_by_unit` (ver "El detalle de un retiro" en En pantalla).
- **Archived products** (varieties.md, ADR-0032):
  - un retiro nuevo con alguna línea que nombra un Archived product se rechaza entero como que ya no está (`variety.archived`, 404, tipo `gone`); no se registra nada;
  - una edición se rechaza igual cuando una línea nombra un Archived product que el retiro guardado no tenía ya en alguna de sus líneas (una línea agregada sobre él, o una línea cuyo Product se cambió a él);
  - una edición que conserva un Product que el retiro ya tenía, archivado después, se acepta, y todos los demás campos (fecha, motivo, gramos, nota, otras líneas) se editan como siempre;
  - abrir, editar y eliminar un retiro que toca un Archived product siempre funciona (ADR-0009).
- **Nota**: opcional, recortada, de hasta 200 caracteres; vacía significa que no hay. Nunca se registra en logs, ni se busca, ni se repite en errores.
- **Nunca se rechaza por falta de stock** (ADR-0009). El stock puede quedar negativo y entonces se muestra agotado.
- **No se mueve dinero**: el Cash no se toca. Un retiro nunca es una venta: no está en ninguna cantidad de ventas, total de ventas, Average sale, Sales ni historial de Customer.
- **Edición**: todos los campos (fecha, motivo, líneas, nota), con la misma validación que al registrar. El motivo se puede cambiar a cualquier motivo de la lista. Guardar se confirma antes. Los Lots posteriores se vuelven a calcular.
- **Elegir en el formulario** (GH-581, parte 3): el motivo y el Product de cada línea se eligen con el Selector (selector.md).
  - Una línea guardada cuyo Product se archivó después muestra el nombre guardado con la marca "no longer available"; ese Product no se ofrece y guardar lo conserva.
  - "That is gone." bajo una línea (con role=alert) aparece solo cuando guardar se rechaza con `variety.archived`: la línea conserva su Product por nombre con la marca y guardar queda apagado hasta elegir otro Product de la lista o quitar la línea. Recargar la lista nunca marca una línea ni bloquea guardar por sí solo.
  - Un motivo eliminado mientras tanto (`stock.withdrawal_reason_not_found`) vacía el campo, vuelve a leer la lista y dice "That reason is gone. Pick another."; todo lo demás tipeado queda.
  - Al editar, el campo del motivo está ocupado hasta que llega la lista; el motivo guardado sigue elegido y aparece entonces. Con la lista vacía, el Selector dice dónde crear las opciones ("No reasons yet. Add them in Settings → Withdrawal reasons."; los Products, "No products yet. Add them in the Products tab."), nunca mientras carga.
- **Eliminación**: definitiva, confirmada con "Before deleting", que nombra el motivo por su propio nombre, la fecha y el mismo total por Unit que muestra el detalle (GH-1467 parte 2), por ejemplo "Delete the Marketing withdrawal from 03/10? 3 u · 2 kg go back to stock." para un retiro mixto o "… 5 g go back to stock." para uno solo en gramos, con "No, keep it / Yes, borralo". Cuando el total no se puede leer, la confirmación nombra el motivo y la fecha y dice que lo sacado vuelve al stock, sin ninguna cifra y sin decir "grams" ("Delete the Marketing withdrawal from 03/10? What it took goes back to stock."), con la oración de cantidad ilegible y el Attention icon como su línea de atención; eliminar sigue disponible. Lo retirado vuelve al stock y se reubica en los Lots por fecha.
- Ni una edición ni una eliminación se rechazan porque los gramos del retiro ya se hayan tomado de los Lots (ADR-0009).

### Lots y Cost of goods sold (ADR-0009)

- **Lots**: cada Stock entry positiva es un Lot. Su costo por gramo es el costo total sobre sus gramos.
  - Sin costo registrado, el Lot cuesta $0.
  - Un Adjustment negativo no es un Lot. Sus gramos salen como los de una venta.
- **Orden**: los gramos que salen de un Product (líneas de venta, líneas de Gift, Adjustments negativos y líneas de retiro) se toman primero del Lot más antiguo de ese Product.
  - Los Lots se ordenan por fecha y después por orden de registro.
  - Los gramos que salen siguen el mismo orden: por fecha, y después toma primero el que se registró primero. El motivo de un retiro nunca cambia ese orden.
  - Una Stock entry o un retiro registrados tarde o corregidos ocupan su lugar por su propia fecha, sin importar cuándo se tipearon.
- **Pending cost**: los gramos que salen más allá de todo Lot todavía no tienen costo, nunca $0. Una Stock entry posterior de cualquier origen los cubre en orden de fecha, caiga donde caiga su fecha.
- **Costo de una línea**: el costo de cada Draw es un monto en pesos enteros, redondeado una sola vez sobre todo lo que tomó de todos los Lots, nunca Lot por Lot. Los costos tomados de un Lot agotado suman exactamente su costo.
- **Adónde va el costo de cada Draw**: el de una línea de venta o de Gift es Cost of goods sold; el de un Adjustment negativo es Stock shortfall; el de una línea de retiro es el costo del Withdrawal reason de su retiro. El costo de un retiro nunca entra en el Cost of goods sold, el Stock shortfall ni el Margin de ningún Product.
- **Nunca se congela**: los costos siempre se calculan a partir de las Stock entries, los retiros y las ventas tal como están ahora.
  - Cualquier cambio en ellos se ve en cada costo afectado la próxima vez que se lee.
  - No hay límite de tiempo ni períodos cerrados.
  - Solo se mueven los costos de ese Product: nunca los precios de una venta, los totales de línea, los Payments ni los Balances (ADR-0003, ADR-0007), ni los costos de otros Products.
- **Sobreventa**: registrar una venta, un Gift o un retiro nunca se rechaza por el stock.

### Stock, estado y Days left

- **Stock** de un Product: la suma de los gramos de sus Stock entries, con signo, menos los gramos de sus líneas de venta (Gifts incluidos) y de sus líneas de retiro. Puede ser negativo, y siempre se muestra como cifra.
- **Estado**: se revisa en este orden, y vale el primero que corresponda.
  1. **Sin movimientos**: no se movió nada del Product: ninguna Stock entry, ninguna venta ni Gift y ningún retiro. Su stock es exactamente 0.
  2. **Agotado**: stock ≤ 0. Incluye un Product con ventas, Gifts o retiros pero sin Stock entry, y uno cuyas Stock entries suman 0 (ADR-0009: la sobreventa se muestra agotado enseguida). Muestra la fecha del movimiento (un retiro incluido) después del cual el stock quedó en 0 o menos ("No grams since 30/09" en un Product en `gram`, "Out since 30/09" en cualquier otra Unit); para un Product sin Stock entries, es el día de su primera venta, Gift o retiro.
  3. **Bajo**: stock > 0 y por debajo del Low-stock threshold del Product.
  4. **Ok**: en cualquier otro caso.
- **Low-stock threshold**: opcional, por Product, mayor que cero, con hasta dos decimales. Se fija o se desactiva en la página del Product, en "Low stock warning". Sin umbral, un Product nunca está bajo, pero igual puede estar agotado.
- **Days left**: stock ÷ (gramos vendidos, regalados o retirados en los últimos 30 días, hoy incluido, ÷ 30), redondeado hacia abajo a días enteros. No se muestra nada cuando el stock es ≤ 0 o cuando no salió ningún gramo en esos 30 días.
- **Total**: la suma del stock de todos los Products. La API lo responde; ninguna pantalla lo muestra.

### En pantalla (en Products y Settings)

![Products en el teléfono, con "+ Stock entry" y "Take from stock"](../assets/screens/Variedades.webp)

![El detalle de un retiro en el teléfono](../assets/screens/RetiroDetalle.webp)

- **No hay pestaña Stock.** El stock vive en Products (varieties.md, navigation.md); el path viejo de Stock responde como una dirección desconocida (navigation.md, Direcciones retiradas).
- **Cada cifra de stock en la Unit de su Product** (GH-1378 parte 3): en la lista de Products (vista Stock del celular y computadora), en el bloque de estado de la página de un Product (también la de un Archived product), en "Stock and entries", en "See all" y en "All entries", cada cantidad se escribe con `checkedQuantityText` y la Unit que trae su propia fila de la respuesta de Stock o de movimientos ("1,25 kg", "5 u", "133 g"), nunca la del Product leído aparte y nunca una Unit por defecto.
  - La cifra y su abreviatura van unidas por un espacio no separable, así que nunca se parten entre líneas: solo la cifra entera pasa a la línea siguiente. En un Product en `gram` el texto se lee igual que antes.
  - Un Stock negativo o en cero se muestra como cualquier otra cifra, en el mismo lugar y estilo, con la abreviatura y el signo que escribe `formatQuantity` (el guion, igual para toda Unit). El estado agotado se distingue por su palabra y su forma, nunca cambiando el estilo de la cifra.
  - **Una respuesta ilegible se rechaza entera**: `api/stock.ts` (`refuseUnreadable`, en la lectura del Stock, la del Stock de los Archived products y la de los movimientos) rechaza toda la llamada con `UnreadableAnswer` cuando alguna cantidad no es un número exacto de centésimos o alguna Unit no es una de las siete. Es seguro porque el servidor siempre manda centésimos exactos. La pantalla muestra su estado de error genérico: nunca una cifra a medias, una fila caída o en blanco, ni un gramo supuesto. Un movimiento ilegible lleva a toda la página del Product a ese estado, no solo a su sección de stock. New sale trata una lectura de Stock fallida como resuelta y solo pierde sus avisos de stock; el formulario de Stock entry muestra su error de lectura de siempre. El detalle de un retiro es la excepción: ahí cada cifra ilegible se trata sola (ver "El detalle de un retiro").
- **Por Product**, en la lista de Products y arriba de su página: su cantidad en la Unit del Product, su marca de estado y su detalle, más los Days left.
  - El detalle de un Product agotado o sin movimientos, solo en la lista, lo elige únicamente `soldOutWordingFor(unit)`, nunca un texto de la API: un Product en `gram` dice "No grams" o "No grams since 30/09", y cualquier otra Unit dice "Out" o "Out since 30/09" (por ejemplo "0 kg · Out since 30/09"). Los demás detalles son "You are warned below 20 g", "At the pace of the last 30 days", y "Add its first entry" solo cuando no tiene movimientos.
  - La página de un Product, activo o archivado, conserva su bloque de estado de tres filas sin línea de agotado (GH-1476, diseño 1, respuesta A).
- **Marcas de estado** (`MarcaEstado`): se distinguen por forma y palabra, nunca solo por color.
  - cuadrado = agotado, como el chip invertido, no rojo;
  - círculo lleno = bajo;
  - círculo vacío = ok.
- **"Stock and entries"** en la página de un Product: sus últimos 3 movimientos (Stock entries y retiros) y "See all" para todos los movimientos de ese Product, la fecha más reciente primero y después el registrado más recientemente primero.
  - Una fila de Stock entry muestra su cantidad en la Unit del Product; un Adjustment negativo muestra su propio signo una sola vez, con la abreviatura.
  - Una fila de retiro muestra su fecha, el nombre actual de su Withdrawal reason y la cantidad de ese Product en él, como magnitud positiva con un solo signo menos U+2212 adelante y la abreviatura de su Unit (por ejemplo "−5 g", "−2 kg"): la salida se dice con palabra y signo, nunca con color, y nunca lleva un segundo signo. Un retiro que toca varios Products se muestra en la página de cada uno.
- **"All entries"**, al pie de Products: un detalle ("‹ Products") con cada Stock entry del Business, con fecha, Product, origen, cantidad en la Unit de su Product, costo total y costo por gramo, la fecha más reciente primero y después la registrada más recientemente primero. Cada una se puede editar o eliminar. Lista solo Stock entries, nunca retiros; no hay una lista de retiros de todo el Business. "See all" usa las mismas filas (`EntryRows`) y las mismas reglas de Unit y de signo.
  - Su estado vacío: "No stock entries · Enter your initial stock or a purchase".
- **Stock entry nueva** (`EntradaStock`), un formulario (navigation.md): "Close", y una confirmación al salir con algo tipeado.
  - Se abre desde "+ Stock entry" en Products (el vendedor elige el Product), desde "+ Entry" en la página de un Product (con ese Product ya elegido, y con "Initial stock" preseleccionado como origen cuando el Product todavía no tiene Stock entries) y desde el paso de stock del Onboarding (`StockStep`, con su Product ya fijo por el paso anterior).
  - fecha (con hoy), Product (con su línea "It has {quantity} today"), Quantity, origen, costo total y nota, en ese orden;
  - **Product**: un Selector obligatorio sobre los Products sin archivar, en orden por nombre, que recibe como `loading` el estado de la consulta de Products (pendiente, o fallida sin datos; nunca una recarga en segundo plano, que no cierra una lista abierta). La línea "It has {quantity} today" va debajo del campo, con la cantidad que tiene su fila de Stock, escrita en la Unit de esa fila (ver "Quantity", abajo).
    - Abierto desde la página de un Product, el Selector llega con ese Product elegido y se puede cambiar por otro. Un Product preseleccionado (`?variety=<id>`) que no está en la lista cuenta como ninguno elegido.
    - En el paso de stock del Onboarding el Product se muestra como texto fijo, sin Selector, y "Initial stock" es la única opción de origen, fija: ahí nunca se abre una lista ni aparece el texto de conjunto vacío.
  - **Editar una Stock entry cuyo Product ya no está en la lista** (archivado después): el campo muestra el nombre guardado del Product con la marca "no longer available" (`selected`), y ese Product nunca se ofrece. Guardar otros cambios (cantidad, fecha, costo, origen) conserva el Product guardado: la marca es solo información (ADR-0009). Elegir otro Product la reemplaza.
    - Si falla la consulta que trae el nombre del Product archivado, en lugar del Selector, bajo la misma etiqueta "Product", aparece el aviso de sin conexión o de error, que al tocarlo reintenta solo esa consulta; el campo no queda ocupado y guardar igual envía el Product guardado.
  - **Quantity** (`QuantityField`), entre el Product y el origen: la cantidad en la Unit del Product, con su abreviatura al lado y los botones de uno menos y uno más. La Unit sale del Product elegido, de las listas de Products activos y archivados; nunca se toma gram por defecto.
    - **El rótulo** es la Unit en plural con mayúscula ("Grams", "Kilograms"), o "Quantity" mientras no hay Unit. Es un texto aparte: el campo nunca queda dentro de una etiqueta.
    - **El nombre accesible** es "Quantity of {product} in {unit plural}". Sin Product es "Quantity", y con Product pero sin Unit, "Quantity of {product}"; nunca con el lugar del Product vacío.
    - **Pisos por origen**: bajo Purchase, Harvest y Opening stock solo se acepta un valor mayor que cero, y el negativo se rechaza; bajo Adjustment se acepta un negativo. El cero se rechaza en todos los orígenes. Cambiar el origen vuelve a juzgar lo ya tipeado con el piso nuevo.
    - **Un solo rechazo**, en el lugar bajo el campo, con estas palabras:
      - "Enter a quantity above 0." (Purchase, Harvest y Opening stock: cero, un negativo, un campo vacío o un texto ilegible);
      - "Enter a quantity other than 0." (Adjustment: cero, un campo vacío o un texto ilegible);
      - "{unit plural} take whole numbers only." o "{unit plural} allow up to {count} decimals." (con la Unit en plural y con mayúscula; "decimal" cuando es uno), para más decimales de los que admite la Unit; es el único rechazo que se muestra en ese caso;
      - "Enter a smaller quantity." para un número demasiado grande.
    - **Un rechazo del servidor** (`quantity.too_many_decimals` o `stock.grams_invalid`) usa las mismas palabras del campo, para la Unit y el piso del momento, en ese mismo lugar y nunca en el mensaje general del formulario; jamás muestra el `detail` de la API. Con una Unit que no se conoce, el rechazo es el genérico, "Check the details and try again.". Cualquier otro código sigue por el mensaje general del formulario.
    - **Sin una Unit conocida no se manda nada**: mientras carga la Unit, el campo está ocupado y no muestra rechazo; si el Product no está en ninguna lista, o la lectura falló, guardar muestra el rechazo genérico una sola vez y no arma ninguna solicitud.
    - **Enter** en Quantity pasa al control que sigue (el origen elegido, o Total cost en el Onboarding) y nunca guarda; durante una composición de texto no hace nada. Enter en Total cost sí guarda.
    - **Qué fija esto**: `web/src/screens/stockEntryQuantity.test.ts`, `useStockEntryQuantity.test.ts`, `StockEntryForm.quantity.test.tsx` y `web/src/copy/readers/quantityRefusal.test.ts`.
  - origen: Purchase · Harvest · Initial stock · Adjustment, como opciones para tocar. Es un Fixed set declarado en `web/src/components/fixedSets.ts` (`STOCK_ENTRY_ORIGINS`) con el motivo "fixed set: Stock entry origins"; su aspecto y su comportamiento no cambian. Es el único Fixed set del formulario: el signo de un Adjustment no tiene control propio;
  - costo total, con "Required for a purchase";
  - nota;
  - la línea del costo por Unit antes de guardar, "It comes to $ X per {unit name}", con el nombre de la Unit en minúscula (`UNIT_TEXT[unit].nameLower()`) y solo con una cantidad válida y un costo: para gram es exactamente "It comes to $ 8.500 per gram", y para kilogram, "per kilo" (nunca "per kilogram"). No se muestra cuando el costo por Unit redondea a cero. Lo fija `web/src/copy/readers/unitCostPreview.test.ts` y `StockEntryForm.quantity.test.tsx`.
- **Take from stock**, el formulario de retiro, un formulario (navigation.md): "Close", sin barra ni +, y una confirmación al salir con algo tipeado. Sigue el estándar del teléfono para campos y zonas de toque (#80).
  - Se abre desde el "Take from stock" secundario de Products (con el ícono `salidaStock`, justo después de "+ Stock entry", en todos los estados de la pantalla, en teléfono y computadora), sin Product elegido, y desde "Take from stock" en la página de un Product, con ese Product ya elegido. Desde GH-651 no hay More: en el teléfono, el de Products es la entrada a 3 toques desde cualquier otra pestaña (Products → Stock → "Take from stock"). La página de un Archived product no ofrece "Take from stock".
  - motivo, fecha (con hoy), una o más líneas de Product y gramos, y nota.
  - **Reason**: un Selector obligatorio sobre los Withdrawal reasons del Business, en el orden de su lista, leídos de la API al abrir el formulario y con el estado de esa consulta como `loading`. Ninguno arranca elegido, ni siquiera con un solo motivo, y "Save the withdrawal" queda desactivado hasta que se elige uno; no se pierde nada de lo tipeado. Si la API igual recibe un retiro sin motivo, lo rechaza con "Pick a reason.".
  - **Product de cada línea**: un Selector obligatorio que ofrece solo Products sin archivar. Un Product elegido en una línea se sigue ofreciendo en las demás, en el mismo orden y sin excluir nada. Si se abre con un Product preseleccionado que está archivado o no existe (`/withdrawals/new?variety=<id>`), el formulario abre sin Product elegido, como si se hubiera abierto sin ninguno; no se registra nada contra ese Product y no se muestra ningún mensaje por él.
  - Editar abre el mismo formulario con el retiro cargado y su propio motivo elegido; mientras la lista de motivos se carga, el campo Reason se muestra ocupado y el motivo guardado sigue elegido, nunca se borra, y aparece al llegar la lista. Guardar una edición se confirma antes.
  - **Editar un retiro que toca un Product archivado después**: cada línea así muestra en su Selector el nombre guardado de su Product con la marca "no longer available" (`selected`), y ese Product nunca se ofrece. El vendedor puede conservarla (guardar funciona), elegir otro Product sin archivar o quitar la línea.
  - **Un Product archivado mientras el formulario está abierto** (lo archivó un socio): guardar se rechaza con `variety.archived`, según la regla "That is gone" de accounts.md:
    - el formulario queda abierto y no se borra nada de lo tipeado, incluido el Product de cada línea culpable, que se sigue mostrando por su nombre con la marca "no longer available";
    - debajo de cada línea culpable se muestra "That is gone." (role=alert, atado al campo con `aria-describedby`), y la lista de Products se actualiza con el Selector ocupado, sin desmontarlo;
    - el formulario no se puede volver a guardar mientras una línea culpable siga nombrando el Product archivado: el vendedor elige otro Product o quita la línea, y eso borra su mensaje.
  - **Un motivo eliminado mientras el formulario está abierto** (lo eliminó un socio): guardar se rechaza con `stock.withdrawal_reason_not_found`, según la misma regla "That is gone" de accounts.md. El formulario queda abierto con todo lo tipeado, la lista de motivos se actualiza, Reason queda vacío y el campo muestra "That reason is gone. Pick another." con role=alert y el Attention icon.
- **Conjuntos vacíos y carga en los dos formularios**:
  - sin Products en la lista (un Business nuevo, o todos archivados), la lista del Selector de Product muestra "No products yet. Add them in the Products tab." (`emptyStates.selectorNoVarieties`), en los dos formularios;
  - sin motivos, la lista de Reason muestra "No reasons yet. Add them in Settings → Withdrawal reasons." (`emptyStates.selectorNoReasons`); es una red de seguridad, porque la lista de motivos siempre conserva al menos uno;
  - estos textos aparecen solo después de una carga exitosa. Mientras una lista carga, o después de una carga fallida, el campo queda ocupado (`aria-busy`, esqueleto) sin ningún texto de conjunto vacío, y el manejo de errores de la pantalla dice qué falló.
- **Historial, volver y Escape** en `EntradaStock` (desde Products o desde la página de un Product), en el `StockStep` del Onboarding y en `WithdrawalFormRoute` (nuevo y edición), cada uno con un `SheetStackProvider` en su raíz:
  - un formulario sin nada tipeado: volver va a la pantalla madre;
  - un formulario con algo tipeado: volver abre la confirmación al salir;
  - con una lista del Selector abierta en el teléfono: volver cierra solo la lista y conserva lo tipeado; un segundo volver abre la confirmación si hay algo tipeado;
  - en la computadora, Escape con el desplegable abierto cierra solo el desplegable;
  - el `StockStep` no tiene Selector, así que ahí valen solo los dos primeros casos.
- **El detalle de un retiro**, abierto desde su fila: un detalle (navigation.md), con la barra o la barra lateral y un "‹" de regreso a la página del Product desde la que se llegó (Products cuando no hay historial), y, en el celular, con el + de la barra. Muestra la fecha, el nombre actual del motivo ("Reason: Marketing"), el total, cada línea y la nota, con "Edit" y "Delete", también cuando el Product de una línea está archivado.
  - **Líneas en la Unit de su Product** (GH-1467 parte 2): cada línea muestra el nombre de su Product y su cantidad con `quantityText(line.quantity, line.unit)`, en Tabular figures ("2 kg", "3 u", "5 g"), nunca en gramos supuestos.
  - **Fila Total**: el tercer dato del retiro (`retiro__dato`), "Total" (`STOCK_TEXT.withdrawalTotalLabel`), después de los otros dos. Se muestra siempre, también en un retiro de una sola línea. Escribe un grupo por Unit de `total_quantity_by_unit`, en el orden en que lo manda el servidor (el orden fijo de las Units: unit, gram, kilogram…), así que 2 kg y 3 u se leen "3 u · 2 kg". La pantalla nunca ordena ni suma, y nunca lee `total_quantity`.
  - **Una sola lectura del total**: `totalText` se llama una vez por dibujo y ese mismo resultado alimenta la fila Total y la confirmación de eliminación; `WithdrawalDetailBehind.tsx`, la imagen que queda detrás del formulario de edición, hace su propia única llamada y dibuja con el mismo `WithdrawalFacts`. `totalText` nunca lanza un error.
  - **Cada cifra sola**: una línea cuya cantidad o Unit no se puede leer (Unit faltante o desconocida, cantidad que no es un número exacto de centésimos) muestra, solo ella, el `QuantityCantBeShown` compartido (`STOCK_TEXT.quantityCantBeShown`, con el Attention icon) en lugar de su cifra, y se marca como línea sin cifra (`retiro__linea--sin-cifra`). Un total ilegible (una lista vacía o en cero incluida) muestra lo mismo en la fila Total. Las cifras legibles quedan; el total nunca se deduce de las líneas ni una línea del total, y ninguna se muestra como 0 ni en gramos. A diferencia de las lecturas de Stock, la lectura de un retiro no se rechaza entera.
  - **Total ilegible y eliminación**: en el detalle, la oración de cantidad ilegible con el Attention icon está en la fila Total, sin un segundo aviso aparte en la pantalla; "Delete" sigue disponible, y la confirmación (`deleteWithdrawalWithoutQuantity`) nombra el motivo y la fecha, dice que lo sacado vuelve al stock sin ninguna cifra ni la palabra "grams", y lleva `STOCK_TEXT.quantityCantBeShown` como su línea de atención.
  - **En el teléfono** (solo `.retiro__linea`): el nombre del Product pasa a más líneas, entero, también partido dentro de una palabra sin espacios, y nunca se corta con "…"; la cifra nunca se achica; una línea sin cifra puede pasar a una segunda línea, y su oración queda entera dentro de esa línea; un total con varias Units se parte entre grupos, cada grupo entero ("2 kg" nunca se separa) y ninguno cortado con "…". Vale hasta 246 px.
  - Ningún parámetro ni texto del Copy module de este detalle lleva el nombre de los gramos, y no tiene parte "without cost".
- **Settings → Withdrawal reasons** (`/settings/withdrawal-reasons`):
  - **Entrada**: una fila "Withdrawal reasons" en el grupo Business de Settings, debajo del nombre del Business, con su ícono, la etiqueta y una flecha, hecha con la fila de entrada común de Settings. La pantalla tiene "Close" y el regreso del teléfono sigue el historial.
  - **Arriba**: el título y la línea "The reasons you pick when you take stock out without selling it."
  - **Filas**: cada motivo del Business en el orden de su lista. Por fila: el nombre (cortado con puntos suspensivos si es largo); los botones "Up" y "Down" con texto visible y nombres accesibles "Move <name> up" y "Move <name> down" (la primera fila no tiene "Up" y la última no tiene "Down"); y "Rename" y "Delete", visibles con ícono y texto. Cada botón mide al menos 44×44.
  - **Agregar y renombrar**: "Add reason", al pie de la lista, abre una Sheet ("Add reason") con un solo campo de nombre y la acción principal fija abajo; "Rename" abre la misma Sheet ("Rename reason") con el nombre ya cargado. "Close", Escape y el gesto de volver la cierran sin guardar nada. Las negativas se muestran en línea dentro de la Sheet y conservan lo tipeado: "Write a name.", "Use 60 characters or fewer." y "You already have a reason with that name.". Al guardar, la lista se vuelve a leer de la API.
  - **Mover**: se aplica con un toque y la pantalla muestra la lista que responde la API. Mientras se guarda, los botones de mover quedan desactivados. Si falla, dice "The order wasn't saved. Try again."; si el motivo ya no está, la lista se vuelve a leer.
  - **Eliminar**: "Delete" pregunta "Delete the reason <name>?". Las dos negativas ("It can't be deleted: it still has withdrawals. You can rename it." y "It can't be deleted: you need at least one reason.") se muestran como un aviso en pantalla debajo de la lista, con el Attention icon al lado de la oración, y el dueño sigue en la pantalla.
  - **Estados**: cargando, con la lista (nunca hay estado vacío: la lista siempre tiene un motivo), sin conexión y error con reintento, con los componentes comunes.
- **Editar una Stock entry**: guardar se confirma antes.
- **Eliminar una Stock entry**: se confirma con "Before deleting", que nombra la fecha, el Product y los gramos. Esta confirmación, en el formulario de edición de la Stock entry (`StockEntryForm.tsx`), sigue escribiendo la cantidad con `formatGrams`, en gramos, hasta #1376. Es la única brecha de la Stock entry que sigue en gramos; la de "See all" y "All entries" (`EntriesList.tsx`) ya la escribe en la Unit del Product.
- **Pending cost**, donde se muestre el costo de una línea:
  - "Pending cost" cuando no hay ninguna parte de la línea con costo;
  - la parte con costo más "and N g without cost" para una línea partida;
  - un Gift dice "Gift".
- **Toasts**: "Entry saved", "Entry deleted", "Warning saved", "Withdrawal saved", "Withdrawal deleted", "Reason saved" y "Reason deleted". Ninguno lleva gramos, montos ni nombres.
- **Las negativas** de los formularios se muestran en línea y conservan lo tipeado.
- **Una Stock entry, un retiro o un motivo que ya no está** siguen la regla "That is gone." de accounts.md: abrir uno ofrece volver a su pantalla madre ("Back to Products" para Stock entries y retiros); guardar, eliminar o confirmar sobre él muestra "That is gone. The list is up to date.", y en Withdrawal reasons la lista se vuelve a leer.
- **Pinned catalog**: registrar, editar o eliminar una Stock entry o un retiro dispara la Upkeep (pinned-catalog.md). Editar los motivos no la dispara: el Catalog no los muestra.

### Restricciones

- Cada tabla de stock, de retiro y de Withdrawal reason lleva `business_id`, y se lee solo a través de un repositorio hecho para un único Business. El Business sale de la Session.
- Cada ruta entra en el barrido de aislamiento, en la prueba de rutas protegidas y en la prueba de migración de pertenencia. Un motivo de otro Business responde 404 tanto en el path como cuando se usa como motivo de un retiro.
- La Business removal exporta y elimina los retiros, sus líneas y los Withdrawal reasons mediante la reflexión de esquema de ADR-0015.
- La migración de los motivos solo agrega la tabla, la columna nueva del retiro y las filas por defecto, y llena la columna nueva a partir del valor viejo; nunca cambia el valor de una columna existente, y el comparador M3 compartido de `tests/migrations/` lo prueba.
- Las negativas llevan códigos de `contract.json` (ADR-0008) y nunca repiten la nota, los gramos, los montos ni los nombres (ADR-0005). Un Archived product nombrado por una Stock entry o una línea de retiro nueva responde el `variety.archived` que ya existe en varieties (tipo `gone`); no hay un código propio de retiros para eso.
- Una cifra de la API que suma cantidades de varios Products es una lista `*_by_unit` armada con `QuantityByUnit` en `app/stock/application`; ningún código de dominio ni de esquema suma cantidades de Products distintos, y dos Units distintas nunca se suman (GH-1376).
- En el front, `WithdrawalLine.unit` es obligatorio y `Withdrawal` lleva `total_quantity_by_unit: { unit, quantity }[]` (GH-1467 parte 2). El fixture compartido `withdrawal` (`web/src/api/fixtures/withdrawal.json`) conserva su única línea en gramos, con `unit` y `total_quantity_by_unit`, porque las pruebas del formulario de retiro de #1516 lo leen como el retiro guardado; `tests/test_contract_shapes.py` lo sostiene sin editarse y no se agrega un segundo fixture. El retiro mixto en kilogramos y unidades de las pruebas del detalle y de los estados del Mobile check sale de un único módulo de prueba de solo literales (`web/src/mobile-standard/withdrawalMixed.ts`), tipado contra `Withdrawal`, con su `total_quantity_by_unit` escrito en el orden del enum del servidor (nunca calculado ni ordenado) y su `total_quantity` igual a la suma del servidor; la forma real la prueban el caso e2e contra la API y M12.
- Ningún código del front lee una Unit faltante como gram: no hay `?? 'gram'` ni vuelta a `formatGrams` para un Product cuya Unit mandó la API. Ninguna pantalla bajo `web/src/screens` lanza un error al dibujar una cifra de la API; la cantidad ilegible se rechaza antes, en `api/stock.ts` (GH-1378 parte 3), salvo en el detalle de un retiro, donde la muestra el `QuantityCantBeShown` compartido en el lugar de esa sola cifra (GH-1467 parte 2).
- `web/src/architecture/quantityImports.test.ts` fija qué archivos de stock todavía pueden importar los formateadores de gramos de `format/money`: `QUANTITY_FILES` (VarietyRows, VarietyStockSection, ProductStateBlock) solo puede crecer y ninguno importa `formatGrams` ni `formatQuantity` de `format/money`; el barrido de `screens/varieties/` falla ante cualquiera de esos imports fuera de `ALLOWED_UNTIL`, que solo puede achicarse (VarietyThresholdSection y VarietyRemoval hasta #1377, PriceRows hasta GH-390); `EntriesList` queda fijado a exactamente un import y una llamada de `formatGrams`, la de la confirmación de eliminación; y, desde GH-1467 parte 2, un bloque propio fija que `WithdrawalDetail`, `WithdrawalFacts` y `WithdrawalDetailBehind` no importan ningún formateador de cantidades de `format/money` ni nombran `formatGrams`.
- Cuando un cambio de texto de cantidad mueve un localizador de la suite e2e, la misma tarea migra cada uso (con `\s` donde va el U+00A0) y nunca vuelve a poner el texto viejo, ni visible ni oculto (D-69509906).
- Ninguna nota, gramo, monto ni nombre de motivo va a los logs, la consola ni el almacenamiento del navegador.
- Todo texto nuevo de pantalla sale del Copy module, en el Product language; los motivos por defecto no llevan ninguna palabra propia de un solo tipo de negocio.
- El Product y el Withdrawal reason son Growable sets: se eligen solo con el Selector, nunca con chips, opciones para tocar ni un `<select>` nativo (ADR-0074). Solo el origen de una Stock entry, un Fixed set, se muestra como chips. Ningún conjunto leído de los datos del Business se declara en `fixedSets.ts`, y tampoco se declara ahí un conjunto para el signo de un Adjustment, que no tiene control propio.
- El Mobile check tiene los estados `stock-entry/variety-selector-open` (con 12 Products, así aparece la búsqueda), `stock-entry/edit-archived-variety`, `stock-entry/edit-archived-variety-failed`, `withdrawal/reason-selector-open` y `withdrawal/line-archived-variety`, y desde GH-1467 parte 2, a 320 y 246 px, el detalle de un retiro con líneas en kg y en u, un nombre de 60 caracteres sin espacios y un total de tres Units con cifras de nueve dígitos; su confirmación de eliminación; y un detalle con una línea y un total ilegibles. Las listas de infractores no tienen ninguna entrada de `EntradaStock` que el cambio al Selector dejó obsoleta, ninguno de estos cambios agregó una, y una falla se arregla, nunca se lista.

## Métricas

- **Stock exacto (criterios 1, 8)**: después de cada tipo de operación (registrar, editar o eliminar una Stock entry o un retiro; registrar o eliminar una venta), el stock es igual a lo que entró menos lo que salió, al centésimo. 100% de aprobación.
- **El conteo corrige (criterio 2)**: un stock N más un Adjustment de (conteo − N) da el conteo, con los dos signos.
- **Conservación de los Lots (criterio 3)**: para cada Lot, los gramos tomados son ≤ sus gramos y el costo tomado es ≤ su costo, y los dos son iguales una vez agotado el Lot, retiros incluidos. Un Draw que abarca varios Lots se redondea una sola vez. Los gramos pendientes nunca se costean en $0.
- **Recálculo (criterios 3, 8)**: una Stock entry o un retiro con fecha atrasada, editados o eliminados mueven los costos solo de ese Product. Los precios, los totales de línea, los Payments y los demás Products no cambian. 100% de aprobación.
- **Sobreventa (criterio 3)**: una venta o un retiro que supera el stock se registra. El stock queda negativo y el estado dice agotado.
- **Estado (criterio 4)**: la matriz de nada movido (sin movimientos), ventas sin Stock entries (agotado), solo un retiro (no "sin movimientos"), Stock entries que suman 0 (agotado), bajo, ok y sin umbral, más Days left contando los gramos retirados y "No grams since" siguiendo la fecha de un retiro: 100%. Ningún estado se dice solo por color.
- **Stock entry desde un Product**: una Stock entry empezada desde la página de un Product llega con ese Product elegido en el Selector, que se puede cambiar, y con "Initial stock" preseleccionado solo cuando no tiene Stock entries.
- **Ni venta ni pérdida (criterio 9)**: después de registrar un retiro de cualquier motivo, 0 diferencias en el total y la cantidad de ventas, el Average sale, Sales, el Balance y la cuenta de cada Customer, el Cash, el Stock shortfall, y el Margin y los gramos vendidos o regalados de cada Product.
- **Matriz de validación de retiros**: gramos en cero o menos, más de dos decimales, una fecha futura, un motivo faltante, un motivo de otro Business, ninguna línea, una nota de más de 200 caracteres y un Product de otro Business dan cada uno su propia negativa con código, que nunca repite lo ingresado.
- **Archived products, API (criterio 11)**: por HTTP, 100% de aprobación:
  - un retiro nuevo con una línea sobre un Archived product responde 404 `variety.archived` y escribe 0 filas;
  - una edición que agrega una línea sobre un Archived product que el retiro guardado no tenía, o que mueve una línea a él, responde lo mismo y no cambia nada;
  - una edición que conserva un Product que el retiro ya tenía, archivado después, se acepta, con sus gramos, fecha, motivo y nota cambiados como se enviaron;
  - abrir y eliminar un retiro que toca un Archived product funcionan;
  - la misma matriz para Stock entries (nueva rechazada, conservada aceptada, movida a otro archivado rechazada).
- **Archived products, formulario (criterios 11, 17)**: pruebas de Testing Library, 100% de aprobación:
  - `/withdrawals/new?variety=<id archivado>` abre sin Product elegido;
  - editar un retiro con una línea sobre un Product archivado después muestra en su Selector el nombre de ese Product con la marca "no longer available", no lo ofrece y guarda conservándolo; lo mismo para una Stock entry editada, que además, si falla la consulta del nombre, muestra el aviso con reintento y guarda conservando el Product;
  - un guardado rechazado con `variety.archived` deja el formulario abierto con cada campo, incluidos el Product de la línea culpable y su nombre con la marca, muestra "That is gone." debajo de esa línea y deja guardar deshabilitado hasta que se elija otro Product o se quite la línea. Ninguna prueba afirma que el campo de Product de la línea culpable se vacía.
- **M1, nada cambia para un Business existente (criterio 12)**: el comparador M3 no muestra ningún cambio en ninguna columna que existía antes de la migración. Sobre una historia sembrada, cada retiro, el costo de cada motivo, el Profit y el Cash dan lo mismo antes y después, en Home y en Analysis: 0 diferencias. La única etiqueta que difiere es "Promotion" → "Marketing".
- **M2, un motivo propio desde el teléfono (criterio 13)**: la corrida de punta a punta del front, en tamaño teléfono, entra a Settings → Withdrawal reasons y agrega un motivo. Después abre "Take from stock", encuentra el motivo nuevo al final de la lista del Selector de Reason sin nada preseleccionado, registra un retiro con él y lee su línea de costo en Week de Home.
- **M3, una línea por motivo (criterio 14)**: la métrica de acuerdo de results.md y analysis.md, sobre una historia con tres o más motivos, uno renombrado, uno reordenado y uno con gramos pendientes.
- **M4, reglas de la lista**: pruebas con TestClient de agregar, renombrar, subir, bajar y eliminar; de un nombre en blanco, uno repetido sin importar mayúsculas ni espacios y uno de más de 60 caracteres; de eliminar un motivo con retiros y de eliminar el último. 100% de aprobación. Las pruebas del front cubren las negativas, los toasts, los nombres accesibles de los botones de mover y un motivo que ya no está mientras el formulario de retiro está abierto (el campo se vacía, lo demás queda y aparece "That reason is gone. Pick another.").
- **M5, encontrar entre muchas (criterio 15)**: pruebas de vitest con la API simulada en fetch, con 12 o más Products y 12 o más motivos sembrados. En cada formulario hay un Selector, y no hay ningún grupo de radio, botón `aria-pressed` ni `<select>` nativo, salvo las opciones de origen de la Stock entry. Tipear parte de un nombre en la búsqueda deja elegirlo. 100% de aprobación.
- **M6, volver cierra solo la lista (criterio 16)**: para `EntradaStock` desde la página de un Product y en edición, y para `WithdrawalFormRoute` nuevo y edición: sin nada tipeado, volver va a la pantalla madre; con algo tipeado, volver abre la confirmación; con la lista abierta, volver cierra solo la lista y conserva lo tipeado, y un segundo volver abre la confirmación si hay algo tipeado; en la computadora, Escape con el desplegable abierto cierra solo el desplegable. Para el `StockStep`, que no tiene Selector, solo los casos sin nada tipeado y con algo tipeado. 100% de aprobación.
- **M7, nada se pierde (criterio 17)**: siguen en verde las pruebas de la línea "It has {quantity} today", el Product fijo del Onboarding mostrado como texto, las opciones de origen (mismo aspecto y comportamiento, "Initial stock" preseleccionado incluido), un Adjustment negativo tipeado con signo menos en la cantidad (sin costo, nunca cero), la negativa sobre una línea que ya no está y el motivo eliminado mientras el formulario está abierto.
- **M8, los formularios no engañan (criterio 18)**: mientras una consulta carga o después de una carga fallida, el campo tiene `aria-busy` y no hay texto de conjunto vacío; después de una carga exitosa sin opciones, la lista muestra el texto que nombra su lugar. Una recarga en segundo plano con la lista abierta la deja abierta con su búsqueda. 100% de aprobación.
- **M9, Mobile check**: los estados `stock-entry/variety-selector-open`, `stock-entry/edit-archived-variety`, `stock-entry/edit-archived-variety-failed`, `withdrawal/reason-selector-open` y `withdrawal/line-archived-variety` pasan sin infractores nuevos, y no queda ninguna entrada obsoleta.
- **M10, la línea de resumen (criterios 19, 20, 21; GH-1049 parte 2)**: pruebas de Testing Library de `EntrySummary`, 100% de aprobación: el monto redondeado la mitad hacia arriba a los decimales del Money format, tal como lo da `unitCost`; "date: today" sola sin costo; nada antes de una cantidad válida; y, en una edición, una fecha posterior al día de hoy del Business rechazada con el mensaje en línea y el Attention icon, mientras la fecha propia sigue siendo el valor válido. Ninguna prueba ni el componente escriben una "g", una unidad ni un símbolo de moneda como literal.
- **M11, el formulario nuevo (criterios 6, 19, 20; GH-1049 parte 4)**: una Stock entry, una Purchase incluida, se registra desde el teléfono en menos de 60 s con el formulario nuevo; "That is $X each" no se dibuja mientras carga la lectura del stock o del Product; una edición con fecha futura nunca se guarda.
- **M12, el total de un retiro por Unit (criterio 22; GH-1376 parte 1)**: pruebas con TestClient, 100% de aprobación:
  - en registrar (POST), leer (GET) y editar (PUT), `total_quantity_by_unit` da lo esperado para un retiro solo en gramos; una línea en kilogramos y otra en unidades (dos entradas en el orden del enum, nunca sumadas); una línea cuyo Product se archivó después (cuenta en su propia Unit); y dos líneas en la misma Unit (sumadas en una entrada);
  - cada respuesta coincide con el fixture `withdrawal` mediante `assert_matches_fixture`, y ninguna lleva `total_quantity` (la parte 4 de GH-1376 lo retiró);
  - con la Unit del Product de una línea faltante, `_viewed` lanza `UnitMissing` y nunca devuelve una Unit por defecto;
  - la lista de movimientos que lee "All entries", con una Stock entry en kilogramos, coincide con el fixture `movements`;
  - `cost_per_gram` responde 4000 para una Purchase en kilogramos de costo 5000 y cantidad 1,25, y 300 para una en unidades de costo 900 y cantidad 3.
- **M13, cada cifra de stock en su Unit (criterio 23; GH-1378 parte 3)**: pruebas de Testing Library con fetch simulado (`stockUnits.test.tsx`, `EntriesList.test.tsx`), con un Product en `kilogram`, uno en `unit` y uno en `gram`, sobre la lista de Products (vista Stock del celular y computadora), la sección de stock de la página de un Product, la página de un Archived product, "See all" y "All entries", 100% de aprobación:
  - la abreviatura en cada cifra y nunca "g" en kilogramos ni en unidades, el Stock negativo y en cero incluidos;
  - una fila de retiro con exactamente un U+2212 y ningún segundo signo, y un Adjustment negativo con su propio signo una sola vez;
  - "Out" y "Out since dd/mm" solo en la lista, y ninguna línea de agotado en la página de un Product ni en la archivada;
  - la lectura en gramos sin cambios, "No grams since" incluido;
  - el estado de error genérico ante una cantidad ilegible (por ejemplo 0.1 + 0.2) y ante una Unit desconocida, y New sale todavía usable, sin textos de stock, ante una Unit desconocida;
  - las cifras esperadas se arman con `formatQuantity`, nunca con una cifra con puntos escrita a mano; la corrida e2e completa pasa en verde con los localizadores de `web/e2e/withdrawals.spec.ts` (`:75`, `:85`, `:86`) pasados a `/−N\sg/`, sin volver a poner ningún texto viejo (D-69509906).
- **M14, el detalle de un retiro en la Unit de cada Product (criterio 24; GH-1467 parte 2)**: 100% de aprobación:
  - pruebas de Testing Library del detalle, con el retiro mixto del módulo de prueba tipado (el fixture compartido queda en gramos): líneas en kg y en u; un total mixto en el orden del servidor ("3 u · 2 kg"); un total de una sola Unit; ninguna "g" en un detalle sin línea en gramos; la confirmación nombra exactamente el mismo texto de total que la fila Total; una Unit undefined, `'stone'` o `'constructor'` en una línea y en una entrada del total muestra la oración compartida con el Attention icon, nunca 0 ni "g"; un total vacío o en cero muestra la oración, y la confirmación sin cifra y "Delete" funcionan; la imagen detrás del formulario de edición muestra las líneas y el total por Unit;
  - `quantityImports.test.ts` cubre `WithdrawalDetail`, `WithdrawalFacts` y `WithdrawalDetailBehind`; `tests/test_contract_shapes.py` y las pruebas del formulario de #1516 pasan sin editarse;
  - e2e: los localizadores de `web/e2e/withdrawals.spec.ts` sobre texto de cantidad que cambió (`−5 g`, `−2 g`, `/−1 g/`, `/1 g go back to stock\./` y los demás) pasan a usar `\s` donde va el U+00A0, sin volver a poner nada (D-69509906), y un caso pasa dos Products a kilogram y unit por la API, registra un retiro mixto por la API y verifica las líneas, el total y la confirmación contra la forma real del servidor;
  - Mobile check: los estados del detalle a 320 y 246 px (líneas kg y u con un nombre de 60 caracteres sin espacios y un total de tres Units con cifras de nueve dígitos; su confirmación; líneas y total ilegibles) pasan sin infractores nuevos.
- **Aislamiento (criterio 10)**: cada ruta de stock, de retiro y de motivos está en el barrido y responde 404 o vacío desde otro Business, incluida una referencia a un Product o a un motivo de otro Business.
- **Sin eco**: ninguna negativa ni log contiene la nota, los gramos, los montos ni el nombre de un motivo. Después de una corrida completa del front, la consola y el almacenamiento del navegador no tienen ninguno de ellos.
- **Velocidad (criterios 6, 7)**: una Stock entry y un retiro se registran cada uno desde el teléfono en menos de 60 s por el front, y cada formulario abre a 3 toques como máximo desde cualquier Tab root del teléfono (Products, Stock, después "+ Stock entry" o "Take from stock") y a 2 en la computadora, que no tiene segmentos: nunca con más toques en la computadora. Leer el stock y los costos responde en menos de 300 ms con unas decenas de Products.
- **Pantallas de retiro**: las pruebas del front muestran el marco del formulario y su confirmación al descartar, el marco del detalle, las confirmaciones de edición y de eliminación (esta con el nombre del motivo), "Withdrawal saved" y "Withdrawal deleted", los dos formularios de "That is gone.", las filas de historial distinguidas por palabra y signo, y "All entries" sin ningún retiro. Una prueba de Testing Library en Products muestra "Take from stock" justo después de "+ Stock entry" y que abre el formulario de retiro.
- **Sin curl (criterios 6, 7, 13)**: la corrida de punta a punta del front registra una Stock entry desde Products y otra desde la página de un Product, edita y elimina una desde "All entries", fija y desactiva un umbral en la página de un Product, registra un retiro desde el "Take from stock" de Products y otro desde la página de un Product, edita y elimina un retiro, y agrega, renombra, reordena y elimina un motivo, una eliminación rechazada incluida.
- **Como en el diseño**: comparaciones antes y después de `scripts/design/compare.sh` para el formulario de Stock entry, el formulario de retiro, su detalle, Products y la página de un Product, en teléfono y computadora, juzgadas a ojo. Los dibujos de Stock entry y de Take from stock en `docs/product/design-system/pantallas/EntradaStock.dc.html` muestran el Selector con los textos en inglés. Settings → Withdrawal reasons no tiene dibujo: está en el registro de pantallas para el Mobile check, pero no tiene comparación, y se juzga contra este texto y contra el patrón de Expense categories. La fila Total y las cifras por Unit del detalle de un retiro (GH-1467 parte 2) no están verificadas contra un dibujo: si aparece un dibujo aprobado del detalle que el dueño leería distinto en el teléfono (por ejemplo, sin fila Total), esa diferencia la decide el dueño en la revisión del Design capture, no un rol.
- **Medida de negocio**, que lee el Operator solo a partir de los registros existentes y nunca se muestra en la app: la proporción de Businesses con algún motivo además de los dos por defecto.

## Fuera de alcance

- Cómo los resultados (#7) y los márgenes (#8) presentan el Pending cost, el Draw de un Adjustment negativo y el costo de un retiro: results.md y analysis.md.
- Reconstruir los Lots desde la planilla: es tarea del Spreadsheet import (#11).
- Una regla de fechas entre el Opening stock y las ventas.
- Repartir los insumos de cultivo entre las Harvests: son Expenses.
- Actualizaciones en vivo entre socios; historial de ediciones de una Stock entry o de un retiro.
- Notificaciones fuera de la app.
- Una pestaña Stock, o los gramos totales en pantalla.
- Una lista de retiros de todo el Business; un desglose por Product del costo de cada motivo.
- Retiros planificados o borradores; partir un retiro entre dos motivos.
- Quiénes fueron a una fiesta o cuántos probaron; atar un retiro a ventas posteriores; la plata gastada en una fiesta (es una Expense).
- Registrar una Stock entry o una línea de retiro nueva contra un Archived product, por cualquier camino; ofrecer Archived products en los selectores de Stock entry o de retiro.
- Un estado archivado para los Withdrawal reasons; pasar retiros pasados a otro motivo en bloque; ordenar los motivos arrastrando; agregar un motivo desde el formulario de retiro; roles o permisos sobre la lista.
- Renombrar los términos del glosario Promotion y Own use: queda para las partes dueñas de Promotion y de Applied promotion.
- Excluir en una línea de retiro los Products ya elegidos en otras líneas; un motivo por defecto; un texto vacío propio para el caso de todos los Products archivados; crear un Product desde los formularios de Stock entry o de retiro; cambiar las opciones de origen más allá de declararlas como Fixed set; agregar un control para el signo de un Adjustment, que se sigue tipeando en la cantidad; pulido dedicado para la computadora.
- El botón central "Vender" de los dibujos rediseñados, que también abriría retiros: lo construye su propio issue de rediseño.
- En GH-1049 parte 2: el costo por unidad en una edición, poner una fecha anterior en una Stock entry nueva del formulario nuevo (queda para la reescritura y su dibujo) y cómo se comporta "Save changes" ante una fecha inválida (parte 4).
- En GH-1376 parte 1: retirar `total_quantity` de la respuesta del retiro (partes posteriores de GH-1376); cualquier cambio a los `total_quantity` de las Sales.
- En GH-1467 parte 2: el formulario de retiro y sus pruebas (los tiene #1516); hacer crecer el fixture compartido `withdrawal` o agregar un segundo fixture de retiro; una parte "without cost" en el detalle de un retiro, que no existe; retirar `total_quantity` del tipo del front o de la respuesta; elegir la Unit de un Product en una pantalla.
- En GH-1378 parte 3, brechas conocidas que siguen en gramos hasta su propia parte: la confirmación de eliminación de una Stock entry (la del formulario de edición, `StockEntryForm.tsx`, #1376); la línea "You are warned below 20 g" del umbral, el texto de eliminación de un Product y el chequeo de cantidad y Unit de `api/panel.ts` para Home (#1377); el Bulk minimum y el sufijo de precio por unidad ("x g") de una fila de precio (GH-390). También quedan afuera elegir la Unit de un Product, cualquier texto nuevo además de "Out" y "Out since dd/mm", y una línea de agotado en la página de un Product.

## Planificado en GH-1049

Todavía no se ve en ninguna pantalla. Hasta que la reescritura del formulario (parte 4 de GH-1049) lo conecte, la sección "Stock entry nueva" de arriba es lo que hace la app. La parte 4 pasa este bloque a Comportamiento y a En pantalla, saca de ahí "It has {quantity} today" y "It comes to $ X per {unit}", y borra este bloque en el mismo diff.

### Línea de resumen y fila de fecha (`EntrySummary`, parte 2)

- `web/src/screens/stockEntry/EntrySummary.tsx` es un componente de presentación que todavía no monta ninguna pantalla; figura en `web/scripts/docs/front-exclude.json` hasta que la parte que lo conecta saque la entrada (D-62e6dc23).
- **Stock entry nueva**:
  - con una cantidad válida y un costo mayor que 0: "That is $X each · date: today";
  - sin costo, un Adjustment negativo incluido: "date: today" sola;
  - antes de que la cantidad sea válida: nada;
  - `$X` sale solo de `unitCost` (entero, la mitad hacia arriba a los decimales del Money format, null en lugar de 0) y se formatea con el Money format del Business, nunca con un "$" literal; ningún componente lo vuelve a calcular;
  - cuando `unitCost` da null (redondearía a 0, o las cifras son demasiado grandes), no se muestra monto, ni $0, ni error: solo "date: today";
  - la fecha es texto fijo.
- **Edición**: la fila compacta de fecha con la fecha propia de la Stock entry, que se puede cambiar. No muestra "That is $X each".
  - Una fecha posterior al día de hoy del Business se rechaza apenas se elige, con el mensaje en línea de `copy/stock.ts` debajo de la fila y el Attention icon al lado de su oración (icon-and-text-rule.md). Hoy se permite.
  - La fecha propia sigue siendo el valor válido hasta que el vendedor elige una que no sea posterior a hoy.
  - El día de hoy es el que la app ya da para el Business; `EntrySummary` no calcula su propio día. Solo informa que la fecha es inválida.
- `EntrySummary` no tiene un estado de carga propio: dibuja solo a partir de lo que recibe. Quien lo usa cumple que "That is $X each" nunca se dibuje mientras carga la lectura del stock o del Product, sin pasarle una cantidad válida o sin montarlo.

### Textos del formulario nuevo (`copy/stock.ts`, parte 2)

- El título y el título de edición; las etiquetas "What came in", "How much", "Where from", "How much you paid" y "(required for a purchase)"; "Has {quantity} {unit} today"; los textos del resumen; "Record · {quantity} {product} in", "Save changes" y "Delete entry"; y los errores en línea.
- Los textos viejos quedan hasta que la reescritura los saque.
- "Has {quantity} {unit} today", cuando el formulario lo use, muestra el Stock tal cual, negativo incluido y en formato argentino (por ejemplo "Has -2,50 kg today"), con la abreviatura de la Unit del Product mediante `formatQuantity`; nunca se oculta ni se reemplaza por 0, y no se dibuja mientras carga la lectura del stock o del Product.

## Planificado en GH-318

Todavía no está construido. Hasta que salga la parte indicada, las secciones de arriba son lo que hace la app.

Cada pasaje nombra el ADR que lo decide, la parte que lo va a entregar y la oración actual que va a reemplazar. La parte que entrega un pasaje lo saca de acá y edita Comportamiento y Fuera de alcance en el mismo diff.

### Unidades

Decidido en docs/adr/0056-a-stored-quantity-is-a-whole-number-of-hundredths-whatever-the-unit-and-decimals-only-validate-and-display.md; lo entrega la parte de unidades.

- Las Stock entries, los retiros, el umbral y cada cifra de stock van a estar en la unidad propia del Product, guardados como un número entero de centésimos. Los totales de retiros y de Gifts van a mostrar un monto por unidad, cada uno con su etiqueta, y nunca se van a sumar entre unidades. Desde GH-1376 parte 1 la respuesta de un retiro ya lleva `total_quantity_by_unit` (ver "Total por Unit" en Comportamiento), y desde GH-1467 parte 2 el detalle de un retiro lo muestra junto con cada línea en su Unit (ver "El detalle de un retiro" en En pantalla); faltan el formulario de retiro (#1516) y retirar `total_quantity`. Desde GH-1647 parte 3 la Stock entry nueva y el paso de Opening stock del Onboarding se tipean y se escriben en la Unit del Product (ver "Quantity" en En pantalla); lo que falta de las Stock entries es la confirmación de eliminación del formulario de edición (#1376). Desde GH-1378 parte 3 las cifras de stock de la lista de Products, la página de un Product (activa y archivada), "Stock and entries", "See all" y "All entries" ya se muestran en la Unit del Product (ver "Cada cifra de stock en la Unit de su Product" en En pantalla); faltan la confirmación de eliminación de una Stock entry (#1376), el umbral y Home (#1377).
- Va a reemplazar: "una o más líneas de Product y gramos" y "gramos mayores que cero con dos decimales como máximo".

### El día del negocio

Decidido en docs/adr/0057-the-business-time-zone-replaces-argentina-days-today-is-worked-out-per-business-and-upkeep-is-due-when-its-last-check-was-not-on-the-business-s-own-today.md; lo entrega la parte de zona horaria.

- Va a reemplazar: "**Fecha**: por defecto, hoy en hora argentina." en la Stock entry y en el retiro.

### Plata

Decidido en docs/adr/0058-money-crosses-the-wire-in-currency-units-as-decimal-and-is-stored-per-business-at-scale-0-or-2-behind-one-adapter-helper.md; lo entrega la parte de plata.

- El costo de un Lot y las cifras de costo se van a guardar en la escala de plata del Business y van a viajar en unidades de moneda. El redondeo con mitad hacia arriba de la asignación de un costo va a pasar por `round_half_up`, que la parte de plata crea en `app/shared/money.py` (ADR-0058).
- Va a reemplazar: "**Costo total**: en pesos enteros." y "Su costo por gramo es el costo total sobre sus gramos." (la asignación redondea con el único helper).
