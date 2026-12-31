## Jobs

**Cuando** algo cambia lo que dice mi Catalog (se registra o se elimina un precio, un producto se agota o vuelve, oculto, archivo, restauro o edito un producto, cambio el header, el footer o el Catalog language, activo o desactivo el Bulk price), **quiero** que el Pinned catalog del chat de Telegram de mi negocio se actualice solo, después de haber visto un Test send en mi propio chat antes que los clientes, **para que** mis clientes nunca vean un precio desactualizado ni un producto que no puedo vender, y yo nunca tenga que acordarme de copiarlo, pegarlo y fijarlo de nuevo.

**Cuando** mi bot ya está configurado y el Catalog de hoy está por llegarles a mis Customers, **quiero** recibirlo en mi propio chat de Telegram sin abrir ni volver a cargar mis Bot settings, **para** leerlo como lo leerían ellos, antes que ellos, sin arriesgar lo que ya funciona. (GH-2320, parte 1. Afina el job anterior para un Business ya configurado; no es un job nuevo. Por ahora lo sirve solo la API: ninguna pantalla lo ofrece todavía. Hoy el vendedor va a Settings → Integrations y toca Test it, que manda lo que tiene esa pantalla y lo guarda si sale bien, así que una pantalla abierta con valores viejos puede pisar Bot settings más nuevos; leer el texto en la pantalla del Catalog no muestra el mensaje como llega a Telegram.)

**Cuando** mis Customers leen un idioma distinto del que uso yo en la app, **quiero** que el Catalog de mi Business se escriba en el de ellos, tanto en lo que mando como en lo que queda fijado, **para que** el Catalog de cada día salga listo para ellos sin que yo reescriba ni traduzca nada. (Se define en catalog-language.md: acá lo sirve que Test it, Publish y la Upkeep usen el texto del Catalog language del Business. Ninguna pantalla ofrece todavía la elección.)

**Cuando** conecto mi bot en Settings → Integrations y toco Test it, **quiero** que, si falla, me diga en una oración qué tengo que arreglar (el token, mi chat sin iniciar o mi número de chat), **para** arreglarlo desde el teléfono, probar de nuevo y llegar a publicar el Catalog sin adivinar ni pedirle ayuda a nadie.

Esto afina el paso de configuración del primer job (el Test send antes de que lo vean los clientes); no es un job nuevo. Se cargó como un bug: Test it le echaba la culpa al canal por fallas del chat propio, y la línea de ayuda del chat propio prometía algo que la pantalla no hacía. Antes del arreglo, el vendedor adivinaba, revisando el token y el número a ciegas, o le pedía ayuda a alguien.

**Cuando** estoy por pegar el token de mi bot de Telegram, **quiero** saber qué va a hacer la app con él antes de guardarlo, **para** pegarlo sin miedo a que se vuelva a mostrar o se filtre. (GH-1070: mientras el campo "Bot token" está abierto para tipear, sin token guardado o después de Change, se ve "Saved encrypted and never shown again." bajo el campo, en Settings → Integrations y en el paso 4 del Onboarding, que comparten el formulario.)

**Cuando** acabo de cambiar mis Products, precios o Stock y quiero que los clientes lo vean ya, o nunca publiqué, **quiero** publicar el Catalog desde Products con un toque, **para** saber que el mensaje fijado está al día sin entrar a Settings; y si no puede salir, quiero una sola línea clara que diga por qué y qué hacer después. (GH-848. Está bajo el job del Catalog del BRIEF y no reemplaza a la Upkeep, que sigue editando sola el Pinned catalog: el botón es para no esperar y para el primer Publish, ya que la Upkeep solo edita un Pinned catalog que ya existe, así que este botón es también la forma de que un Catalog entre al canal por primera vez o vuelva después de que se eliminó el mensaje. Antes, Products tenía un link que abría la pantalla del Catalog, deshabilitado con un motivo cuando no se podía mandar, y publicar fuera de eso era ir a Settings → Integrations.)

**Cuando** abro Products en el teléfono para ver qué tengo o para publicar el Catalog, **quiero** que las filas de Products y la línea que dice que el Catalog todavía no se puede publicar aparezcan juntas, **para** saber de entrada si los clientes pueden recibir el Catalog de hoy, sin que la lista se mueva bajo mi dedo. (GH-1285, parte 2. Afina el job anterior y el del Catalog del BRIEF, "so customers never see a stale price", con la prioridad Phone first; no es una capacidad nueva. La línea tiene dos formas: no disponible, cuyo toque abre Settings → Integrations, y nada para ofrecer, "Add a product with a price and its stock". Antes, la línea de no disponible podía llegar después de las filas y correrlas: quien vende podía tocar una fila que se acababa de mover, o no notar que el Catalog no se podía publicar.)

**Cuando** una parte posterior, quien revisa o el dueño abre los docs del producto para ver cómo funciona publicar el Catalog, **quiero** que cada doc describa el botón Publish catalog, la lectura al tocar y la compuerta de lectura como se comporta el código integrado, **para** construir y revisar contra los docs sin encontrarme con el link retirado ni con su regla de desactivado. (GH-1285, parte 3 del plan: solo docs. Los docs son la definición escrita y, bajo Drawing as guide, ganan sobre el dibujo, así que un doc que describe un link que el código ya no tiene es una especificación equivocada.)

**Cuando** estoy en Products y el Pinned catalog de mi chat de Telegram todavía no está bien (lo publico por primera vez, dice Out of date, o acabo de poner un bot o un canal nuevos), **quiero** publicarlo desde ahí mismo, **para que** los clientes vean los precios y el Stock de hoy sin que yo busque otra pantalla. (Parte 7 de GH-499: solo docs. Afina el job de GH-848; la Upkeep ya cubre los cambios comunes de precio y de Stock, así que este es el Publish a mano. Para este cambio, el job es que quien lee `docs/product/` (el dueño, un rol o un agente) reciba la misma explicación de Publish que dan el glosario y la app: dos caminos que no se mezclan, Publish catalog a 2 toques como máximo desde cualquier Tab root, nunca desactivado, y su línea de no disponible que abre Settings → Integrations.)

**Cuando** llevo mi negocio desde el teléfono entre pedidos o en medio de un chat con un cliente, varias veces por día, **quiero** cada configuración del negocio en un solo lugar, **para** nunca preguntarme cuál de varias pantallas tiene lo que necesito. (Es el job de navegación, navigation.md: acá lo sirven los Bot settings en Settings → Integrations.)

**Cuando** necesito cambiar cómo está configurado mi negocio (cambiarle el nombre, sumar a un socio, conectar o cambiar el bot de Telegram, editar el Catalog header and footer, manejar mis Expense categories, pasar a oscuro, cambiar mi contraseña o cerrar sesión), **quiero** cada configuración de todo el negocio en un solo lugar, cada una en su propia pantalla corta, **para** cambiarla en pocos toques desde el teléfono y volver al cliente, sin preguntarme qué pantalla la tiene. (Acá lo sirve Integrations: el token del bot, los chats, Find my chat y Test it, y un camino para seguir a publicar.)

**Cuando** un producto que cargué por error, o uno con el que ya no trabajo, sigue apareciendo en mis listas y selectores, **quiero** sacarlo desde el teléfono en pocos toques, eliminándolo si nunca se movió y archivándolo si tiene historial, **para que** mis listas muestren solo lo que todavía vendo, ninguna cifra pasada de ventas, stock, costo o Profit cambie, y pueda volver a tenerlo exactamente como estaba si empiezo a venderlo de nuevo. (Acá lo sirve que archivar y restaurar disparen la Upkeep; se define en varieties.md.)

**Cuando** un rediseño de una pantalla como Integrations está para aprobarse, **quiero** una comparación de antes y después de esa pantalla, capturada de la misma forma desde el código sin el cambio y con el cambio, **para** saber que cambió solo lo que se quería cambiar, y que lo que hace el vendedor ahí (token, chats, Find my chat, Test it, las líneas de ayuda y los motivos, el enlace a la pantalla del Catalog) se sigue leyendo y funcionando como antes, y aprobar con confianza.

Esto afina los criterios "se ve como fue diseñado" (icon-and-text-rule.md criterio 6, la métrica de diseño de navigation.md); no es un job de producto nuevo. Su protagonista es quien aprueba el rediseño (el revisor y, al final, Zeta), no el vendedor. Su propósito es encontrar diferencias no buscadas, no juzgar si la pantalla se ve bien. Salió del rediseño de Integrations de GH-116, cuya aprobación se apoyó solo en una captura del "después".

# Pinned catalog

