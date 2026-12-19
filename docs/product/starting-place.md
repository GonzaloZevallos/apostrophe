## Jobs

**Cuando** empiezo una venta desde donde estoy (Home, Sales, Customers, Products o la ficha de un Customer) y después salgo sin guardar, **quiero** volver a donde empecé, **para** seguir con lo que estaba haciendo sin buscar de nuevo mi lugar. (Parte 4 de GH-1687, dentro del flip de GH-496. Afina el job de navegación de navigation.md, "que cada pantalla me dé la misma forma de salir y volver… sin perder mi lugar", aplicado a New sale; no es un job nuevo de producto. Una venta guardada es otro job: quien vende quiere ver lo que registró, así que ese caso no cambia).

# Starting place

El **Starting place** es la pantalla desde la que se abrió New sale dentro de la app. Lo registra la entrada que abre New sale en el estado de la navegación, y New sale vuelve a él cuando quien vende sale sin guardar. Es parte de cómo llegó quien vende, no de la **Sale in progress**: una recarga pierde la venta en curso, pero conserva el Starting place.

La entrevista de esta parte supuso que Close y "Yes, discard it" llevaban siempre a Sales. El código mostró otra cosa: las tres entradas ya son `BotonLink` → `InAppLink`, que pone la marca con `inAppState`, así que New sale en vivo ya volvía al Starting place. Esta parte no cambió ese comportamiento ni ningún archivo de producción: lo fijó con tests, para que ni el flip de GH-496 ni otro cambio lo rompan en silencio. Si se rompiera, quien vende tendría que tocar de nuevo la pestaña o volver a buscar al Customer, y esto último es lo más caro, porque tiene que buscarlo otra vez.

## Criterios de éxito

1. **Vuelve a donde empezó.** Desde cada una de las tres entradas (el + de la barra del celular, el "+ New sale" de la barra lateral y el link New sale de la ficha de un Customer), Close y "Yes, discard it" vuelven a la pantalla desde la que se abrió New sale. Desde la ficha de un Customer, es la ficha del mismo Customer.
2. **El gesto de volver es Close.** En el celular, el gesto de volver lleva al mismo lugar que Close, porque son la misma acción (**Sheet**).
3. **Guardar no cambia.** Una venta guardada sigue llevando a su detalle de Sale.
4. **Sin Starting place, Sales.** Una New sale abierta sin Starting place (una dirección directa, un link abierto en otra pestaña) va a Sales, la pantalla madre que la Navigation le da a New sale.
5. **Sin toques de más y sin registros.** Salir nunca lleva toques de más ni registra nada. La Sale in progress se tira.

## Reglas

- **Las entradas.** Las únicas entradas en vivo a New sale son el + de la barra del celular y el "+ New sale" de la barra lateral (las dos en `web/src/shell/Shell.tsx`) y el link New sale de la ficha de un Customer (`web/src/screens/clientes/ClienteFicha.tsx`). Las tres marcan el Starting place, y la de la ficha también marca para qué Customer es la venta. La pantalla "Done" del Onboarding también lo marca.
- **Cómo se marca.** Las tres entradas son `BotonLink` → `InAppLink`, que arma el estado con `inAppState`; ninguna pantalla vuelve a poner la marca a mano. Para qué Customer es la venta va solo como el extra de `inAppState`, con `newSaleFor(customerId)`. Ningún archivo fuera de `inAppState.ts` escribe la marca inApp, y `findInAppLiterals` lo controla, también en las sondas de los tests.
- **Una sola acción.** En New sale, Close o "Yes, discard it" llevan al Starting place en una sola acción (un paso atrás en el historial), por más pasos internos que haya dado quien vende. Cerrar una Sheet interna (la de Expense o el Selector de una línea; la Customer search todavía no tiene ruta hasta el flip de GH-496) vuelve primero a New sale.
- **Recarga.** Después de una recarga en New sale, Close sigue llevando al Starting place. La Sale in progress se pierde.
- **Lo que se ve al volver.** El Starting place muestra lo que da volver por el historial, nada más: no hay memoria nueva de la vista elegida, del scroll ni de otro estado de la pantalla. El texto de la Products search sigue su propia regla (products-search.md).
- **Celular y computadora.** La misma regla rige en los dos.
- **Pantalla en vivo.** New sale en vivo (`NuevaVenta`, en SALE_NEW) resuelve la salida con `useBackOr(SALES)`: vuelve por el historial cuando está la marca y, cuando no está, reemplaza New sale por Sales, aunque haya otra pantalla detrás. Guardar reemplaza New sale por el detalle de la Sale, con o sin marca. SALE_NEW es un formulario, así que no dibuja flecha de volver.
- **Fijado por tests.** Tests de Testing Library, con router en memoria y fetch falso, fijan cada entrada: el + de la barra y el "New sale" de la barra lateral, abiertos desde Home, Sales y Customers, llevan a una ruta sonda de SALE_NEW con `isInApp` y `from` igual a esa pantalla, y el link real "New sale to <name>" de la ficha además con `readNewSaleState` igual al id del Customer. `NuevaVenta.startingPlace.test.tsx` fija las salidas: con la marca, Close en un formulario limpio y Close y después "Yes, discard it" en uno con líneas vuelven por el historial al Starting place, también después de abrir y cerrar Sheets internas; sin estado, van a Sales; un guardado lleva al detalle de la Sale. En `web/e2e/leaveWithBack.spec.ts`, dos pruebas de Playwright fijan la recarga: desde la ficha de un Customer (Close y "Yes, discard it" llevan a esa ficha) y desde el + de la barra en Customers (Close lleva a Customers).
- **Cómo encaja con la Navigation.** Cumple el criterio 22 de navigation.md ("Close" de un formulario abierto desde dentro de la app vuelve a la pantalla anterior) también para "Yes, discard it" y para la ficha de un Customer. No cambia ninguna regla de la Navigation.
- **Nada visible cambia.** No hay ningún elemento, disposición ni texto nuevo, ni ninguna clave nueva en el Copy module.
- **Los tests acompañan.** Un cambio que mueve adónde lleva una pantalla en vivo migra en el mismo diff cada spec e2e y cada test de vitest que afirmaba el destino viejo, y nunca vuelve a poner un elemento para un localizador (D-69509906). En esta parte no hubo nada que migrar: ningún spec afirmaba Sales después de salir de New sale desde estas entradas.

## Fuera de esta capacidad

- Adónde lleva atrás desde el detalle de una Sale.
- Cualquier otra entrada a New sale.
- El Anfitrión de New sale, que sigue sin ruta y listado en `web/scripts/docs/front-exclude.json` hasta el flip de GH-496 (sale-in-progress.md).

## Métricas

- Desde cada una de las tres entradas, Close y "Yes, discard it" llevan al Starting place en 1 acción: 0 toques extra para volver a la pantalla de origen, la ficha del mismo Customer incluida.
- Cada una de las tres entradas y cada una de las tres salidas de NuevaVenta (con marca, sin estado, guardado) tiene un test que la fija, y la recarga tiene una prueba e2e; 0 aserciones de e2e o vitest esperan Sales después de Close o de descartar una New sale abierta con Starting place.
- La medida del BRIEF no cambia: una venta se sigue registrando desde el celular en menos de un minuto, y guardar sigue llevando al detalle de la Sale.
