## Jobs

- **Cuando** se rompe una pantalla mientras trabajo, muchas veces en el teléfono y en medio de registrar algo, **quiero** que me digan con claridad que falló y poder recargar con un toque, **para** volver a mi trabajo sin leer texto técnico ni confundir una pantalla muerta con una que funciona.

# Crash message

Lo que lleva la marca **Planned in GH-1905 (not yet in the code)** todavía no existe.

## Qué es

El Crash message es lo que la app muestra cuando una pantalla se rompe al dibujarse: una tarjeta con el Attention icon, la oración "Something went wrong." y el botón **Reload**. Ocupa el lugar de lo que se rompió, en cualquier dirección de la app, con la sesión iniciada o no. Reemplaza a la página de error propia del router, que mostraba texto técnico y ningún paso claro para seguir.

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
| Una dirección desconocida | Como la muestra normalmente esa dirección: hoy lleva a Home, así que vale el caso de Home |

- Un formulario o una Sheet que en el teléfono no muestra la barra tampoco la muestra cuando se rompe: la salida es Reload.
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
- Los íconos son decorativos y la oración se anuncia como una alerta.
- Sus textos son `common:somethingWentWrong` y `common:reload`, nunca `common:genericError`.

## Reload

- Vuelve a cargar por completo la misma dirección, con un toque.
- Un doble toque en el botón no hace zoom (`touch-action: manipulation`, solo en el botón de esta tarjeta).
- Si la causa sigue ahí, aparece otra vez la misma tarjeta.
- No conserva nada de lo tipeado: una Sale in progress vive solo en memoria y se pierde.
- Una Sheet que estaba abierta sobre un formulario no se vuelve a abrir.

## Go to Home

**Planned in GH-1905 (not yet in the code)**: una segunda acción, **Go to Home**, para salir de una pantalla que se rompe cada vez. No aparece cuando lo que se rompió es Home ni antes de iniciar sesión.

## Fuera de las rutas

**Planned in GH-1905 (not yet in the code)**: el mismo mensaje cuando la app falla por fuera de sus rutas y no se puede dibujar entera.

## Reglas

- Toda ruta que dibuja algo usa `CrashScreen` como su `errorElement`, sin ningún envoltorio. Lo pone un solo lugar de `web/src/router.tsx` para toda la tabla de rutas, y un test las recorre y falla si a alguna le falta.
- La tarjeta no recibe props ni depende del router, de una lectura ni de un provider de la app, así que se puede dibujar donde sea que haya fallado algo.
- Nada lee el error capturado, y la tarjeta no agrega ningún registro ni reporte.
- La oración es propia de la tarjeta. "Something went wrong. Try again." es otro mensaje, para una acción que no terminó.
- En el teléfono cumple el estándar móvil sin ningún infractor en las listas del Mobile check.

## Fuera de alcance

- Registrar el error o averiguar por qué pasó: es de [Error records](error-records.md).
- Los pedidos que fallan y la falta de conexión: son de [Offline notice](offline-notice.md) y de los avisos de cada pantalla.
- Recuperar el trabajo sin guardar.

## Métricas

1. **Siempre el mismo mensaje.** Cuando se rompe una pantalla, el marco de una sección o un marco de la app, con la sesión iniciada o no, hay exactamente un aviso con "Something went wrong." y 0 apariciones del texto del error o de la página del router. Hay 0 rutas que dibujan algo sin la tarjeta. Lo prueba `web/src/router.crash.test.tsx`: rompe pantallas representativas, los cuatro marcos de sección, `Shell`, `GatedLayout`, `Root`, Onboarding y Sign in, y cubre las demás rutas, Invitation y Reset incluidas, con el recorrido de la tabla.
2. **Reload recarga de verdad.** Un toque hace una carga completa de la misma dirección. Lo prueba `web/e2e/crashScreen.spec.ts`.
3. **Nada muerto parece vivo.** Con un formulario roto hay 0 paneles muertos a la vista, en el teléfono y en la computadora, y una lista viva sigue presente y usable. Lo prueban los dos archivos anteriores y `web/src/components/CrashScreen.css.test.ts`.
4. **Cumple en el teléfono.** El Mobile check recorre el estado `sale/crash-card` con 0 infractores nuevos.
