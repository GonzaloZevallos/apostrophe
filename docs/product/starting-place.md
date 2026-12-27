## Jobs

**Cuando** empiezo una venta desde donde estoy (Home, Sales, Customers, Products o la ficha de un Customer) y después salgo sin guardar, **quiero** volver a donde empecé, **para** seguir con lo que estaba haciendo sin buscar de nuevo mi lugar. (Parte 4 de GH-1687, dentro del flip de GH-496. Afina el job de navegación de navigation.md, "que cada pantalla me dé la misma forma de salir y volver… sin perder mi lugar", aplicado a New sale; no es un job nuevo de producto).

**Cuando** entrego un pedido, **quiero** agregar los Products y las cantidades, decir para quién es y cómo me pagó (o que me lo debe) y guardar en pocos toques, con los precios de ese día, **para** ver la Sale contada al instante donde empecé (lo vendido hoy, el Balance del Customer, el Stock) y poder deshacerla enseguida si me equivoqué. (Parte 1 de GH-1750, el flip de `sale-new` a NewSaleSheetHost. Es el primer trabajo de BRIEF, "una venta se registra desde el teléfono en menos de un minuto", con el resultado que cambia el flip: guardar ahora lleva al Starting place con el aviso y su Undo, no al detalle de la Sale. Reemplaza la nota anterior de este archivo, que decía que una venta guardada era otro trabajo y llevaba a su detalle).

# Starting place

El **Starting place** es la pantalla desde la que se abrió New sale dentro de la app. Lo registra la entrada que abre New sale en el estado de la navegación. New sale vuelve a él cuando quien vende sale sin guardar y, desde la parte 1 de GH-1750, también cuando guarda. Es parte de cómo llegó quien vende, no de la **Sale in progress**: una recarga pierde la venta en curso, pero conserva el Starting place.

La entrevista de la parte 4 de GH-1687 supuso que Close y "Yes, discard it" llevaban siempre a Sales. El código mostró otra cosa: las tres entradas ya eran `BotonLink` → `InAppLink`, que pone la marca con `inAppState`, así que New sale ya volvía al Starting place. Esa parte no cambió el comportamiento: lo fijó con tests. Si se rompiera, quien vende tendría que tocar de nuevo la pestaña o volver a buscar al Customer, y esto último es lo más caro.

Antes de la parte 1 de GH-1750, `sale-new` abría el formulario viejo (`NuevaVenta`) y un guardado reemplazaba New sale por el detalle de la Sale. Para ver si las cifras se habían movido, quien vende tenía que volver a mano. Ese desvío se saca: el detalle sigue a un toque desde la lista de Sales, y el aviso "Sale to {name} saved" con su Undo cubre el momento de "¿lo cargué bien?" (undo.md). Supuesto de la entrevista, sin verificar: nadie usa el detalle como paso después de guardar. Compartir el Sale bill sigue funcionando desde el detalle, al que se llega por la lista.

## Criterios de éxito

1. **Vuelve a donde empezó.** Desde cada entrada (el + de la barra del celular desde cualquier Tab root, Products incluido; el "+ New sale" de la barra lateral; el link New sale de la ficha de un Customer; y "Add my first sale" del Onboarding), Close y "Yes, discard it" vuelven a la pantalla desde la que se abrió New sale. Desde la ficha de un Customer, es la ficha del mismo Customer.
2. **El gesto de volver es Close.** En el celular, el gesto de volver lleva al mismo lugar que Close, porque son la misma acción (**Sheet**).
3. **Guardar también vuelve (desde la parte 1 de GH-1750).** Un guardado lleva al Starting place con el aviso "Sale to {name} saved" y su Undo, nunca al detalle de la Sale. Las cifras de esa pantalla ya incluyen la Sale: lo vendido hoy en Home, el Balance en la ficha del Customer, el Stock en Products. Hoy, pasar a otra pestaña cierra el aviso; que el aviso y Undo sigan ahí queda pendiente. Este criterio reemplaza al anterior "Guardar no cambia".
4. **Sin Starting place, Sales.** Una New sale abierta sin Starting place (una dirección directa como `/sales/new`, un link abierto en otra pestaña) va a Sales, la pantalla madre que la Navigation le da a New sale, tanto al salir como al guardar.
5. **Sin toques de más.** Salir o guardar nunca lleva toques de más. Salir no registra nada y tira la Sale in progress.
6. **Volver después de guardar no reabre la venta.** El Starting place toma el lugar de New sale en el historial: volver nunca reabre la Sale in progress terminada y se comporta como antes de abrir New sale. En el Onboarding: Done, Add my first sale, guardar, y se llega a Home con el aviso. Volver no regresa a Done.