El bot de Telegram propio de cada **Business** entrega el texto del **Catalog** (catalog.md) en el chat del Business, en un solo mensaje que deja fijado, y lo mantiene al día por su cuenta. El vendedor ve primero un **Test send** en su propio chat. Lo ve solo su Business (ADR-0004). El texto sale del único autor del Catalog (ADR-0022). Esta capacidad lo envía y lo mantiene al día. El bot solo publica; nunca toma pedidos.

Dónde viven sus partes (navigation.md):
- los **Bot settings**, Find my chat y Test it están en Settings → Integrations, con un enlace simple a la pantalla del Catalog; el paso 4 del Onboarding usa el mismo formulario (onboarding.md);
- el estado del **Pinned catalog** está solo en la pantalla del Catalog (catalog.md), junto al **Publish** de esa pantalla; a ella se llega por `/varieties/catalog`, desde Settings → Integrations y desde el aviso de Out of date de Home;
- el botón "Publish catalog" está en Products: en el celular solo en la vista Catalog, nunca en Stock; en la computadora, en el lugar del viejo link de Products (GH-848, parte 3). Es el camino a Publish a 2 toques como máximo desde cualquier Tab root (navigation.md, criterio 1);
- Home lleva el aviso de **Out of date**;
- el Test send con los Bot settings guardados existe solo en la API (`POST /pinned-catalog/test/saved`): ninguna pantalla lo ofrece todavía.

Son dos caminos a Publish que no se mezclan: el de la pantalla del Catalog y Publish catalog de Products (En qué se diferencia, más abajo).

Criterios de éxito:

1. **Ningún paso propio**: una vez guardado un cambio que afecta al Catalog, el Pinned catalog ya lo muestra la próxima vez que alguien mira Telegram. Esto incluye una Price entry cuya fecha llega sin que nadie guarde nada.
2. **Un mensaje, siempre el mismo**: Publish y la Upkeep editan el Pinned catalog en el lugar. El chat nunca se llena de Catalogs viejos. Cambiar el bot o el canal deja intacto el Pinned catalog del chat anterior, y se le avisa al vendedor.
3. **Lo que leen los clientes es el Catalog**: el mismo texto que la vista previa de la app y que el Test send de Test it, con negrita real a partir del mismo emparejamiento de `**` de izquierda a derecha (ADR-0022).
4. **Nunca sorprendido por una falla**: el guardado que disparó la Upkeep (venta, precio, Stock, retiro, edición del Catalog, archivar o restaurar, Pricing settings) siempre tiene éxito por su cuenta, y la Upkeep ocurre después. Un Pinned catalog trabado se muestra como "Out of date", con un motivo de una línea, en la pantalla del Catalog y en Home. (La única excepción, aceptada, es un Catalog language guardado desconocido; ver Estado.)
5. **Los Businesses nunca se mezclan y el token sigue secreto**: un bot, un token, un chat del canal y un chat propio por Business. El token nunca se vuelve a mostrar una vez guardado. Nada de la configuración ni de una Upkeep se filtra entre Businesses (ADR-0004, ADR-0005).
6. **Hecho desde el teléfono**: la configuración, Find my chat y Test it en Integrations, Publish y ver si el Pinned catalog está Out of date en la pantalla del Catalog, y Publish catalog en Products funcionan todos desde el teléfono, sin llamar a la API a mano. Desde Integrations, un enlace simple lleva a la pantalla del Catalog para publicar.
7. **Cada causa de un Test it fallido tiene su propio motivo fijo**, con una acción concreta.
   - Un token inválido y un chat propio sin iniciar muestran cada uno su propio motivo.
   - El "chat not found" de Telegram no distingue un número equivocado de un chat sin iniciar. Su único motivo nombra los dos arreglos, así que nunca apunta al equivocado.
   - Ningún motivo repite lo tipeado, y todo lo tipeado queda en el formulario.
8. **Test it nunca le echa la culpa al canal**: ninguna falla de Test it dice "The bot cannot post in the channel", porque Test it no toca el canal. Ese motivo queda sin cambios para Publish y la Upkeep, con sus estados y el aviso de Home.
9. **La línea de ayuda dice la verdad**: antes de probar, la ayuda del chat propio dice que hay que tocar Iniciar en el bot y dónde conseguir el número, y la pantalla hace lo que promete.
10. **El vendedor llega solo a una prueba exitosa**: con un token válido, el vendedor pasa de un Test it fallido a uno exitoso desde el teléfono, siguiendo solo los motivos y la ayuda de la pantalla.
11. **Un rediseño de Integrations cambia solo lo que quería cambiar**:
    - un rediseño se aprueba sobre una comparación de antes y después: teléfono y computadora, claro y oscuro, capturados de la misma forma (ADR-0042);
    - cada diferencia se lista como buscada o arreglada;
    - no cambia nada de lo que el vendedor lee o hace ahí.
