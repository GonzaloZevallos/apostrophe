## Jobs

- **Cuando** se rompe una pantalla mientras trabajo, muchas veces en el teléfono y en medio de registrar algo, **quiero** que me digan con claridad que falló y poder recargar con un toque, **para** volver a mi trabajo sin leer texto técnico ni confundir una pantalla muerta con una que funciona.
- **Cuando** una pantalla se rompe y Reload me vuelve a mostrar la misma tarjeta, **quiero** salir a Home con un toque, **para** seguir trabajando con el resto de la app sin editar la dirección ni cerrarla.

# Crash message

## Qué es

El Crash message es lo que la app muestra cuando una pantalla se rompe al dibujarse, o cuando la app falla por fuera de sus rutas y no se puede dibujar entera: una tarjeta con el Attention icon, la oración "Something went wrong." y el botón **Reload**, y debajo de ella, según la dirección, la acción **Go to Home**. Ocupa el lugar de lo que se rompió, en cualquier dirección de la app, con la sesión iniciada o no. Reemplaza a la página de error propia del router, que mostraba texto técnico y ningún paso claro para seguir.

Vale primero para el teléfono, y también para la computadora y para quien todavía no inició sesión (Sign in, Invitation, Reset).

## Qué ve la persona

- La oración aparece una sola vez. Nunca se ve la página del router, un código ni un texto técnico.
- La tarjeta es la misma sea cual sea el error.
- No dice si algo se guardó o no.
- No pide reportar nada.

### La Navigation

| Qué se rompe | Navigation |
|---|---|
| Una pantalla, o el marco de una sección (Home, Settings, Products, Customers) | Se queda donde esa dirección la muestra normalmente |
| El marco que la dibuja o alguno que lo contiene (`Shell`, `GatedLayout`, `Root`) | No se muestra |
| Onboarding, Sign in, Invitation, Reset | No se muestra: estas direcciones nunca la tienen |
| Algo por fuera de las rutas: la app no se puede dibujar entera | No se muestra |
| Una dirección desconocida | Como la muestra normalmente esa dirección: hoy lleva a Home, así que vale el caso de Home |

- Un formulario o una Sheet que en el teléfono no muestra la barra tampoco la muestra cuando se rompe: las salidas son Reload y Go to Home.
- En la computadora, Record payment y New price no muestran la barra lateral, y tampoco la muestran cuando se rompen.
- La flecha de volver se queda solo donde la dibuja `Shell`, como en el detalle de una Sale, en el teléfono y en la computadora. Donde la dibuja la propia pantalla, como en las páginas de un Product en el teléfono, se va con ella.
- En el detalle de una Sale que se rompió, la flecha dice siempre `‹ Sales`, también si la Sale se abrió desde la cuenta de un Customer y antes mostraba su nombre: la pantalla rota ya no puede darlo. Igual vuelve por el historial, a la pantalla anterior ([Flecha de volver](back-arrow.md)).

### Lo que queda alrededor

- Detrás de un formulario o de una Sheet que se rompió no queda una copia muerta de la pantalla de atrás, ni en el teléfono ni en la computadora.
- Una lista que sigue viva queda a la vista y se puede usar. Por ejemplo, si New product se rompe en la computadora, la tarjeta queda al lado de la lista de Products.
- Si se rompe el marco de una sección, la tarjeta ocupa el lugar de la sección entera, con su lista incluida.
- Solo se ocultan los paneles muertos (`.behind-pane` y los paneles `[inert]`), nunca una lista viva ni la Navigation.

### Cómo se ve

- La tarjeta tiene la misma disposición que la de "That's gone" y ocupa el ancho libre. Nunca usa el recuadro de aviso ámbar.
- Go to Home va fuera de la tarjeta, centrada justo debajo, con el aspecto del botón secundario, un ícono de inicio y sin subrayado. Mide al menos 44×44.
- Los íconos son decorativos y la oración se anuncia como una alerta.
- Sus textos son `common:somethingWentWrong`, `common:reload` y `common:goToHome`, nunca `common:genericError`.

## Reload

- Vuelve a cargar por completo la misma dirección, con un toque.
- Un doble toque en el botón no hace zoom (`touch-action: manipulation`).
- Si la causa sigue ahí, aparece otra vez la misma tarjeta.
- No conserva nada de lo tipeado: una Sale in progress vive solo en memoria y se pierde.
- Una Sheet que estaba abierta sobre un formulario no se vuelve a abrir.

## Go to Home

Es la segunda acción, para salir de una pantalla que se rompe cada vez.

| Dirección donde está la persona | Acciones |
|---|---|
| Home, y las direcciones públicas: Sign in, Invitation, Reset | Reload |
| Cualquier otra, incluidas Analysis, Onboarding y las desconocidas | Reload y Go to Home |