## Reglas

- **La pantalla.** Desde la parte 1 de GH-1750, `sale-new` monta `NewSaleSheetHost`: la Sheet de New sale en el teléfono y el **New sale register** en la computadora. `NuevaVenta` queda en el repo, sin forma de llegar a ella, hasta que se borre. No figura en `web/scripts/docs/front-exclude.json` porque el detalle de la Sale todavía importa un texto de ese módulo.
- **Las entradas.** Las entradas a New sale son:
  - el + de la barra del celular y el "+ New sale" de la barra lateral, las dos en `web/src/shell/Shell.tsx`;
  - el link New sale de la ficha de un Customer (`web/src/screens/clientes/ClienteFicha.tsx`);
  - "Add my first sale" de la pantalla "Done" del Onboarding.
  Todas marcan el Starting place, y la de la ficha también marca para qué Customer es la venta. La dirección directa `/sales/new` no marca nada.
- **Cómo se marca.** Las entradas son `BotonLink` → `InAppLink`, que arma el estado con `inAppState`; ninguna pantalla vuelve a poner la marca a mano. Para qué Customer es la venta va solo como el extra de `inAppState`, con `newSaleFor(customerId)`. Ningún archivo fuera de `inAppState.ts` escribe la marca inApp, y `findInAppLiterals` lo controla, también en las sondas de los tests.
- **Una sola acción.** En New sale, Close, "Yes, discard it" y un guardado exitoso llevan al Starting place en una sola acción, por más Sheets apiladas que haya abierto quien vende (Customer search, Create customer, detalle de línea, Collect). Lo hacen con `close()`, con `leave()` o con `onSaved` → `leave()` del Anfitrión de New sale: un solo recorrido del historial hacia atrás o, sin entrada anterior de la app, `navigate(<padre>, {replace:true})`. Cerrar una Sheet apilada vuelve primero a New sale.
- **El guardado.** El aviso "Sale to {name} saved" se arma justo antes de `leave()` y se muestra en el Starting place (undo.md). Home se actualiza porque se vuelve a montar, como ruta hermana de `sale-new` bajo el Shell, y porque el `onSuccess` de la Collect Sheet ya borra la consulta del Panel. Al llegar, `GET /panel` se llamó dos veces. La parte 1 de GH-1750 no cambia esa línea ni `useUndoSale`.
- **Un solo registro por confirm.** Con un guardado en curso, confirm muestra el estado ocupado que la Collect Sheet ya tiene e ignora los toques que siguen: se manda un solo POST y se llega una sola vez.
- **Guardado fallido.** Con una falla de red se ve el Offline notice, Collect queda abierto con todas sus líneas, no aparece ningún aviso de guardado y no se cambia de pantalla. Un rechazo del servidor tiene la misma forma, con el rechazo en el lugar de avisos en línea que ya existe y con palabras que ya existen. Confirmar de nuevo reintenta el guardado con la misma Save key (save-key.md). Un guardado fallido nunca lleva al Starting place.
- **Recarga.** Después de una recarga en New sale, Close sigue llevando al Starting place. La Sale in progress se pierde.
- **Lo que se ve al volver.** El Starting place muestra lo que da volver por el historial, nada más: no hay memoria nueva de la vista elegida, del scroll ni de otro estado de la pantalla. El texto de la Products search sigue su propia regla (products-search.md). La única excepción: una Sale guardada desde la ficha de un Customer muestra, al volver a ella, la fila de esa Sale en la cuenta ([Payment reveal](payment-reveal.md)).
- **Celular y computadora.** La misma regla rige en los dos. Por Phone first, solo bloquea una capacidad que deja de andar en la computadora (Add en la tabla de resultados, guardar, Undo, Close, descartar). Las diferencias de disposición se informan como diferencias con el dibujo, o "not compared", y no se arreglaron en la parte 1 de GH-1750.
- **Filas del registro de pantallas.** `VentaGuardada` y `VentaGuardadaOscuro` eran filas hechas con el formulario retirado; se quitaron del registro (decisión del dueño). Las pantallas de venta guardada con el formulario nuevo llegan con la parte que agrega esos estados de recorrido. Las filas de `NuevaVenta` y `NuevaVentaCliente`, con sus gemelas oscuras y de computadora, recorren la pantalla nueva.
- **Fijado por tests.** Los casos ruteados pasan por el router real (`router.navigate`, después `<App />`) y arman su fetch falso solo con `web/src/test/routedNewSale.tsx`, sin ruta, bandera ni hook `data-*` solo para tests. Cubren:
  - el + de la barra desde Home y el "+ New sale" con Add desde la computadora, cada uno con el primer `GET /panel` ya respondido y retenido;
  - la ficha de un Customer y Products;
  - Undo en Home después de guardar;
  - la dirección directa;
  - el doble confirm;
  - el guardado fallido.
  En e2e, `web/e2e/leaveWithBack.spec.ts` fija la recarga y las salidas, y los specs sales, onboarding y tapBudget fijan la llegada después de guardar. Ningún test ruteado ni e2e pasa por `NuevaVenta`.
