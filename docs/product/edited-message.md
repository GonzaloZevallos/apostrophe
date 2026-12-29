## Jobs

- **Cuando** estoy por mandar a mano el Catalog de hoy y este envío en particular necesita algo distinto (una línea agregada para ese cliente, algo que se saca), **quiero** retocar el mensaje ahí mismo donde lo estoy leyendo y copiar o compartir exactamente eso, **para que** salga bien a la primera, sin cambiar mis precios, mi Stock, mi header y mi footer ni el Pinned catalog que ven los demás clientes. (GH-2355. La parte 1 preparó las piezas y la parte 2 las montó en la pantalla del Catalog, con lo que el job queda completo. El teléfono es la situación principal; la computadora conserva la capacidad entera.)

# Mensaje editado del Catalog

## Qué es

La forma de retocar, para un solo envío a mano, el texto del **Catalog** (catalog.md) en el mismo lugar donde se lee, en la pantalla del Catalog (`/varieties/catalog`). La edición es de una sola vez: no se guarda, no se publica y no cambia ningún precio, Stock, Catalog attribute ni el Catalog header and footer. **Publish** sigue enviando el texto de la app (pinned-catalog.md).

Funciona en el teléfono y en la computadora, con el texto en cualquier idioma.

No es Settings → Catalog message, que edita el header y el footer guardados del Business.

Supuesto, no observado: sin esto, quien vende copia o comparte el mensaje, lo pega en un chat o en una nota y lo corrige ahí, de nuevo en cada envío.

![Pantalla del Catalog](../assets/screens/Catalogo.webp)

## Criterios de éxito

1. **Lo que se ve es lo que sale**: con una edición, Copy y Share envían exactamente el texto del campo, `**` incluidos, y la edición queda después de enviar.
2. **De una sola vez, y sin perderla por sorpresa**: la edición nunca se guarda ni se publica. Un toque vuelve al texto de la app. Salir por la app con una edición pregunta antes. Mientras hay una edición, la pantalla dice que Publish envía el texto de la app.
3. **Enviar sigue siendo rápido**: un mensaje sin tocar envía el mismo texto de siempre, sin ningún toque de más. Con el foco en el campo, un solo toque en Copy o en Share alcanza, con edición o sin ella.

## Qué cuenta como edición

- Hay una edición cuando el texto del campo es distinto del texto plano de la app, sin contar cómo se escriben los saltos de línea.
- Volver a tipear el texto original deja de ser una edición.
- Un mensaje en blanco (nada, o solo espacios y saltos de línea) es una edición: borrar todo no trae de vuelta el original.

## El mensaje

### Qué muestra

- **Vista previa**: sin edición y sin estar editando, muestra el mensaje con la negrita como se ve en Telegram. Es un botón de verdad, y los nombres de Products que aparecen en él no son links: un toque en cualquier parte abre el campo.
- **Campo de texto**: mientras se está editando o hay una edición, muestra en el mismo lugar un campo con la edición o, si no hay ninguna, con el texto plano, sin los marcadores de negrita emparejados.
- **Estado vacío** (catalog.md): solo cuando no hay ni texto ni edición.
- **Desactivado**: hasta que esta visita lee el Catalog con éxito, la vista previa no se abre y conserva sus colores normales.

### Abrir y salir

- Un toque en la vista previa abre el campo listo para tipear, con el cursor al principio, no en el punto tocado.
- Salir de un campo sin tocar vuelve a la vista previa. Salir de uno con una edición lo deja como campo, con la edición intacta.
- Salir del campo nunca mueve el foco ni lo devuelve a la vista previa.
- Volver a tipear el texto original no hace desaparecer el campo mientras tiene el foco.

### Nombres

- La vista previa y el campo llevan el nombre de la etiqueta de la pantalla, "How it looks in Telegram", y la vista previa se describe con el propio mensaje.
- No hay etiqueta "Edit", ayuda ni texto de ejemplo dentro del campo.

### Disposición

- La vista previa y el campo ocupan el mismo lugar, con el mismo texto de 16 px, y el alto es el del más alto de los dos.
- Abrir y cerrar un campo sin tocar no mueve Copy, y el campo no tiene scroll propio, tampoco después de un Enter al final ni en blanco. En blanco mide al menos 44 px de alto.
- El texto de 16 px es una diferencia declarada con los dibujos, que tienen 13 px.

## Copy y Share

- **Sin edición**: envían lo mismo que siempre (catalog.md). Están desactivados hasta que esta visita lee el Catalog con éxito y mientras hay una lectura en curso. Después de esa primera lectura, una pausada por falta de conexión no los desactiva.
- **Con una edición**: envían la edición exacta, `**` incluidos, aunque haya una lectura en curso. La edición queda en pantalla y se puede volver a enviar.
- **Con un mensaje en blanco**: están desactivados.
- **Si copiar o compartir falla**: se ve el mensaje de siempre (catalog.md) y la edición queda.

## Volver al original

- "Back to the original" (`products:catalogEdit.backToTheOriginal`) se muestra solo mientras hay una edición, a la derecha de la línea "How it looks in Telegram".
- Es un solo toque, sin confirmación: vuelve el texto de la app, se cierra el campo, la vista previa toma el foco sin mover la página y el Catalog se lee de nuevo. Es la única acción que le da el foco a la vista previa.
- Si ya no califica nada, lleva al estado vacío, donde no hay vista previa que tome el foco.
- Lo que se tipea durante esa lectura se conserva. Si la lectura falla, queda el último texto y no aparece ningún mensaje nuevo.
- La línea mide al menos 44 px de alto y reserva el ancho del botón en todos los estados, así que nada salta cuando aparece. Sin edición, ese lugar no tiene texto ni nombre accesible. En un ancho angosto, como 320 px, la etiqueta puede ocupar más de una línea; en uno todavía más angosto, el botón también. No hay scroll horizontal a 320 px ni a 246 px.

