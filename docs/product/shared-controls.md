# Controles compartidos

## Jobs

- Cuando abro un formulario o un detalle en una Sheet, quiero encontrar "Close" siempre en el mismo lugar, para salir sin buscarlo.
- Cuando leo una Sheet o un formulario de Settings, quiero que el título y el contenido empiecen en la misma línea, para recorrerlo de un vistazo.
- Cuando registro algo que quizá no pasó hoy, como una Expense que pagué antes o Stock que entró hace unos días, quiero ver de un vistazo en qué día va a quedar, para guardarlo sin archivarlo en el día o el año equivocado.

## Encabezado de una Sheet

- "Close" está siempre en el extremo derecho, sea cual sea el largo del título: su borde derecho coincide con el borde derecho del contenido de abajo.
- El título empieza en la misma línea vertical que el contenido de abajo. Esto vale también para los formularios de Settings.
- Un título largo pasa a otra línea o se corta, según la pantalla, y nunca empuja "Close" fuera de la pantalla, ni siquiera a 320 px de ancho.
- "Close" conserva un área táctil de 44 px como mínimo y al menos 8 px entre lo que se ve de él y cualquier borde, divisor u otro control.
- Las reglas valen en el teléfono y en la computadora, donde el mismo formulario conserva su propio marco.
- Se cumplen en el encabezado compartido, nunca con un ajuste propio de una pantalla.
- Si un dibujo muestra otra cosa, gana este texto.

## Fechas

El campo de fecha compartido es `DateRow` (`web/src/components/DateRow.tsx`): una fila con la etiqueta y el día elegido. La fecha importa porque Profit y Cash cuentan cada registro en su propia fecha.

### Dónde se usa

- Lo usan el formulario de la Expense y el resumen de una Stock entry al editarla. Este último todavía no está montado en ninguna pantalla.
- Price y Record payment conservan su propio campo y comparten solo el texto de la fecha, con la misma regla del año. Ellos, Stock entry y Take from stock pasan al campo compartido en partes posteriores.
- Sales y New sale no lo usan.

### Qué se lee

- Hoy se lee "Today dd/mm"; otro día del año en curso, `dd/mm`; un día de otro año, `dd/mm/aaaa`.
- "Hoy" y "el año en curso" salen del día del Business que recibe el formulario, nunca del reloj del dispositivo.
- Sin valor se ve solo la etiqueta.
- El calendario del dispositivo se puede abrir, pero la fecha escrita por el navegador nunca se ve en el campo, sea cual sea el idioma del dispositivo. La regla no abarca el aviso de validación propio del navegador.
- El texto sale de una sola función de `format/dates`; ningún componente lo arma.

### Qué días acepta

- Cada formulario fija sus límites. La Expense y el resumen de la Stock entry aceptan hasta hoy, sin mínimo.
- Un día fuera de los límites, uno que no existe o un valor vacío donde no se permite nunca llega al formulario ni se manda. El texto visible es siempre el último día aceptado.
- **Expense**: un día posterior a hoy se ignora, sin ningún mensaje propio. Con ese día o con el campo vacío, Enter no manda nada; al salir del campo vuelve el último día aceptado, y un clic en Save manda ese día.
- **Resumen de la Stock entry**: un día posterior a hoy se rechaza con su motivo debajo de la fila. Mientras ese día sigue en el campo, ni un clic en Save ni Enter mandan nada. Si quien vende vacía el campo y sale, vuelve el último día aceptado y el motivo se va.

### Escribir la fecha en una computadora

- Un año a medio escribir no borra lo tipeado ni muestra un error antes de tiempo.
- Un rechazo se muestra mientras se escribe solo cuando el año ya es 1000 o mayor; con un año menor se decide al salir del campo. Esto demora el rechazo y no cambia qué días se aceptan.
- Donde no hay mínimo, un año a medio escribir anterior a hoy cuenta como un día aceptado hasta que se termina de escribir. La fila muestra ese año, así que se ve antes de guardar.
- Si el año terminado se rechaza, el último día aceptado puede quedar con ese año a medio escribir (por ejemplo `15/10/0202`), y en la Expense un clic en Save lo guarda. Es un riesgo aceptado, porque los días que acepta cada formulario no cambian.

### Cómo se ve

- La fila mide al menos 44 px de alto, el texto del campo es de 16 px y quedan al menos 8 px entre el texto y los bordes de la fila. La frase de error va 6 px debajo de la fila, la misma separación que en los demás campos.
- La fecha no se parte ni se achica; la etiqueta puede pasar a otro renglón.
- El foco se ve con un contorno que sigue el borde redondeado. El error se ve con un anillo y su frase con ícono debajo de la fila. Deshabilitado, el campo se ve apagado y no responde al toque.
- Para la tecnología de asistencia, el nombre del campo es su etiqueta ("Date"), y su descripción incluye el día visible y, cuando hay, el motivo del error.
- Un defecto del campo se corrige en el campo o en su estilo compartido, nunca con un ajuste propio de una pantalla.

### Métricas

1. En cada formulario que usa el campo, el día elegido se lee siempre en una de las tres formas, y el texto de fecha del navegador no aparece nunca, tampoco en un teléfono en en-US. En la Expense se controla en el navegador con el proyecto `dates-en-us`.
2. Ningún pedido lleva un día que el formulario no acepta, y los días aceptados de cada formulario son los mismos que antes de pasar al campo compartido.
3. Una fecha se puede terminar de escribir en una computadora sin que se borre lo tipeado ni aparezca un error a mitad de camino.

El resumen de la Stock entry se controla solo con pruebas de componente mientras no esté montado en una pantalla.