- **Cómo encaja con la Navigation.** Cumple el criterio 22 de navigation.md ("Close" de un formulario abierto desde dentro de la app vuelve a la pantalla anterior) también para "Yes, discard it", para un guardado y para la ficha de un Customer. No cambia ninguna regla de la Navigation.
- **Nada nuevo en el Copy module.** No hay ninguna clave nueva. El aviso, Undo, el Offline notice y las palabras de Collect ya existen.
- **Los tests acompañan.** Un cambio que mueve adónde lleva una pantalla migra en el mismo diff cada spec e2e y cada test de vitest que afirmaba el destino viejo, y nunca vuelve a poner un elemento para un localizador (D-69509906). La parte 1 de GH-1750 migra los helpers de venta y cada spec que afirmaba el detalle después de guardar, y borra `expenseLeaveOverSale.spec.ts`.

## Fuera de esta capacidad

- Adónde lleva atrás desde el detalle de una Sale.
- Borrar `NuevaVenta` del repo.
- El comportamiento de la Save key (save-key.md).
- Pulido dedicado de la computadora.

## Métricas

- Desde cada entrada, Close, "Yes, discard it" y un guardado exitoso llevan al Starting place en 1 acción: 0 toques extra para volver a la pantalla de origen, la ficha del mismo Customer incluida, y Sales para la dirección directa.
- 0 aserciones de vitest o e2e esperan el detalle de la Sale como llegada después de guardar en `sale-new`, y 0 esperan Sales después de salir de una New sale abierta con Starting place.
- En los casos ruteados desde Home (teléfono y computadora, con el Panel respondido y retenido), `GET /panel` se llamó 2 veces al llegar, lo vendido hoy incluye la Sale y se ve "Sale to {name} saved". Desde la ficha se ve el Balance nuevo, y desde Products el Stock nuevo.
- Con POST /sales retenido y dos toques en confirm se manda 1 POST y se llega 1 vez. Con una falla de red hay 0 avisos de guardado y Collect conserva el 100 % de sus líneas.
- La medida de BRIEF: una venta se registra desde el celular en menos de un minuto y, desde un Tab root con una Sale anterior pagada por completo ya cargada, en 7 toques como máximo (tapBudget).