12. **Saber qué pasa con el token antes de pegarlo** (GH-1070): siempre que el campo "Bot token" está abierto para tipear (sin token guardado, o después de tocar Change con uno guardado), bajo él se ve "Saved encrypted and never shown again.", atada al campo con `aria-describedby`, en Integrations y en el paso 4 del Onboarding; con un token guardado y el campo cerrado, solo "Saved on … · not shown again".
13. **Publish catalog desde Products: un toque, un final** (GH-848): un toque en la vista Catalog publica, y termina de exactamente una de dos formas: el toast "Catalog published", que sigue en pantalla si quien vende cambia de vista, o una sola línea bajo el botón con el motivo (bot sin configurar, canal sin configurar, nada para ofrecer, sin conexión o la negativa de Telegram). El e2e "Publish within 2 taps" cuenta los toques hasta el botón.
14. **Publish catalog desde Products: nunca trabado** (GH-848): quien todavía no puede publicar ve el motivo antes de tocar, y ese mismo toque lo lleva a Settings → Integrations; el botón nunca está desactivado. Arreglar la configuración ahí queda fuera del presupuesto de toques.
15. **Publish catalog desde Products: nunca dos veces** (GH-848): tocar dos veces, o tocar mientras trabaja, nunca envía el Catalog dos veces; mientras trabaja dice "Publishing…" con `aria-busy`. Ningún estado muestra un token, un número de chat ni el nombre del bot.
16. **Publish catalog desde Products: nada salta** (GH-848; el botón llegó en la parte 3, la compuerta de lectura llegó con la parte 2 de #1285 y la medición de los WalkStates llegó con #1291): el botón se dibuja y se puede tocar desde el primer pintado. En una vista que dibuja el botón (la vista Catalog del celular y siempre la computadora), la línea y las filas llegan juntas en el lugar del esqueleto: el área de contenido queda `aria-busy` hasta que la lectura de disponibilidad responde, con éxito o con falla, o hasta que pasa `READINESS_WAIT_MS`, así que Products nunca queda trabado. Solo cuando la lectura queda colgada, las filas salen sin línea y una línea de no disponible que llega después puede correrlas; se acepta solo para ese caso. Una vista sin el botón (Stock) nunca espera esa lectura, y una falla de products o de stock se muestra en el acto. El corrimiento de contenido queda dentro de `CONTENT_SHIFT_PX` 48 en cada celda de `Productos` y `ProductosOscuro`, en los dos temas, 320 px y 130 % / 246 px incluidos donde se listan. Una celda que falla va al dueño; ninguna lista de infractores, tolerancia ni control se amplía.
17. **Los docs cuentan una sola historia de Publish** (parte 7 de GH-499): navigation.md, pinned-catalog.md y catalog.md describen los dos caminos a Publish igual que el glosario (**Publish**, **Pinned catalog**, **Bot settings**) y que el código: Publish catalog de Products, a 2 toques como máximo desde cualquier Tab root, nunca desactivado, con su línea de no disponible que abre Settings → Integrations y su línea de nada para ofrecer; y el Publish de la pantalla del Catalog, que se muestra desactivado mientras no está disponible y siempre envía.
18. **Probar con lo guardado no cuesta nada** (GH-2320, parte 1; por ahora solo en la API):
    - lo que el vendedor lee es lo que se publicaría: para el mismo Business, día y datos, el texto que enviaría Publish, con su negrita y el caso del Catalog vacío incluidos;
    - mirar no cambia nada: 0 escrituras y 0 llamadas al canal, con éxito y en cada negativa, y funciona sin un canal guardado;
    - no hay nada que volver a cargar: el pedido no lleva token ni chat.

La configuración (token, chats, Find my chat, primer Test it y Publish) se juzga con los criterios 3, 5, 6, 7, 8, 9, 10 y 12. La Upkeep se juzga con los criterios 1, 2, 4 y 8. La Upkeep empieza solo después del primer Publish exitoso. Un rediseño de Integrations se juzga con el criterio 11. Publish catalog desde Products se juzga con los criterios 13, 14, 15 y 16. Los docs de Publish se juzgan con el criterio 17. El Test send con los Bot settings guardados se juzga con los criterios 5 y 18.

## Comportamiento

### Bot settings, por negocio (Settings → Integrations)

![Settings → Integrations en el teléfono](../assets/screens/ConfiguracionIntegraciones.webp)

- Un token, un chat del canal y un chat propio por Business.
- **Dónde**: el grupo Integrations de Settings, un formulario (navigation.md): "Close", y una confirmación al salir con algo tipeado y sin guardar. Es el único lugar donde se ven o se cambian; la pantalla del Catalog ya no los tiene. El paso 4 del Onboarding usa el mismo formulario (`IntegrationsForm`), con las mismas reglas.
- **Token**:
  - se guarda cifrado, con una clave derivada de `APOSTROPHE_SECRET_KEY`;
  - una vez guardado, ninguna ruta lo devuelve y nunca se registra en logs;
  - **con el campo abierto para tipear**, sea porque no hay token guardado o porque el vendedor tocó **Change** sobre uno guardado: bajo "Bot token" la línea de ayuda fija "Saved encrypted and never shown again." (`campo__ayuda`, atada al campo con `aria-describedby`). Es la línea que dibuja `OnboardingBot.dc.html` para el estado sin token; `ConfiguracionIntegraciones` no dibuja ese estado ni el de Change, y la reusa tal cual (GH-1070). Dice lo mismo en los dos casos porque el token nuevo también se guarda cifrado y nunca se vuelve a mostrar;
  - en pantalla, con un token guardado y el campo cerrado: "Saved on dd/mm · not shown again" con **Change**, sin la línea de ayuda. Lo que hace hoy esa línea mientras Change está abierto no cambia;
  - cuando Test it se rechaza, la línea de ayuda queda en su lugar y el motivo se ve debajo, con su redacción y su lugar de siempre; el campo queda atado a los dos textos para los lectores de pantalla.
- **Chat del canal y chat propio**:
  - texto libre, del que solo se revisa que no esté en blanco;
  - se muestran en texto plano y se editan en el lugar;
  - nunca van a los logs, la consola ni el almacenamiento del navegador;
  - cada campo tiene una línea de ayuda corta y fija.
- **La línea de ayuda del chat propio**: "Tap Start in your bot; find your number with @userinfobot." (80 caracteres como máximo, GH-97; sacó "Open your bot in Telegram" y "or tap Find my chat", que ya dice el botón al lado del campo). Reemplazó a "Open your chat with the bot and write anything to see it here.", que prometía algo que la pantalla no hacía. La línea de ayuda del chat del canal no cambia. El cómo más largo (abrir el bot, tocar Iniciar, después Find my chat completa el número, o buscarlo con @userinfobot) está detrás de More info ("More info") en esa línea, cerrado en cada apertura.
- **Todavía nada guardado**: campos vacíos, ninguna línea "Saved" y, bajo "Bot token", la línea de ayuda del token.
- **Mientras carga**: Integrations muestra su estado de carga y dibuja el formulario solo cuando ya conoce la configuración guardada, así que la línea de ayuda del token nunca aparece de paso en un Business que tiene un token guardado.
- **Se guardan solo con Test it**: la configuración se guarda solo cuando una prueba de los valores tipeados tiene éxito, así que la configuración guardada siempre fue probada.
- **Cambiar cualquiera de los tres** vuelve a exigir un Test send antes de Publish. El Test it exitoso que guarda el cambio vuelve a cumplir ese requisito.
- **Cambiar solo el chat propio** deja el canal y su Pinned catalog como estaban: la Upkeep sigue y el estado no cambia.
- **Enlace para publicar**: un enlace simple a la pantalla del Catalog, donde viven su Publish y el estado del Pinned catalog. No lleva estado y siempre abre la pantalla del Catalog. Es el inverso del enlace de la pantalla del Catalog a Integrations que se muestra cuando Publish no está disponible.
- **Acá no hay estado**: Integrations no muestra estado del Pinned catalog ni Publish; un dato, un lugar.

### Find my chat (en Integrations)

- **Dónde**: un botón al lado del campo "Your chat".
- **Token que usa**: el token que usaría Test it.
  - Es el token tipeado, si el vendedor tocó Change y tipeó uno.
  - Si no, es el guardado, que nunca sale del servidor y nunca se muestra, se registra en logs ni se devuelve.
- **Sin token de ningún tipo**: el botón está desactivado y dice "Enter the token first" con palabras, nunca solo por color. Esa línea no está en `OnboardingBot.dc.html`; queda como está hasta que el dueño decida.
- **Qué lee**: solo los chats privados que le escribieron al bot.
  - Un chat privado cuenta como una persona, sea cual sea la cantidad de mensajes.
  - Los grupos y los canales nunca cuentan.
  - Nunca lee ni toca el campo del chat del canal.
- **Se encuentra exactamente una persona**: el campo se completa con el número de ese chat, reemplazando cualquier número que ya hubiera, sin confirmación.
- **Cualquier otro resultado**: el campo queda como estaba.
- **No guarda nada.** La configuración se sigue guardando solo con un Test it exitoso, y el vendedor puede editar el número a mano después.
- **Completar el campo cuenta como un cambio tipeado**: salir de Integrations sin guardar pregunta antes de descartar, como cualquier otro cambio del grupo.
- **Muestra solo el número**, puesto en el campo: nunca un nombre ni un nombre de usuario de nadie que le haya escrito al bot.
- **Sus motivos** se muestran en línea, en el mismo lugar que los de Test it. Cada uno es un texto fijo que nunca repite lo tipeado, y lo tipeado queda.

| Resultado | Motivo |
|---|---|
| Nadie le escribió al bot | "No messages in your bot yet: open it in Telegram, tap Start and look again." |
| Más de una persona escribió en privado | "Several people wrote to your bot: find your number with @userinfobot, type it." |
| Los mensajes no se pueden leer (por ejemplo, un bot con webhook), o cualquier otra falla | "We cannot read your bot's messages: find your number with @userinfobot, type it." |
| Token inválido | "The token is not valid: copy it again from @BotFather." |
| Telegram caído, 429 o sin conexión | "Telegram did not respond" |

- **La app nunca cambia la configuración del bot.** Ni le pide al vendedor que la cambie en Telegram ni la cambia ella misma. Un bot que no se puede leer es raro, ya que la app nunca configura un webhook, y el camino manual por @userinfobot alcanza.

### Test it (Test send, en Integrations)

- Prueba los valores tipeados en la pantalla, no los guardados.
- Necesita el token y el chat propio. El chat del canal puede estar en blanco, y Test it nunca lo revisa ni lo toca.
- **Si tiene éxito**: los valores tipeados se guardan, la prueba cuenta para el requisito de Publish, y se muestra el toast "Test sent".
- **Si falla**: no se guarda nada. Se muestra un motivo fijo en línea que nunca repite lo tipeado, y todo lo tipeado queda. La línea de ayuda del token, si se estaba viendo, sigue en su lugar.

| Causa | Motivo |
|---|---|
| Token inválido (401) | "The token is not valid: copy it again from @BotFather." |
| Chat propio sin iniciar, o el vendedor bloqueó el bot (403) | "Open your bot in Telegram and tap Start, then test it again." |
| Chat propio no encontrado (400 "chat not found"): un número equivocado, o un número correcto cuyo chat nunca se inició, que Telegram no distingue | "We could not find your chat: check the number and tap Start in your bot." |
| Telegram caído, 429 o sin conexión | "Telegram did not respond" |
| Texto por encima del límite de Telegram | "It is too long for Telegram: shorten aromas or hide products." |
| Cualquier otra falla | "We could not send you the test: check the token and your chat." |

- **Ninguno de los motivos de Test it menciona el canal.** Los motivos dependen de la acción, no solo de la respuesta de Telegram.
- Envía exactamente lo que se publicaría, incluido el caso del Catalog vacío.

### Test send con los Bot settings guardados (solo en la API)

GH-2320, parte 1. **Ninguna pantalla lo ofrece todavía**: una parte posterior le pone un botón. Test it no cambia y sigue siendo la forma de configurar o cambiar el bot y los chats.

- **Qué hace**: `POST /pinned-catalog/test/saved` envía el Catalog de hoy (día en hora argentina) al chat propio guardado, con el token guardado, y responde 204.
- **Qué recibe**: nada. No declara cuerpo, y lo que mande el cliente (`{}`, por ejemplo) se ignora: no puede cambiar el token, el chat ni el Business, que sale solo de la Session.
- **Solo al chat propio**: nunca envía, edita ni fija nada en el canal, y funciona sin un canal guardado.
- **No escribe nada**, con éxito ni en ninguna negativa:
  - no cambia ningún Bot setting;
  - no cuenta como el Test send que pide Publish: ni lo habilita ni lo frena;
  - no cambia el Pinned catalog, el Last published text, el estado ni la Upkeep.
- **El mismo envío que Test it**: los dos pasan por un único envío compartido, así que el mensaje, el límite de largo y las negativas no pueden diferir. El texto es el que enviaría Publish, incluido el caso del Catalog vacío, que no es una negativa.
- **Un turno por Business**: espera su turno con Test it, Publish y la Upkeep del mismo Business, así que nunca se superponen.
- **Negativas**: cada una responde 422 con un código que ya existía. El token que falta se revisa antes que el chat propio que falta. Ninguna menciona el canal.

| Causa | Código |
|---|---|
| No hay token guardado | `pinned_catalog.token_required`; no se envía nada |
| Hay token pero no hay chat propio guardado | `pinned_catalog.own_chat_required`; no se envía nada |
| Texto por encima del límite de Telegram | `pinned_catalog.too_long`; no se envía nada, ni partido ni cortado |
| Token inválido | `pinned_catalog.token_invalid` |
| Chat propio sin iniciar, o el vendedor bloqueó el bot | `pinned_catalog.own_chat_not_started` |
| Chat propio no encontrado | `pinned_catalog.own_chat_not_found` |
| Telegram caído, 429 o sin conexión | `pinned_catalog.telegram_unreachable` |
| Cualquier otro rechazo de Telegram | `pinned_catalog.test_failed` |

### Publish (enviar y fijar, en la pantalla del Catalog)

- **Qué necesita**: un chat del canal guardado, y un Test it exitoso desde la última vez que cambió el token o cualquiera de los chats. Hasta entonces se muestra desactivado, con su motivo en palabras ("Test it first to see how it looks", o que falta el canal) y un enlace a Settings → Integrations. Esta regla de desactivado es solo de la pantalla del Catalog: Publish catalog de Products nunca está desactivado.
- **Enviar y editar**:
  - El primer Publish a un chat del canal envía el mensaje y lo fija.
  - Un Publish posterior edita ese mismo mensaje y lo vuelve a fijar, así que un mensaje que se desfijó a mano vuelve a quedar fijado.
  - Si ese mensaje ya no existe (eliminado a mano), Publish envía y fija uno nuevo en el mismo chat. Después la Upkeep edita el nuevo.
  - Siempre envía, haya cambiado o no el texto.
  - Al tener éxito muestra el toast "Catalog published".
- **Falla**:
  - Un canal equivocado, o un bot que no puede enviar o fijar ahí, falla en línea con un motivo fijo que nunca repite lo tipeado. Un 401, 403 o 400 contra el canal dice "The bot cannot post in the channel", como antes; Publish no tiene un motivo de token propio.
  - Un texto por encima del límite de Telegram falla en línea con "It is too long for Telegram: shorten aromas or hide products." No se envía nada.

### Publish catalog desde Products (GH-848)

El botón "Publish catalog" reemplazó al link anterior de Products (parte 3 de GH-848; ver [20261208-publish-catalog-en-products-nunca-se-deshabilita-y-first-run-es-solo-best-effort](../adr/20261208-publish-catalog-en-products-nunca-se-deshabilita-y-first-run-es-solo-best-effort.md)). Usa las piezas de la parte 2: el hook `usePublishFromProducts`, la función pura `lineFor`, la hoja `PublishCatalog` y sus textos en el namespace `products`. Ya no están en `web/scripts/docs/front-exclude.json`. `SendCatalog.tsx` se eliminó junto con sus entradas en `PRODUCTS_FILES`, `productsFiles.test.ts` y `copyImports.json`; el link retirado no existe más, visible ni oculto, y cada uso de e2e y vitest se migró en el mismo cambio (D-69509906), incluido el paso `products/catalog` del recorrido del estándar móvil, que ahora busca el texto de "Publish catalog".

- **Dónde**:
  - en el celular, solo en la vista Catalog del segmento Catalog · Stock de Products, nunca en Stock (varieties.md);
  - en la computadora, en el lugar del viejo link, primero en la columna de acciones, antes de las acciones de Stock y de "New product", sin pulido dedicado (**Phone first**); una línea bajo el botón queda entre él y las acciones de Stock;
  - a 2 toques como máximo desde cualquier Tab root (Products → "Publish catalog"; navigation.md, criterio 1);
  - no se agrega ni se redirige ninguna dirección del front. La pantalla del Catalog sigue en `/varieties/catalog` y se llega a ella desde Settings → Integrations; Products ya no tiene un link a ella.
- **Desvío del dibujo aceptado** (dueño, 2026-12-03): `Productos.dc.html` y `ProductosOscuro` dibujan el link retirado sin línea debajo; lo que se ve es el botón "Publish catalog" en su lugar, con como máximo una línea debajo. Actualizar el dibujo es otro trabajo. A 900 px, la captura difiere solo en el botón.
- **Un toque**:
  - lee en paralelo, con `fetchQuery` y `staleTime` 0, la disponibilidad de Publish (`can_publish` y `publish_blocked_by` de `GET /api/pinned-catalog`, con la clave `keys.pinnedCatalogReadiness()`, bajo `keys.pinnedCatalog()`, y el fetcher compartido `readPinnedCatalog`) y la lista del primer uso (`/first-run`, que `Variedades` lee solo al tocar, mediante `firstRunQuery`, y le pasa al hook como `readFirstRun`). Decide solo sobre lo que devolvieron esas lecturas, nunca sobre el estado de pantalla;
  - la lectura de disponibilidad no se pausa sin conexión: se intenta y falla (al montar Products sin conexión, la falla libera el área de contenido sin esperar `READINESS_WAIT_MS`). El toque descarta cualquier lectura anterior y empieza la suya, así que nunca decide sobre una que empezó antes. Una reconexión puede releer la disponibilidad, pero nunca publica sola. Queda sin cubrir, y aceptado: una lectura del propio toque que empieza con conexión, se cuelga durante un corte y responde tarde todavía publica;
  - una lectura de `/first-run` que falla o queda pendiente nunca frena Publish: cuenta como que algo califica;
  - si falla la lectura de disponibilidad: ningún POST ni navegación; un NetworkError da la línea sin conexión (el **Offline notice**, "You're offline" / "apostrophe needs a connection.", nunca más de uno en pantalla), cualquier otro error da `GENERIC_REFUSAL_MESSAGE`;
  - si `can_publish` es falso: navega a `SETTINGS_INTEGRATIONS`, sin POST. Así se sostiene la regla del Test send antes de Publish: el botón nunca la saltea;
  - si la lista dice que nada califica: muestra la línea de nada para ofrecer y no envía nada. Con la checklist en pantalla, a diferencia de Publish en la pantalla del Catalog, un `nothing_qualifies` evita que Products publique el Catalog vacío, salvo que `/first-run` falle o tarde, que cuenta como que algo califica; fuera de la checklist, un toque publica lo que tenga el Catalog, incluida la línea vacía "Nothing to offer for now.";
  - si no, publica mediante `usePublishCatalog`, único dueño del POST, de su mapeo de fallas y del texto del toast "Catalog published", que devuelve el resultado para que cada pantalla lo dibuje: al tener éxito no hay línea y sale el toast; una negativa muestra su texto; un NetworkError muestra la línea sin conexión;
  - un toque mientras otro toque está pendiente, en su lectura o en su Publish, devuelve la misma promesa en curso y no inicia ningún pedido nuevo. Una lectura que no empezó un toque (la del montaje, por ejemplo) no cuenta: el toque la descarta.
- **La línea bajo el botón**: como máximo una, y sale solo de `lineFor({ readiness, tapOutcome })`, con esta precedencia:
  1. no disponible: hay disponibilidad leída y `can_publish` es falso. Se ve antes de tocar y gana sobre un resultado de toque anterior. Se mapea con un `Record<PublishBlockedBy, key>` exhaustivo: `not_tested` → "No bot is set up for the catalog: add it in Integrations.", `channel_missing` → "The catalog channel is not set up: add it in Integrations.";
  2. nada para ofrecer: "Add a product with a price and its stock" (fuente única `products:publish.nothingToOffer`, cuyo texto en inglés no cambia). No es la línea vacía "Nothing to offer for now.", que solo va dentro del Pinned catalog;
  3. el último resultado de toque: negativa (su texto), sin conexión o falla (su texto);
  4. si no, ninguna línea.

  La disponibilidad es la última lectura exitosa: una lectura fallida sin toque no muestra línea, y un toque vuelve a intentar la lectura y, si está disponible, publica en ese mismo toque. La línea de un toque queda hasta el próximo toque, que la reinicia. No disponible y nada para ofrecer usan el cuerpo del aviso de atención (Attention icon); una negativa y una falla usan `campo__error`; sin conexión usa `SinConexion`.
- **El botón**: el `Boton` primario, ancho completo, con el ícono `telegram` (el mismo del viejo link), nunca desactivado y con `touch-action: manipulation`. Se dibuja desde el primer pintado, arriba de las filas o de su esqueleto (en el lugar que antes guardaba `catalogHeld`, que ya no existe), y se puede tocar también mientras el área de contenido espera; un toque antes de que responda la lectura de disponibilidad hace lo de siempre. Dice "Publish catalog"; mientras un toque está pendiente dice "Publishing…", con `aria-busy`, sin spinner ni cambio de color, y conserva su tamaño y su lugar. Ningún estado muestra un token, un número de chat ni el nombre del bot.
- **El área de contenido espera la lectura de disponibilidad** (parte 2 de #1285):
  - `usePublishFromProducts` exporta `READINESS_WAIT_MS`, que vale 2 s (este es el único lugar que dice su valor; el código, las pruebas, los PRs y los demás docs la nombran), y su `PublishFromProducts` lleva `settled`. `settled` pasa a verdadero cuando la consulta `keys.pinnedCatalogReadiness()` responde con éxito o con falla (con el `retry: false` de toda la app, una falla lo decide en el acto) o cuando pasa `READINESS_WAIT_MS` desde que se monta Products (un temporizador que se limpia al desmontar);
  - una vez verdadero, `settled` queda así durante esa visita a Products: una relectura después de un Publish o de una Upkeep, aunque falle, y un cambio de vista Catalog → Stock → Catalog nunca vuelven a poner las filas en espera. Salir de Products y volver es una visita nueva, que espera solo si la lectura de disponibilidad todavía no tiene respuesta: con un éxito o una falla ya en la caché, `settled` arranca verdadero;
  - `Variedades` sigue calculando `ready` como antes (respondieron products y stock) y pasa `settled` en `view.publish`; `publishGated(view)` (`showsData.ts`) devuelve la vista con `ready = view.ready && view.publish.settled`;
  - en el celular, la vista Catalog les pasa la vista con compuerta a `ProductsNotices` y a `CatalogBody`; la vista Stock recibe la vista sin compuerta y nunca espera esa lectura. En la computadora la compuerta se aplica siempre, porque siempre dibuja el botón: `ProductsComputer` le pasa `publishGated(view)` a `ProductsBody`, que dibuja las filas y la línea de resumen solo con `ready`, así que ninguna de las dos llega antes que la línea;
  - mientras espera, el área de contenido queda `aria-busy` con el aspecto de carga que Products ya tenía; no se dibuja nada nuevo. Después, la línea y las filas llegan juntas en el lugar del esqueleto;
  - si la lectura queda colgada, las filas salen al pasar `READINESS_WAIT_MS` sin línea, y una línea de no disponible que llega después puede correrlas hacia abajo; se acepta solo para ese caso, y el comentario del hook lo dice;
  - una falla de products o de stock se muestra en el acto, como siempre: la espera nunca la retiene y el estado de error no cambia. Una lectura de disponibilidad fallida no muestra línea, igual que el caso colgado;
  - quedan pendientes del dueño, sin revisar contra el dibujo aprobado, el aspecto de carga en este estado y el estado de error junto a una lectura de disponibilidad pendiente.
- **El toast** "Catalog published" (`AvisoExito`) lo dibuja `Variedades` una sola vez, arriba de las dos disposiciones, o sea arriba del título "Products", como un bloque en el flujo que empuja la pantalla hacia abajo. Un cambio de vista (una navegación `replace` en la misma ruta) no lo desmonta, así que sigue en pantalla también en la vista Stock.
- **El Onboarding** desde #1285 parte 1 apunta a "Products → Publish catalog" (`publishItFromVarieties`, onboarding.md), y el copy que ninguna pantalla leía ya no existe.
- **En qué se diferencia de Publish en la pantalla del Catalog**:
  - aquel se muestra desactivado cuando no está disponible, con su motivo y un enlace a Integrations; siempre envía, haya cambiado o no el texto, y envía el Catalog vacío cuando nada califica;
  - este nunca está desactivado: cuando no está disponible, su línea se ve antes de tocar y el toque lleva a Settings → Integrations; mientras rigen las reglas laterales de primer uso y `/first-run` dice `nothing_qualifies`, muestra la línea de nada para ofrecer y no envía nada; fuera de eso publica lo que tenga el Catalog, la línea vacía incluida.

### Upkeep (edición automática del Pinned catalog)

- Se aplica a un chat del canal solo después del primer Publish exitoso a él.
- **Disparadores**:
  - Price entries registradas o eliminadas;
  - Catalog attributes, header, footer o Catalog language (catalog-language.md). Un solo guardado que cambia el header, el footer y el idioma juntos hace una sola edición;
  - un cambio guardado del idioma de la app (stored-language.md). Nunca cambia el texto, así que no edita un Pinned catalog al día: solo reintenta una edición que había fallado;
  - un Product renombrado;
  - un Product archivado o restaurado (varieties.md);
  - Stock entries registradas, editadas o eliminadas;
  - Stock withdrawals registradas, editadas o eliminadas;
  - Sales registradas o eliminadas, Undo incluido;
  - un guardado de Settings → Prices que cambia cualquiera de los dos interruptores de Pricing settings (pricing-settings.md), ya que la línea de Bulk price depende de Bulk price;
  - un guardado de Settings → Currency and decimals que cambia el símbolo o los decimales (money.md), ya que el Catalog escribe el dinero con ellos;
  - el comienzo de un nuevo día en hora argentina, para las Price entries que entran en vigencia ese día.
- **Regla**: el texto se vuelve a armar ante un disparador. El Pinned catalog se edita solo si el texto nuevo difiere del **Last published text**. Reponer un Product que ya está en el Catalog, o retirar gramos dejándolo con Stock mayor que cero, no envía nada.
- **Un cambio de Catalog language** no pide otro Test send: si cambia el texto, es una edición en el lugar como cualquier otra.
- **Solo edita.** La Upkeep nunca envía un mensaje nuevo, ni siquiera cuando el viejo se eliminó a mano.
- **El guardado que la dispara nunca espera a Telegram**:
  - responde y muestra su propio toast por su cuenta;
  - la Upkeep ocurre después;
  - su toast nunca menciona la Upkeep;
  - una Upkeep fallida nunca hace fallar, demora ni deshace ese guardado.
- **Demasiado largo**: un cambio que hace que el texto supere el límite de Telegram igual se guarda. La edición no se envía, y el Pinned catalog conserva su último texto hasta que un cambio posterior vuelva a dejar el texto por debajo del límite.
- **Después de un cambio de token o de canal**: no se intenta nada en el chat nuevo hasta su primer Publish.

### Estado

- **Solo dos estados**:
  - "Up to date";
  - "Out of date", con un motivo fijo que no lleva datos:
    - "Telegram did not respond": alcanza con reintentar;
    - "The bot cannot post in the channel": sacaron el bot o no es admin, y el vendedor tiene que arreglarlo en Telegram;
    - "The pinned message is gone: publish it again": el mensaje se eliminó a mano;
    - "It still has to be published with the new bot or channel": se probó y se guardó un cambio de token o de canal, pero todavía no se publicó;
    - "It is too long for Telegram: shorten aromas or hide products.": el texto supera el límite de Telegram.
- **"The last one was on dd/mm"**: se muestra siempre que se haya publicado en el chat del canal actual. Después de un cambio de token o de canal, se deja afuera hasta el primer Publish ahí.
- **Qué refleja**: el resultado del último intento, o el cambio de token o de canal sin publicar. No hay estado pendiente: mientras corre una Upkeep, sigue el estado anterior.
- **No lo afectan Test it ni Find my chat**: sus fallas nunca cambian el estado. El Test send con los Bot settings guardados tampoco lo cambia, ni con éxito ni con falla.
- **Antes del primer Publish de todos**: no se muestra ningún estado.
- **Reintentos**: una Upkeep fallida se reintenta automáticamente con el próximo disparador, o con Publish (de cualquiera de los dos caminos). No hay control de reintento.
- **Un Catalog language guardado desconocido** (catalog-language.md): Test it, el Test send con los Bot settings guardados, Publish y la Upkeep fallan sin llamar a Telegram, y `GET /api/pinned-catalog` y su estado también fallan. El Pinned catalog no se muestra como Out of date, así que Home no muestra su aviso, y Publish catalog de Products muestra su línea de falla genérica sin enviar nada. Es una consecuencia aceptada: ninguna ruta puede guardar un valor así.
- **Dónde se muestra**:
  - en la pantalla del Catalog, junto a su Publish (catalog.md);
  - en Home: mientras el estado es "Out of date", la línea fija "Your Telegram catalog is out of date", que abre la pantalla del Catalog. Es un aviso, no una cifra (results.md);
  - nunca en Integrations ni junto a Publish catalog en Products.

### Cuando nada califica

- El Pinned catalog, los dos Test sends (Test it y el de los Bot settings guardados) y Publish usan: el header, después "Nothing to offer for now.", después el footer. Un header o un footer en blanco se deja afuera.
- **Con Catalog language `spanish`**, usan solo el header y el footer del vendedor, sin ninguna línea de la app. Si los dos están en blanco, usan "Nothing to offer for now.", en inglés, porque Telegram necesita algún texto. La Forced language no cambia ninguno de los dos casos.
- Esto cuenta como "Up to date".
- El estado vacío propio de la pantalla del Catalog y Copy no cambian: no hay nada para copiar (catalog.md).
- Cuando un Product vuelve a calificar, la Upkeep restaura el Catalog completo.
- Publish catalog desde Products no publica en este caso mientras rigen las reglas laterales de primer uso y `/first-run` dice `nothing_qualifies`: muestra "Add a product with a price and its stock" y no envía nada. Fuera de ellas (o si `/first-run` falla o tarda), publica este mensaje vacío como cualquier Publish.

### Cambiar el canal o el token

- La app nunca vuelve a editar, desfijar ni eliminar el Pinned catalog anterior.
- Después de la prueba exitosa que guarda el cambio, el estado dice "Out of date · It still has to be published with the new bot or channel".
- El próximo Publish envía y fija un mensaje nuevo, y "The last one was" vuelve a empezar desde él.
- Cambiar cualquiera de los dos muestra, en Integrations: "The previous pinned message stays as it is; unpin it yourself in Telegram."

### El texto

- Exactamente el texto del Catalog del único autor (ADR-0022), que nunca incluye un Archived product, nunca lleva un VIP price y lleva la línea de Bulk price solo mientras Bulk price está activado (catalog.md).
- Su disposición y su idioma los decide el Catalog language del Business (catalog-language.md), nunca su Stored language, igual en los dos Test sends, Publish y la Upkeep.
- Los marcadores `**` pasan a ser negrita real de Telegram, emparejados de izquierda a derecha. Un `**` final sin pareja se muestra como se tipeó.
- El Test send y la copia publicada son idénticos para los mismos datos.
- **Largo**: se mide como lo mide Telegram, sobre el mensaje tal como se envía. Por encima del límite de Telegram nunca se parte ni se corta; se rechaza, como se dijo arriba.

### Rediseño de Integrations

- **Comparación**: un rediseño de Integrations se aprueba sobre una comparación de antes y después.
  - El "después" se captura del head que se integra.
  - El "antes" se captura del código sin el rediseño:
    - mientras el rediseño no está integrado, el código justo anterior a él;
    - una vez que entraron cambios posteriores en los mismos archivos, ese mismo head que se integra con solo el cambio propio del rediseño deshecho. El PR muestra ese diff de deshacer.
  - Si deshacer solo el rediseño cambia más de lo que cambió el rediseño (cambios posteriores dependen de él), el PR lo dice y lista las diferencias extra para Zeta. No se deshace nada más.
  - Los dos se toman con el `scripts/design/comparisons.mjs` propio del head, desde una sola instalación, el mismo día de Argentina, con las fuentes fijadas y `--strict` (ADR-0042).
  - El PR registra la versión instalada de `@fontsource/plus-jakarta-sans`.
- **Cobertura**: teléfono y computadora, claro y oscuro. Una pantalla, un lado o un `null` de un solo lado que falta es una falla, nunca AE 0.
- **Medida**: las capturas crudas se comparan por AE exacto con `scripts/design/ae.mjs`, nunca la hoja compuesta.
- **Cada diferencia distinta de cero** se lista en el PR, con su pantalla y su lado, como buscada por el brief del rediseño o arreglada. Una diferencia del lado del diseño se lista con su motivo. Una diferencia que el brief y los docs no pueden resolver va a Zeta en el PR.
- **Un arreglo** es solo CSS, dentro de los tokens existentes; ningún valor de token cambia. Después, los dos lados se vuelven a tomar desde el head arreglado y se comparan de nuevo.
- **No cambia nada de lo que el vendedor lee o hace**: el token, los chats, Find my chat, Test it, sus motivos y líneas de ayuda, la línea "unpin it yourself in Telegram", el enlace a la pantalla del Catalog, la ausencia de estado del Pinned catalog y de Publish, y ningún estado dicho solo por color.

### Restricciones

- Telegram está detrás de un puerto con un adaptador falso en las pruebas. Ninguna prueba llega a la red ni usa un token real.
- Cada tabla de configuración y de Upkeep lleva `business_id`, tomado de la Session.
- Cada ruta, incluidas la de Find my chat y la del Test send con los Bot settings guardados, entra en el barrido de aislamiento y en la prueba de rutas protegidas, y cada ruta de tabla entra en la prueba de migración de pertenencia.
- El Test send con los Bot settings guardados no recibe nada con qué escribir la configuración ni el Pinned catalog, y comparte con Test it un único envío.
- Los códigos de negativa van en `contract.json` (ADR-0008), uno por motivo:
  - token inválido, chat propio sin iniciar, chat propio no encontrado y falla genérica de Test it;
  - sin mensajes, varios chats y mensajes que no se pueden leer de Find my chat.
- Ninguna ruta, error, línea de log ni estado revela otro Business o su bot (ADR-0004, ADR-0005).
- El token, los chats, el número encontrado, el texto enviado y cualquier cosa que responda Telegram nunca aparecen en los logs, la consola ni el almacenamiento del navegador. La respuesta de Find my chat tiene solo el número encontrado o un código de negativa: nunca un nombre, un nombre de usuario, el token ni el texto propio de Telegram.
- La disponibilidad de Publish en el front sale solo de `can_publish` y `publish_blocked_by` de `GET /api/pinned-catalog`, leídos bajo `keys.pinnedCatalog()` con `readPinnedCatalog`; ningún código del front la deduce de un token o un chat.
- El POST de Publish, su mapeo de fallas y el texto del toast "Catalog published" viven solo en `usePublishCatalog`, que devuelve el resultado; cada pantalla lo dibuja y ningún otro código copia el try/catch de `PinPublish`.
- Todo texto de pantalla de Publish catalog vive en `web/src/copy/` en inglés (namespace `products`, con en-XA y tipos generados); ningún texto en español de un dibujo se publica.
- La espera de la lectura de disponibilidad se nombra siempre `READINESS_WAIT_MS`: una prueba o un doc que la mencione importa la constante o la cita por nombre, y las pruebas avanzan los temporizadores falsos en `READINESS_WAIT_MS`, nunca en un número tipeado. Solo este archivo dice su valor, una vez.
- Ninguna línea que escribe o cambia una parte de #1285 o la parte 7 de GH-499 contiene el texto del link retirado (D-69509906) en ninguna combinación de mayúsculas, salvo el historial fechado y los ADRs.

## Métricas

- **Matriz de disparadores (criterio 1)**: para cada disparador, incluidos los Stock withdrawals, el cambio de día, archivar y restaurar un Product y un guardado de Prices, se intenta una edición exactamente cuando el texto armado difiere del Last published text. Un retiro que lleva el Stock de un Product a cero o menos edita el Pinned catalog; uno que deja el texto sin cambios no envía nada. Cambiar Bulk price en un Business con un Bulk price en vigencia edita el Pinned catalog; cambiar solo VIP customers no envía nada, ya que el texto no cambia. 100% de aprobación.
- **Cambio de Catalog language (criterios 1, 2, 3)**, con Telegram simulado:
  - un guardado que cambia el idioma y el texto hace exactamente 1 edición en el lugar, 0 mensajes nuevos y no pide otro Test send;
  - un guardado que cambia el header, el footer y el idioma juntos hace exactamente 1 edición; uno que deja el texto idéntico hace 0;
  - dos Businesses con idiomas distintos reciben cada uno su texto en la misma corrida de comienzo del día;
  - un cambio del idioma de la app hace 0 ediciones con el Pinned catalog al día; después de una edición fallida la reintenta exactamente 1 vez, con 0 mensajes nuevos;
  - con `spanish` y nada para ofrecer, Telegram recibe solo el header y el footer, o "Nothing to offer for now." si los dos están en blanco;
  - con un valor guardado desconocido, Test it, Publish y la Upkeep hacen 0 llamadas a Telegram y el log no tiene ningún texto del Catalog.

  100% de aprobación.
- **Un mensaje por chat (criterio 2)**:
  - un envío por chat del canal, después solo ediciones: 0 envíos nuevos mientras existe ese mensaje;
  - un cambio de canal o de token da exactamente un envío nuevo, y 0 llamadas posteriores contra el mensaje viejo;
  - con el mensaje eliminado en el adaptador falso, la Upkeep no envía nada e informa "The pinned message is gone: publish it again"; el próximo Publish envía y fija exactamente un mensaje nuevo;
  - cada Publish fija el mensaje que edita.
- **Fidelidad del texto (criterio 3)**: en el conjunto de referencia de catalog.md más el caso vacío, 0 diferencias:
  - el texto fuente que recibe el puerto es igual al texto de `GET /catalog`, o al mensaje del Catalog vacío;
  - el mensaje mostrado (marcadores emparejados, después quitados) es igual a la vista previa de la app;
  - el Test send es igual a la copia publicada.
- **Test send con los Bot settings guardados (criterio 18)**, en el caso de uso con adaptadores falsos y por la API HTTP:
  - para los mismos datos, el texto y la negrita enviados son iguales a los que envía Publish, incluido el Catalog vacío: 0 diferencias;
  - con éxito y en cada negativa, 0 escrituras y 0 llamadas al canal; el único envío va al chat propio guardado;
  - sin un canal guardado, el envío tiene éxito;
  - cada negativa de su tabla responde 422 con su código, sin códigos nuevos;
  - las pruebas propias de Test it pasan sin editarse.

  100% de aprobación.
- **Demasiado largo (criterios 3, 4)**: un texto por encima del límite de Telegram nunca se parte ni se corta, y no se envía nada. Test it y Publish lo rechazan en línea. La Upkeep deja el Pinned catalog como estaba e informa el motivo de largo. El guardado que la dispara tiene éxito. 100% de aprobación.
- **Resiliencia (criterio 4)**: con el adaptador falso fallando:
  - cada guardado que dispara la Upkeep, incluido un retiro, tiene éxito y responde normalmente;
  - el estado dice "Out of date" con el motivo correcto en la pantalla del Catalog, y Home muestra su línea, que abre la pantalla del Catalog;
  - el próximo disparador exitoso o Publish lo limpia.

  100% de aprobación.
- **Cambios de configuración (criterios 2, 4)**:
  - cambiar solo el chat propio mantiene la Upkeep andando y el estado sin cambios;
  - un cambio de token o de canal probado dice "It still has to be published with the new bot or channel", sin "The last one was", hasta Publish.
- **Publish no disponible en la pantalla del Catalog**: sin un canal guardado o sin un Test it exitoso desde el último cambio, la pantalla del Catalog muestra su Publish desactivado con su motivo en palabras y un enlace que abre Integrations.
- **Integrations**: una prueba del front muestra:
  - el enlace a la pantalla del Catalog, ningún estado del Pinned catalog y ningún Publish;
  - campos vacíos y ninguna línea "Saved" sin nada guardado;
  - la línea "unpin it yourself in Telegram" después de un cambio de token o de canal.
- **La línea de ayuda del token (criterio 12)**: una prueba del front del formulario compartido muestra:
  - sin token guardado, "Saved encrypted and never shown again." bajo "Bot token" y atada con `aria-describedby`;
  - con un token guardado y sin tocar Change, solo "Saved on … · not shown again", sin la línea de ayuda;
  - con un token guardado, al tocar Change, la línea de ayuda bajo el campo reabierto, atada con `aria-describedby`;
  - ante un Test it rechazado, la línea en su lugar con el motivo debajo.

  Capturas claro y oscuro, teléfono y computadora, de `ConfiguracionIntegraciones`, `OnboardingBot` y `OnboardingBotCompu`. Ninguna lista de infractores, tolerancia ni control se amplía. 100% de aprobación.
- **Motivos de Test it (criterio 7)**: 100% de aprobación.
  - Hay una prueba por causa: 401; 403 (tanto "can't initiate conversation" como "blocked by the user"); 400 chat not found, que muestra "We could not find your chat: check the number and tap Start in your bot."; Telegram caído, 429 o sin conexión; demasiado largo; y cualquier otra falla.
  - Cada una muestra su texto fijo, no repite nada de lo tipeado, conserva el formulario y no guarda nada.
- **Test it nunca le echa la culpa al canal (criterio 8)**: en cada falla de Test it, "The bot cannot post in the channel" nunca aparece. Publish y la Upkeep contra el canal lo siguen produciendo, y sus estados y el aviso de Home no cambian. 100% de aprobación.
- **Línea de ayuda (criterio 9)**: una prueba del front muestra la nueva línea de ayuda del chat propio y la línea de ayuda del canal sin cambios.
- **Find my chat**: 100% de aprobación.
  - Exactamente un chat privado (con varios mensajes) completa el campo y reemplaza un número existente.
  - Cada uno de estos muestra su propio motivo y deja el campo como estaba: sin mensajes, más de un chat privado, mensajes que no se pueden leer, otra falla, un token malo y Telegram caído.
  - Los grupos y los canales nunca se cuentan.
  - El token tipeado se usa por sobre el guardado.
  - Sin token, el botón está desactivado con "Enter the token first".
  - La búsqueda no guarda nada.
  - Un campo completado dispara la confirmación de cambios sin guardar.
  - La respuesta tiene solo el número o un código de negativa.
- **Secreto y aislamiento (criterio 5)**:
  - después de una corrida completa del front, el token, el número encontrado y cualquier texto de Telegram no están en ninguna respuesta más allá del número puesto en el campo, ni en ninguna línea de log ni en el almacenamiento del navegador;
  - cada ruta, incluidas la de Find my chat y la del Test send con los Bot settings guardados, está en el barrido y en la prueba de rutas protegidas, y no revela nada desde otro Business: las que leen responden 404 o vacío, y el Test send usa solo lo guardado por el Business de la Session.

  0 filtraciones.
- **Sin curl (criterios 6, 10)**: una corrida de punta a punta del front, desde una ventana de teléfono:
  - en Settings → Integrations, ingresa el token, corre Test it con un chat sin iniciar y ve su motivo;
  - completa el chat propio con Find my chat e ingresa el chat del canal;
  - corre Test it con éxito;
  - sigue el enlace de Integrations a la pantalla del Catalog, ve Publish activado y lo corre;
  - ve "Up to date" en la pantalla del Catalog y ninguna línea en Home.
- **Integrations se ve como en el diseño (criterio 11)**, leído del PR, sin telemetría:
  - se adjuntan las capturas de antes y después, con el diff de deshacer que define el "antes" cuando el rediseño ya se había integrado; el PR registra el script, la única instalación, la fecha y la versión de fontsource;
  - cuatro lados (teléfono y computadora, claro y oscuro), cada uno con un resultado en `index.json` y en la salida de `ae.mjs`: 0 faltantes;
  - `ae.mjs` sale con 0, o cada línea distinta de cero se corresponde en el PR con "buscada" o con un arreglo: 0 diferencias sin listar ni arreglar en el head que se integra;
  - las suites de pinned-catalog, navigation, icon-and-text y feedback pasan con 0 pruebas editadas.
- **Publish catalog desde Products: un toque, un final (criterio 13)**:
  - en el arnés del hook con la hoja, cada toque termina en el toast sin línea o en exactamente una línea; las pruebas unitarias de `lineFor` cubren toda la tabla de precedencia, incluida una negativa seguida de un cambio a no disponible, donde gana no disponible;
  - el e2e "Publish within 2 taps" (`web/e2e/tapBudget.spec.ts`), con los Bot settings guardados y probados una vez antes de contar (`readyToPublish`, por la API real contra `E2eTelegram`, sin `page.route`), publica desde Products en cada Tab root y ve "Catalog published" en 2 toques como máximo hasta el botón "Publish catalog";
  - un vitest en `PublishCatalog.test.tsx` cambia de vista (navegación `replace`) dentro de los 3 s de un éxito y ve que el toast sigue en pantalla (parte 2 de #1285).

  100% de aprobación.
- **Publish catalog desde Products: nunca trabado (criterio 14)**: con `not_tested` y con `channel_missing` la línea se ve sin tocar, y un toque da 1 navegación a Integrations y 0 POST; el botón está desactivado en 0 estados; en la costura de fetch de la pantalla de Products, una lectura de `/first-run` fallida o retenida más allá de su espera igual da 1 POST, y un toque con nada para ofrecer muestra su línea ("Add a product with a price and its stock") con 0 POST; el vitest en la costura de fetch de Products para "no disponible abre Integrations" llegó con la parte 2 de #1285.
- **Publish catalog desde Products: nunca dos veces (criterio 15)**: dos toques en un mismo acto, o un toque mientras trabaja, dan exactamente 1 POST; mientras trabaja tiene `aria-busy` y dice "Publishing…"; 0 apariciones de token, número de chat o nombre del bot en cualquier estado.
- **Publish catalog desde Products: nada salta (criterio 16)**:
  - la compuerta de lectura (parte 2 de #1285), en `PublishCatalog.test.tsx`, con Testing Library en la costura de fetch y temporizadores falsos avanzados en `READINESS_WAIT_MS`: con la disponibilidad retenida, la vista Catalog sigue `aria-busy` hasta liberarla, y entonces la línea y las filas aparecen juntas; con la disponibilidad rechazada, las filas salen en el acto; con una lectura que nunca responde, las filas salen al pasar `READINESS_WAIT_MS` sin línea, y resolverla después como no disponible muestra la línea; con la disponibilidad retenida, la vista Stock no está `aria-busy` una vez que responden products y stock; con un éxito o una falla ya en la caché, Products nunca está `aria-busy` al llegar; un éxito seguido de un toque cuya relectura falla deja el área liberada; en la disposición de computadora, retenida está `aria-busy` con el botón a la vista y liberada muestra las filas. Además, una prueba unitaria de `publishGated` en `ProductsPhoneBodies.test.tsx`. 100% de aprobación;
  - el proyecto mobile de `npm --prefix web run e2e` recorre el estado por defecto de `Productos` y `ProductosOscuro` con el botón a la vista, sin ningún infractor agregado, y el Mobile check sigue en verde en sus celdas existentes; una celda en rojo se informa (fila, tema, control, medida) en el PR y en GH-1285 y espera al dueño;
  - llegó con #1291: tres WalkStates de la vista Catalog, en `web/src/mobile-standard/statesRecords.ts` (con `offendersAs: 'Productos'` y en `STATE_NAMES`), medidos en cada celda de `Productos` y `ProductosOscuro`, en los dos temas. `products/publish-not-ready` junta los cuadros `loading` (la lectura de disponibilidad retenida) y `loaded` (la línea y las filas juntas). `products/publish-pending` junta `loaded` (antes del toque) y `released` (después de la relectura retenida del toque), este último solo para corrimiento (en una corrida con traza, a 375x812 en los dos temas, ese cuadro lleva el aviso 'Catalog published', porque el aviso vive 3000 ms). `products/publish-nothing-to-offer` junta `loaded`, con la línea de nada para ofrecer. Los seis controles (corrimiento de contenido dentro de `CONTENT_SHIFT_PX` 48, contraste, tamaño de texto, objetivo táctil, `user-select` y `touch-action`) se cubren entre los tres estados juntos, no en cada uno; el corrimiento de la primera carga queda con el recorrido retenido de las propias filas `Productos` y `ProductosOscuro`. 'Publishing…' no se mide: el recorrido solo juzga la pantalla ya liberada (decisión del dueño). 0 infractores agregados, 0 listas, tolerancias o controles ampliados; el PR adjunta el resultado del proyecto mobile y los conteos de infractores de `compare.sh`, y lista la diferencia de captura a 900 px (solo el botón).
- **El link se fue del todo (D-69509906)**: 0 archivos o imports de `SendCatalog` y 0 links con el texto del link retirado dibujados; la vista Stock muestra 0 botones "Publish catalog" y la vista Catalog muestra uno (`stockSegment.spec.ts`). Desde la parte 1 de #1285 ya no existen `mandarCatalogo`, `CATALOG_DISABLED_REASON` ni la línea vieja del Onboarding, y una búsqueda sin distinción de mayúsculas del texto del link retirado sobre `web/src` y `web/e2e` da 0 resultados.
- **Los docs dicen lo que hace el código (parte 3 del plan de GH-1285)**: una búsqueda sin distinción de mayúsculas del texto del link retirado sobre las líneas que esa parte escribe o cambia en `docs/product/` da 0 resultados; onboarding.md, pinned-catalog.md, catalog.md, navigation.md y results.md no se contradicen sobre la lectura al tocar ni la compuerta de lectura; solo este archivo dice el valor de `READINESS_WAIT_MS`; y el job docs pasa sin ningún doc generado en el commit.
- **Los docs de Publish concuerdan (criterio 17, parte 7 de GH-499)**, leído del diff, sin telemetría:
  - una búsqueda sin distinción de mayúsculas del texto del link retirado sobre navigation.md, pinned-catalog.md y catalog.md da 0 resultados;
  - ninguno de los tres le da un estado desactivado a Publish catalog de Products; el único Publish que se describe desactivado es el de la pantalla del Catalog;
  - navigation.md criterio 1 pone Publish a 2 toques como máximo desde cualquier Tab root por Products → "Publish catalog", y ningún doc le da a la pantalla del Catalog un presupuesto propio de 2 toques;
  - la línea de nada para ofrecer de Products es "Add a product with a price and its stock" en los tres, y "Nothing to offer for now." aparece solo como la línea vacía del Pinned catalog;
  - ninguno contradice las entradas **Publish**, **Pinned catalog** y **Bot settings** de CONTEXT.md;
  - el diff toca solo docs (los tres y CONTEXT.md): 0 archivos de código, copy o pruebas, y el job docs pasa.

  100% de aprobación.

## Fuera de alcance

- Tomar pedidos por el bot.
- Más de un canal por Business.
- Desfijar o eliminar mensajes viejos.
- Partir un Catalog largo en varios mensajes, o cortarlo.
- Que la Upkeep envíe un mensaje nuevo por su cuenta.
- Un estado pendiente, o un control de reintento.
- El estado del Pinned catalog o Publish en Integrations.
- Revisar el formato de los chats.
- Actualizaciones en vivo mientras una pantalla está abierta.
- Un bot compartido entre Businesses.
- Cambiar los motivos del canal, de Publish o de la Upkeep.
- Cualquier revisión del canal en Test it o Find my chat.
- Distinguir un número de chat propio equivocado de un chat sin iniciar cuando Telegram responde "chat not found" para los dos.
- Cambiar la configuración del bot en Telegram (un webhook, por ejemplo), o pedirle al vendedor que lo haga.
- Guardar un número encontrado por Find my chat sin un Test it exitoso.
- Mostrar los nombres o nombres de usuario de las personas que le escribieron al bot, o dejar que el vendedor elija entre varias.
- Un requisito o una política nueva para rediseños futuros; juzgar si Integrations se ve bien; comparar después del merge o en la revisión de diseño.
- Separar el formulario para que solo el Onboarding muestre la línea de ayuda del token, o mostrarla solo a un Business que nunca guardó un token; cambiar lo que hace "Saved on … · not shown again" mientras Change está abierto; cambiar la redacción o el lugar de los motivos de Test it; quitar "Enter the token first" (pendiente del dueño).
- En Publish catalog desde Products (GH-848): cambiar la Upkeep, el Publish de la pantalla del Catalog o el de Integrations; actualizar el dibujo `Productos` / `ProductosOscuro`; arreglar desde Products la configuración que frena un Publish (eso pasa en Integrations); agregar o redirigir una dirección del front.
- En la compuerta de lectura de Products (parte 2 de #1285): una regla nueva sobre la línea de no disponible junto a un error; cambiar lo que hace el botón; un dibujo, un texto o un aspecto de carga nuevos; hacer esperar a la vista Stock.
- En los docs de la parte 3 del plan de GH-1285: cambiar el código, el comportamiento o algún texto de pantalla; editar el historial fechado, las decisiones del dueño o los ADRs; la medición de los WalkStates, que es de la parte 3 de #1285.
- En los docs de la parte 7 de GH-499: cambiar código, copy, e2e o vitest; quitarle el estado desactivado al Publish de la pantalla del Catalog; editar otros archivos de `docs/product/` que todavía lleven el texto del link retirado (se listan como seguimiento en el PR); editar el historial fechado, las decisiones del dueño o los ADRs.
- En el Test send con los Bot settings guardados (parte 1 de GH-2320): el botón que lo ofrece, su lectura de disponibilidad, dónde se ve su resultado y cualquier otro cambio de pantalla, que son de partes posteriores; configurar por primera vez o cambiar el bot o los chats, que sigue siendo de Test it; cambiar Publish o la Upkeep.
