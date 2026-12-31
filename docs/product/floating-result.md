## Jobs

- **Cuando** toco una acción como Publish, Copy, Share o Send me a test en el teléfono, **quiero** ver enseguida si funcionó, sin que nada se mueva bajo mi mano ni quede tapado un botón que necesito, **para poder** seguir con el próximo toque sin buscar el resultado ni tocar lo que no era. (GH-2320. La parte 5 entrega el componente; el job se completa cuando una pantalla lo monte.)

# Floating result

## Qué es

El aviso que muestra el resultado de un toque por encima de la página. No ocupa lugar, no deja tapado un botón protegido y no mueve nada bajo la mano de quien vende.

Resuelve dos problemas:

- Un resultado dibujado en el flujo de la página empuja lo que tiene debajo, o puede quedar fuera de la vista. Es lo que este aviso viene a reemplazar.
- Un resultado que flota en un borde fijo puede tapar el botón que se quiere tocar después. Es lo que este aviso no puede repetir.

El teléfono es el caso principal. La computadora tiene la misma capacidad, sin pulido dedicado.

## Estado

Existe el componente, `FloatingResult` (`web/src/components/FloatingResult.tsx`), con su lógica de ubicación. **Todavía ninguna pantalla lo monta**, así que nada de lo que ve o hace una persona cambió, y los avisos y toasts de siempre siguen igual. Cuatro archivos en `web/scripts/docs/front-exclude/` registran como no montados el componente, su hook, el planificador y el lector (`components-FloatingResult-tsx.json`, `shell-useFloatingPlacement-ts.json`, `shell-floatingPlan-ts.json` y `shell-floatingTarget-ts.json`), y la parte de GH-2320 que lo monte borra los cuatro (D-62e6dc23).

## Un resultado por vez

- La pantalla lo tiene montado toda su vida y le pasa un resultado o nada. Sin resultado no se dibuja nada.
- Un resultado nuevo reemplaza al anterior. No hay cola, ni botón de cerrar, ni toque para sacarlo.
- Cada toque da un resultado nuevo, aunque su texto sea igual al anterior.
- El componente no tiene temporizador: la pantalla decide cuándo termina un resultado.

## Tipos

No agrega ningún estilo visual ni ningún texto propio.

| Tipo | Cómo se ve | Rol |
|---|---|---|
| Éxito | Como el toast de éxito de siempre (`AvisoExito`) | `status` |
| Atención | Como los avisos de atención de siempre, con el Attention icon junto a una oración corta que pasa la pantalla | `alert` |
| Sin conexión | El Offline notice, con su título y su detalle, sin ofrecer reintentar | `status` |

Una oración de atención larga se parte en varias líneas y se lee entera; nunca se corta con puntos suspensivos.

## Sin conexión, uno solo

- El resultado sin conexión no se dibuja mientras se ve el banner global o el aviso de falla de red propio de la pantalla.
- Un resultado ocultado así queda gastado y no aparece más tarde. Vale también para uno que ya se veía cuando llegó el otro aviso.
- El siguiente resultado sin conexión es uno nuevo, aunque diga lo mismo, y se muestra si no hay otro aviso sin conexión en pantalla.
- Los resultados de éxito y de atención se muestran igual junto a un banner, ubicados sin encimarse con él.

El texto del Offline notice y sus otros lugares se definen en [offline-notice.md](offline-notice.md).

## Dónde se ubica

Los botones protegidos son Publish, Publish catalog, Send me a test, Copy y Share.

- **Al aparecer**, se muestra enseguida en el mejor borde. Puede quedar un momento sobre un botón hasta que la página esté quieta. Aparecer no cuenta como moverse.
- **Al reemplazar a otro**, empieza en el borde donde estaba el anterior.
- **Quieta** quiere decir sin un dedo apoyado y con el scroll ya asentado. Antes de eso no se mueven ni el aviso ni la página.
- **Con la página quieta**, el aviso o la página pueden moverse para dejar libre un botón protegido.
- **Después**, la ubicación se vuelve a calcular cuando cambia el tamaño de la pantalla, de la página o del aviso, cuando termina un scroll y cuando aparece, cambia o se va otro aviso flotante. Un cambio ajeno en la página no la recalcula.
- **Calcular otra vez** después de aplicar una ubicación no mueve nada.
- **Lugar al final de la página**: si hace falta para liberar un botón, se agrega después del contenido. Queda hasta que se sale de la pantalla, y la página no vuelve atrás cuando el aviso se va.
- **Texto demasiado alto**: se desplaza dentro del aviso, y solo entonces el aviso recibe toques. En cualquier otro caso los toques lo atraviesan.

## Reglas para la pantalla que lo monte

El componente no las cumple por sí solo: las cumple y las prueba la parte que lo monta.

- La pantalla le da a cada resultado un `id` propio de cada toque: es lo único que distingue un resultado de otro.
- La pantalla pasa `screenOffline` mientras se ve su propio aviso de falla de red.
- Un éxito se va a los 3 segundos.
- Un resultado de atención, sin conexión o de nada para ofrecer queda hasta el próximo toque o hasta salir de la pantalla.
- Solo los resultados de un toque usan este aviso. Las líneas permanentes siguen en el flujo de la página.
- Los toasts que ya existen conservan sus propios tiempos.
- La pantalla se compara con su dibujo aprobado; para este aviso no se encontró ningún dibujo.

## Restricciones

- La página se mueve solo por el pedido de scroll que atiende `ScrollSync`. Nada de esta capacidad la desplaza directamente, tampoco con `scrollIntoView`.
- Los botones protegidos se encuentran solo por su atributo compartido, y la barra de abajo por su clase de siempre.
- Cuando no hay resultado, o al salir de la pantalla, nada queda observando la página.
- En el CSS, solo tokens.

## Fuera de alcance

- Botones protegidos en una fila fija o pegada a un borde: la ubicación supone que se desplazan con la página.
- Reintentar una acción, o prometer que se va a reintentar.

## Métricas

En la parte 5 de GH-2320 se juzgan en el componente (Vitest), con medidas simuladas y el scroll manejado a mano. La geometría real **no** está probada todavía: la prueba la parte que lo ponga en Products. La app no registra ningún uso del aviso.

1. **Se ve**: cada tipo aparece enseguida con su rol y su texto; sin resultado se dibujan 0 avisos. Nunca hay más de un Offline notice, y uno gastado reaparece 0 veces.
2. **Nada estorba**: mostrar o sacar un resultado empuja 0 elementos y, con la página quieta, quedan tapados 0 botones protegidos. El lugar agregado sigue cuando el aviso se va y desaparece al salir de la pantalla.
3. **Nada se mueve bajo la mano**: 0 movimientos del aviso o de la página con un dedo apoyado o sin asentarse el scroll, y exactamente una ubicación nueva después. Un banner que aparece o se va causa una; un cambio ajeno, ninguna.
4. **Nada queda colgado**: 0 observadores y listeners sin resultado a la vista o después de salir de la pantalla.