- Depende solo de la dirección en la que está la app al dibujar la tarjeta, no de qué se rompió ni de si hay una sesión iniciada. Una barra al final de la dirección no cambia el resultado. Lo decide `offersGoToHome` en `web/src/routes.ts`.
- Si la app ya llevó una dirección desconocida a Home antes de romperse, vale la regla de Home.
- En Home repetiría Reload, y en una dirección pública quien mira puede no tener sesión: por eso ahí no aparece.
- Se ve desde el primer momento, junto con Reload: la app no cuenta intentos. También aparece donde ya hay Navigation o flecha de volver, que no cambian.
- Es un link que abre Home con una carga completa, nunca una navegación dentro de la app. Lo que Home muestra después sigue sus reglas de siempre: sin sesión, pide iniciarla.
- No conserva nada de lo tipeado, igual que Reload, y no pide confirmación.
- Un doble toque no hace zoom.

## Fuera de las rutas

Cuando la app falla por fuera de sus rutas, por ejemplo en un provider que las envuelve o en el router mismo, y no se puede dibujar entera, muestra la misma tarjeta, sin la Navigation. Go to Home sigue la misma regla que en una pantalla rota, y las dos acciones son cargas completas.

Límites:

- Una falla antes de que la app se dibuje por primera vez, como al cargar su código, todavía deja la página en blanco.
- Si falla la propia tarjeta, nada la reemplaza.
- La dirección puede cambiar después de dibujada la tarjeta (con Back, o por una respuesta tardía que termina la Session). La tarjeta conserva las acciones que tenía, y Reload carga la dirección nueva.

## Reglas

- Toda ruta que dibuja algo usa `CrashScreen` como su `errorElement`, sin ningún envoltorio. Lo pone un solo lugar de `web/src/router.tsx` para toda la tabla de rutas, y un test las recorre y falla si a alguna le falta.
- Por fuera de las rutas, `App` envuelve todo lo que dibuja en `AppBoundary` (`web/src/components/AppBoundary.tsx`), que muestra la misma `CrashScreen`.
- La tarjeta no recibe props ni depende del router, de una lectura ni de un provider de la app, así que se puede dibujar donde sea que haya fallado algo.
- Nada lee el error capturado, y la tarjeta no agrega ningún registro ni reporte.
- Ningún código de producción tiene un switch o parámetro que sirva solo para romper una pantalla.
- La oración es propia de la tarjeta. "Something went wrong. Try again." es otro mensaje, para una acción que no terminó.
- En el teléfono cumple el estándar móvil sin ningún infractor en las listas del Mobile check.

## Fuera de alcance

- Registrar el error o averiguar por qué pasó: es de [Error records](error-records.md).
- Los pedidos que fallan y la falta de conexión: son de [Offline notice](offline-notice.md) y de los avisos de cada pantalla.
- Recuperar el trabajo sin guardar.

## Métricas

1. **Siempre el mismo mensaje.** Cuando se rompe una pantalla, el marco de una sección o un marco de la app, o la app falla por fuera de sus rutas, con la sesión iniciada o no, hay exactamente un aviso con "Something went wrong." y 0 apariciones del texto del error o de la página del router. Hay 0 rutas que dibujan algo sin la tarjeta. Lo prueba `web/src/router.crash.test.tsx`: rompe pantallas representativas, los cuatro marcos de sección, `Shell`, `GatedLayout`, `Root`, Onboarding y Sign in, y cubre las demás rutas, Invitation y Reset incluidas, con el recorrido de la tabla. Lo de afuera de las rutas lo prueba `web/src/App.crash.test.tsx`, que rompe los providers y el router.
2. **Reload recarga de verdad.** Un toque hace una carga completa de la misma dirección. Lo prueba `web/e2e/crashScreen.spec.ts`.
3. **Nada muerto parece vivo.** Con un formulario roto hay 0 paneles muertos a la vista, en el teléfono y en la computadora, y una lista viva sigue presente y usable. Lo prueban los dos archivos anteriores y `web/src/components/CrashScreen.css.test.ts`.
4. **Cumple en el teléfono.** El Mobile check recorre el estado `sale/crash-card`, con las dos acciones, con 0 infractores nuevos. Reconoce la tarjeta por el texto de Reload, porque la oración también es el comienzo de otro mensaje.
5. **Siempre hay una salida que sirve.** Desde cualquier dirección que no sea Home ni una pública, un toque en Go to Home hace una carga completa y termina en Home; en Home y en las públicas hay 0 apariciones de Go to Home. Lo prueban los tests de `offersGoToHome` y de la tarjeta para cada tipo de dirección, `web/src/router.crash.test.tsx` y `web/e2e/crashScreen.spec.ts`.