## Cuando el texto de la app cambia o no se puede leer

- **La primera lectura de la visita falla**: la pantalla muestra su error de siempre, aunque haya un texto anterior en la caché.
- **La primera lectura queda pausada por falta de conexión**: si hay un texto en la caché, se muestra, con el mensaje, Copy y Share desactivados. Sin nada en la caché, sigue el estado de carga hasta que vuelve la conexión.
- **Falla una lectura posterior a una exitosa**: queda el último texto en pantalla, o la edición si hay una.
- **Una lectura posterior trae otro texto**: no reemplaza la edición y no hay ningún aviso. "Back to the original" trae el texto actual.
- **Una lectura posterior trae el mismo texto que la edición**: deja de haber edición, y la vieja no vuelve con una lectura siguiente.
- **Ya no califica nada**: con una edición, el mensaje y los botones siguen ahí. Sin edición, se ve el estado vacío, un campo abierto se cierra y un texto posterior no aparece ya abierto.

## Salir con una edición

- Salir por la app, también con los links de la propia pantalla, pregunta "Discard the message?" (`products:catalogEdit.discardTheMessage`), con las palabras compartidas para lo que se pierde y para las dos respuestas. Pregunta también si la edición ya se envió, porque sigue en pantalla.
- "No, keep editing" se queda en la pantalla con la edición intacta; "Yes, discard it" sale y la edición se pierde.
- Recargar no pregunta, y la edición se pierde.
- Sin edición, salir nunca pregunta.

## La línea bajo Publish

- Dice "Publish sends the app's text, not your edit." (`products:publish.sendsTheAppsText`).
- Se ve solo mientras hay una edición, bajo el botón Publish de la pantalla del Catalog, nunca detrás de More info.
- Si Publish no está disponible, va después del motivo que ya se muestra. El resultado de un toque (una negativa, una falla o el Offline notice) queda debajo de ella.
- Publish no cambia: ni cuándo está disponible, ni qué envía.

## Restricciones

- El texto editado vive solo en el estado de la pantalla y sale solo por Copy o Share: nunca va a un pedido, la caché de consultas, el almacenamiento del navegador, el historial, un log ni la consola (ADR-0005).
- Si el mensaje está editado se decide una sola vez, en la pantalla del Catalog (`web/src/screens/Catalogo.tsx`), y las demás piezas leen ese valor.
- El componente `CatalogMessage` (`web/src/components/CatalogMessage.tsx`) no guarda ninguna copia del texto, no importa ningún módulo de textos y no conoce la consulta del Catalog.
- `copyText` y `shareText` se llaman antes de cualquier espera, para que alcance un solo toque.
- La pregunta al salir usa `useLeaveGuard`, el único módulo que llama a `useBlocker`.
- La vista previa y "Back to the original" llevan `touch-action: manipulation` y `user-select: none`; en el campo el texto se puede seleccionar.

## Fuera de alcance

- Guardar o publicar una edición, o conservarla después de salir o recargar.
- Cambiar desde acá precios, Stock, Catalog attributes o el header y el footer.
- Poner el cursor en el punto tocado.
- Avisar que el texto de la app cambió debajo de una edición.
- Registrar algún uso de la edición.

## Métricas

Se leen de los tests y del PR. La app no registra ningún uso de la edición.

- **Lo que se ve es lo que sale (criterio 1)**: en los tests, Copy y Share reciben exactamente el texto del campo, `**` incluidos, y la edición sigue en pantalla después de enviar. 100% de aprobación. Vale también para Copy por el http plano de la red de casa (`web/e2e/catalogInsecureOrigin.spec.ts`).
- **De una sola vez (criterio 2)**: editar hace 0 escrituras en el servidor y 0 en el almacenamiento del navegador. Un toque en "Back to the original" trae el texto de la app, las dos respuestas de la pregunta al salir hacen lo que dicen y la línea bajo Publish sigue a la edición.
- **Lecturas**: los tests cubren una primera lectura fallida y una pausada con datos en la caché, una pausada después de una exitosa, una posterior que falla con una edición en pantalla, una que falla al volver al original, lo tipeado durante esa lectura, una lectura igual a la edición seguida de una distinta, y nada para ofrecer con una edición y sin ella.
- **Rápido (criterio 3)**: a 390x844 y con el foco en el campo, un toque en Copy y uno en Share funcionan, sin edición y con ella, y uno en "Back to the original" con una edición. La posición de Copy es la misma antes de abrir, con el campo abierto y después de cerrarlo sin tocar, y el campo no tiene scroll propio (`web/e2e/catalog.spec.ts`).
- **En el teléfono**: el Mobile check recorre el mensaje editado y la pregunta al salir, sin ningún infractor nuevo.
- **Lo que el CI no prueba**: un teléfono de verdad con el teclado abierto. El primer toque en Copy, Share y "Back to the original", que el teclado no tape lo que se tipea y que la última línea no quede oculta se declaran en el PR como no comprobados.
