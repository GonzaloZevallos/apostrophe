## Jobs

**Cuando** empiezo una venta desde donde estoy (Home, Sales, Customers, Products o la ficha de un Customer) y después salgo sin guardar, **quiero** volver a donde empecé, **para** seguir con lo que estaba haciendo sin buscar de nuevo mi lugar. (Parte 4 de GH-1687, dentro del flip de GH-496. Afina el job de navegación de navigation.md, "que cada pantalla me dé la misma forma de salir y volver… sin perder mi lugar", aplicado a New sale; no es un job nuevo de producto. Una venta guardada es otro job: quien vende quiere ver lo que registró, así que ese caso no cambia).

# Starting place

El **Starting place** es la pantalla desde la que se abrió New sale dentro de la app. Lo registra la entrada que abre New sale en el estado de la navegación, y New sale vuelve a él cuando quien vende sale sin guardar. Es parte de cómo llegó quien vende, no de la **Sale in progress**: una recarga pierde la venta en curso, pero conserva el Starting place.

Antes de esta parte, Close y "Yes, discard it" en New sale llevaban siempre a Sales, empezara donde empezara quien vende. Quien vendía tocaba de nuevo la pestaña o volvía a buscar al Customer, y esto último era lo más caro, porque tenía que buscarlo otra vez.

## Criterios de éxito

1. **Vuelve a donde empezó.** Desde cada una de las tres entradas (el + de la barra del celular, el "+ New sale" de la barra lateral y el link New sale de la ficha de un Customer), Close y "Yes, discard it" vuelven a la pantalla desde la que se abrió New sale. Desde la ficha de un Customer, es la ficha del mismo Customer.
2. **El gesto de volver es Close.** En el celular, el gesto de volver lleva al mismo lugar que Close, porque son la misma acción (**Sheet**).
3. **Guardar no cambia.** Una venta guardada sigue llevando a su detalle de Sale, como antes.
4. **Sin Starting place, Sales.** Una New sale abierta sin Starting place (una dirección directa, un link abierto en otra pestaña) sigue yendo a Sales, la pantalla madre que la Navigation le da a New sale.
5. **Sin toques de más y sin registros.** Salir nunca lleva toques de más ni registra nada. La Sale in progress se tira, como antes.

## Reglas

- **Las entradas.** Las únicas entradas en vivo a New sale son el + de la barra del celular y el "+ New sale" de la barra lateral (las dos en `web/src/shell/Shell.tsx`) y el link New sale de la ficha de un Customer (`web/src/screens/clientes/ClienteFicha.tsx`). Las tres marcan el Starting place, y la de la ficha también marca para qué Customer es la venta. La pantalla "Done" del Onboarding ya lo marcaba.
- **Cómo se marca.** Cada entrada arma su estado solo con `inAppState(location)`, y la ficha con `inAppState(location, newSaleFor(customerId))`; `newSaleFor` va solo como el extra de `inAppState`. Ningún archivo fuera de `inAppState.ts` escribe la marca inApp, y `findInAppLiterals` lo controla, también en las sondas de los tests.
- **Una sola acción.** En New sale, Close o "Yes, discard it" llevan al Starting place en una sola acción, por más pasos internos que haya dado quien vende. Cerrar una Sheet interna (la Customer search, por ejemplo) vuelve primero a New sale, como antes.
- **Recarga.** Después de una recarga en New sale, Close sigue llevando al Starting place. La Sale in progress se pierde, como antes.
- **Lo que se ve al volver.** El Starting place muestra lo que da volver por el historial, nada más: no hay memoria nueva de la vista elegida, del scroll ni de otro estado de la pantalla. El texto de la Products search sigue su propia regla (products-search.md).
- **Celular y computadora.** La misma regla rige en los dos.
- **Pantalla en vivo.** New sale en vivo (`NuevaVenta`, en SALE_NEW) ya resuelve la salida con `useBackOr(SALES)`: vuelve por el historial cuando está la marca y va a Sales cuando no está. Esta parte no la cambia.
- **Cómo encaja con la Navigation.** Hace que el criterio 22 de navigation.md ("Close" de un formulario abierto desde dentro de la app vuelve a la pantalla anterior, con New sale desde el + y desde la barra lateral nombradas) valga también para "Yes, discard it" y para la ficha de un Customer. No cambia ninguna regla de la Navigation.
- **Nada visible cambia.** No hay ningún elemento, disposición ni texto nuevo, ni ninguna clave nueva en el Copy module.
- **Los tests acompañan.** Un cambio que mueve adónde lleva una pantalla en vivo migra en el mismo diff cada spec e2e y cada test de vitest que afirmaba el destino viejo, y nunca vuelve a poner un elemento para un localizador (D-69509906).

## Fuera de esta capacidad

- Adónde lleva atrás desde el detalle de una Sale.
- Cualquier otra entrada a New sale.
- El Anfitrión de New sale, que sigue sin ruta y listado en `web/scripts/docs/front-exclude.json` hasta el flip de GH-496 (sale-in-progress.md).

## Métricas

- Desde cada una de las tres entradas, Close y "Yes, discard it" llevan al Starting place en 1 acción: 0 toques extra para volver a la pantalla de origen, la ficha del mismo Customer incluida (antes: al menos 1 toque más desde Sales, y una búsqueda del Customer desde su ficha).
- 0 aserciones de e2e o vitest que esperan Sales después de Close o de descartar una New sale abierta con Starting place.
- La medida del BRIEF no cambia: una venta se sigue registrando desde el celular en menos de un minuto, y guardar sigue llevando al detalle de la Sale.
