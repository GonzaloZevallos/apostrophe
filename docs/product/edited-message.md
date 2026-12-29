## Jobs

- **Cuando** estoy por mandar a mano el Catalog de hoy desde el teléfono y este envío en particular necesita algo distinto (una línea agregada para ese cliente, algo que se saca), **quiero** retocar el mensaje ahí mismo donde lo estoy leyendo y copiar o compartir exactamente eso, **para que** salga bien a la primera, sin cambiar mis precios, mi Stock, mi header y mi footer ni el Pinned catalog que ven los demás clientes. (GH-2355. La parte 1 solo prepara las dos piezas y no le da nada a quien vende; el job se completa cuando la parte 2 las monte en la pantalla del Catalog.)

# Mensaje editado del Catalog

## Qué es

La forma de retocar, para un solo envío a mano, el texto del **Catalog** (catalog.md) en el mismo lugar donde se lee. La edición es de una sola vez: no se guarda, no se publica y no cambia ningún precio, Stock, Catalog attribute ni el Catalog header and footer. **Publish** sigue enviando el texto de la app (pinned-catalog.md).

No es Settings → Catalog message, que edita el header y el footer guardados del Business.

Supuesto, no observado: hoy quien vende copia o comparte el mensaje, lo pega en un chat o en una nota y lo corrige ahí, de nuevo en cada envío.

## Estado

Existen dos piezas (parte 1 de GH-2355), y **todavía ninguna se puede alcanzar desde la app**:

- el componente del mensaje, `CatalogMessage` (`web/src/components/CatalogMessage.tsx`), que ninguna pantalla importa. `web/scripts/docs/front-exclude.json` lo registra como no montado, y la parte 2 saca esa entrada (D-62e6dc23);
- la línea bajo Publish, en `PinPublish`, apagada por defecto y que la pantalla del Catalog todavía no prende.

La pantalla del Catalog se ve y se comporta igual que antes, en el teléfono y en la computadora.

## El componente del mensaje

### Qué muestra

- **Vista previa**: sin edición y sin estar editando, muestra el mensaje con la negrita como se ve en Telegram. Es un botón de verdad.
- **Campo de texto**: mientras se está editando o hay una edición, muestra en el mismo lugar un campo con la edición o, si no hay ninguna, con el texto plano.
- **Una edición vacía sigue siendo una edición**: borrar todo el mensaje no trae de vuelta el original.
- **Sin mensaje y sin edición**: no inventa ningún texto. El estado vacío es de la pantalla (catalog.md).
- **Desactivado**: la vista previa no se abre y conserva sus colores normales.

### Abrir y salir

- Un toque en la vista previa abre el campo listo para tipear, con el teclado a la vista y el cursor al principio, no en el punto tocado.
- Salir de un campo sin tocar vuelve a la vista previa. Salir de uno con una edición lo deja como campo, con la edición intacta.
- Salir del campo nunca mueve el foco ni lo devuelve a la vista previa.
- Volver a tipear el texto original no hace desaparecer el campo mientras tiene el foco.

### Nombres

- La vista previa y el campo llevan el nombre de la etiqueta de la pantalla, y la vista previa se describe con el propio mensaje.
- No hay etiqueta "Edit", ayuda ni texto de ejemplo dentro del campo.

### Disposición

- La vista previa y el campo ocupan el mismo lugar, con el mismo texto de 16 px, y el alto es el del más alto de los dos, para que nada se mueva al abrir y el campo no tenga scroll propio.
- Eso **todavía no está probado**: los tests de la parte 1 no miden disposición. La parte 2 lo prueba en la pantalla real.

## La línea bajo Publish

- Dice "Publish sends the app's text, not your edit." (`products:publish.sendsTheAppsText`).
- Está apagada por defecto. Prendida, se ve siempre bajo el botón Publish de la pantalla del Catalog, nunca detrás de More info.
- Si Publish no está disponible, va después del motivo que ya se muestra. El resultado de un toque (una negativa, una falla o el Offline notice) queda debajo de ella.
- Publish no cambia: ni cuándo está disponible, ni qué envía.

## Restricciones

- El texto editado vive solo en el estado de la pantalla y sale solo por Copy o Share: nunca va a un pedido, la caché de consultas, el almacenamiento del navegador, el historial, un log ni la consola.
- `CatalogMessage` no guarda ninguna copia del texto, no importa ningún módulo de textos y no conoce la consulta del Catalog.
- Si el mensaje está editado se decide una sola vez, en la pantalla del Catalog, y las demás piezas leen ese valor.
- La vista previa lleva `touch-action: manipulation` y `user-select: none`; en el campo el texto se puede seleccionar.

## Fuera de alcance

- Guardar o publicar una edición.
- Cambiar desde acá precios, Stock, Catalog attributes o el header y el footer.
- Poner el cursor en el punto tocado.
- Queda para la parte 2 de GH-2355: montar las dos piezas, que Copy y Share envíen la edición, volver al original, preguntar al salir con una edición y quitar el estilo viejo de la vista previa.

## Métricas

Se leen de los tests y del PR. La app no registra ningún uso de la edición.

### Parte 1

- **M1. Nada cambia en pantalla**: 0 pantallas importan `CatalogMessage`, la pantalla del Catalog no prende la línea y sus tests pasan sin editarse.
- **M2. Lista para que lo que se ve sea lo que sale**: en los tests, entrar al campo o salir de él pierde una edición 0 veces, y salir devuelve el foco a la vista previa 0 veces. El componente guarda 0 copias del texto.
- **M3. Lista para que la edición sea de una sola vez**: la línea no está por defecto, aparece cuando se la pide y va después del motivo cuando Publish no está disponible. Los tests de Publish que ya existían siguen pasando.

### Con las piezas montadas (parte 2)

- Quien vende edita el mensaje y copia o comparte exactamente lo que ve.
- En la pantalla real, nada se mueve al abrir el campo y no hay scroll interno.
