# Error records

Lo que lleva la marca **Planned in GH-1905 (not yet in the code)** todavía no existe. Cada parte de GH-1905 saca solo las marcas de lo que entrega.

## Jobs

- **Operator (principal):** Cuando un vendedor me dice que algo se rompió, o cuando reviso la instalación (después de una actualización, por ejemplo), quiero ver qué errores inesperados hubo, dónde, cuántas veces y desde cuándo, para poder hacerlos arreglar sin depender de que el vendedor se acuerde o los reproduzca.
- **Operator (release):** Cuando encuentro un error en los Error records, sobre todo después de actualizar la instalación, quiero saber qué versión de la API estaba corriendo cuando falló, para saber si una actualización ya lo arregló o si todavía tengo que hacerlo arreglar.
- **Operator (marca de primer uso):** Cuando reviso la instalación, después de una actualización o de que un vendedor me diga que algo se rompió, quiero que una falla al guardar la marca de primer uso del Onboarding aparezca junto con los demás errores inesperados, para poder hacer arreglar la causa sin que un vendedor tenga que notarla o reproducirla.
- **User:** Cuando la app falla mientras trabajo, quiero que me lo diga con claridad y tener una forma de seguir, para volver al trabajo sin preguntarme si la app está muerta.

## Qué es

**Planned in GH-1905 (not yet in the code)**, salvo el mensaje de una pantalla que se rompe al dibujarse, que ya existe ([Crash message](crash-message.md)):

Un error inesperado de la app deja un **Error record** en la computadora que corre la instalación, sin datos personales. El Operator los lee con un solo comando. Ningún User los ve y ninguna pantalla los muestra. Cuando el error afecta a la persona, la app le muestra un mensaje legible y una forma de seguir, nunca una pantalla en blanco.

## Qué guarda un Error record

**Planned in GH-1905 (not yet in the code)**:

- Solo estos campos: cuándo, release, plantilla de la ruta, tipo de error y lugar en el código.
- Se arma a partir de esa lista de campos permitidos, nunca sacando valores conocidos de algo más grande. La lista alcanza también a los valores: lo que manda el front se controla contra la forma esperada, y un texto libre nunca se guarda tal como llegó.
- Nunca guarda nombres de Customers, Phone numbers, montos, cuerpos de pedidos, valores de la consulta, tokens ni contraseñas (`CODING_STANDARDS.md` sección 9, ADR-0005). Tampoco el texto del mensaje de error, el Business ni el User.
- La plantilla de la ruta nunca lleva los ids ni los valores reales de una dirección. El trabajo de fondo no tiene ruta, así que el campo queda vacío.

## El release

El release de un registro de la API es el commit de git que estaba corriendo. Es un commit en hexadecimal (de 7 a 40 caracteres, en minúscula) o `unknown`, nunca un valor adivinado o mal formado.

"Corriendo" quiere decir el commit en el que estaba el código cuando arrancó la app. Actualizar el código sin reiniciar no cambia lo que dicen los registros nuevos.

| Situación | Release del registro |
|---|---|
| Se arrancó con `scripts/serve.sh` y git puede responder | El commit completo que da git, aunque `.env` o el entorno tengan otro valor |
| Git no puede responder, o la app se arrancó de otra forma, y hay un `APOSTROPHE_RELEASE` válido | El valor puesto a mano |
| Git no puede responder, o la app se arrancó de otra forma, y no hay ningún valor | `unknown` |
| El valor que se usaría está vacío o mal formado | `unknown` |

- Con el arranque normal (`scripts/serve.sh`) el Operator no configura nada. `APOSTROPHE_RELEASE` se deja sin valor, porque uno puesto a mano queda viejo en la próxima actualización; mantenerlo al día es tarea de quien lo pone.
- Un release que falta o está mal formado, o un git que falta o falla, nunca frena el arranque ni muestra un aviso nuevo. Tampoco cuesta el registro: el error se guarda igual, con `unknown`.
- Los registros ya guardados con `unknown` quedan como están; nunca se completan después.
- La app no decide si un error está arreglado: da el commit, y la comparación la hace el Operator.
- **Planned in GH-1905 (not yet in the code)**: el release de un error del front.

## Qué se registra

- Una falla de la API que la app no decidió, con o sin Session.
- Una falla del Upkeep por fuera de las causas que explica Out of date.
- Una falla de la base de datos al guardar la marca de primer uso del Onboarding, aunque el User reciba la respuesta de siempre. Cada pedido que falla deja un solo registro, con la plantilla de su ruta. Como una lectura posterior vuelve a intentar guardar la marca, el conteo dice cuántos pedidos fallaron, no cuántos Businesses o Users están afectados.
- Una Sale que muestra "Payment can't be shown". Cada respuesta que trae una o más Sales así deja un solo registro. Puede registrarse en cada lectura, así que su conteo dice cuántas veces se notó, no cuántas Sales están afectadas. El registro nunca identifica la Sale ni su Customer.

**Planned in GH-1905 (not yet in the code)**:

- Un error no capturado en el front, y una pantalla que se rompe al dibujarse. Hoy el Crash message se muestra pero no deja ningún registro.
- Una respuesta que el front no sabe manejar: una ilegible, un error de servidor que no vino de la API, o un rechazo para el que el front no tiene palabras.

## Qué no se registra

- Los rechazos que la app explica, el Login brake incluido.
- Una Session vencida.
- Una página que no existe.
- Las causas de Telegram que ya explica Out of date: Telegram caído, el bot no puede enviar, mensaje eliminado, texto demasiado largo.

**Planned in GH-1905 (not yet in the code)**:

- Un teléfono sin señal.
- Las fallas de los scripts propios del Operator, que las ve en la terminal.

## Reglas del registro

- **Planned in GH-1905 (not yet in the code)**: **Una falla cuenta una sola vez.** Si la registró la API, el front no agrega otro registro.
- **Registrar nunca empeora las cosas.** En la API, si un registro no se puede escribir, la respuesta original no cambia y esa falla no genera otro registro (`record_failure` en `app/error_records/adapters/api_failures.py`). Una falla ya capturada en el Onboarding también conserva su respuesta cuando no se puede registrar (`get_first_run` en `app/onboarding/adapters/first_run_router.py`). Una respuesta con una Sale que muestra "Payment can't be shown" tampoco cambia, ni cambian sus líneas de log de ventas, cuando no se puede registrar (`UnreconciledReporter.report` en `app/sales/adapters/unreconciled.py`). **Planned in GH-1905 (not yet in the code)**: en el front, si un registro no se puede mandar, la persona no ve nada de más y esa falla no genera más reportes.
- Los registros viven en la computadora de la instalación, sin ningún servicio externo, y sobreviven a un reinicio y a una actualización de la instalación. El porqué de guardarlos en archivos está en [su ADR](../adr/20261224-error-records-live-in-capped-files-on-the-installations-machine-never-in-a-table.md).
- El directorio sale de `APOSTROPHE_ERROR_RECORDS_DIR`; por defecto es `~/apostrophe-error-records`. Lo usa una sola app en marcha a la vez.
- Rotan y tienen un tope fijo de tamaño, de unos 10 MB en total; primero se descartan los más antiguos. La cifra la puede ajustar el Tech Lead, pero siempre hay un tope fijo.
- **Planned in GH-1905 (not yet in the code)**: El endpoint que recibe los errores del front exige una Session y tiene un límite, así que no sirve para llenar el disco. Un pedido sin Session se rechaza y no registra nada.

## Qué ve el Operator

- Un comando lista los últimos errores, con una línea por grupo del mismo tipo y lugar, y primero el visto más recientemente.
- Cada línea muestra el tipo, el lugar, cuántas veces, la primera y la última vez que se vio, el release más reciente y la plantilla de la ruta. Si el grupo ocurrió en varias rutas, muestra la más reciente.
- Las horas van en hora de Argentina, para compararlas con lo que cuenta un vendedor.
- La salida dice hasta cuándo se remontan los registros, así la primera vez vista no se lee como la primera real después de un descarte.
- Sin registros, el comando lo dice con claridad.
- La salida está en inglés, como la de los demás scripts del Operator.

## Qué ve el User

La regla completa de una pantalla que se rompe al dibujarse vive en [Crash message](crash-message.md). Ya existen ese mensaje con **Reload**, el Offline notice y el mensaje "Something went wrong. Try again.". Lo que falta lleva su marca en la tabla.

| Situación | Qué pasa |
|---|---|
| Se rompe una pantalla | El mensaje ocupa el lugar de la pantalla: el Attention icon, "Something went wrong." y **Reload**. **Planned in GH-1905 (not yet in the code)**: también **Go to Home** |
| Se rompe Home | El mismo mensaje, solo con **Reload**: **Go to Home** llevaría a la misma falla |
| Se rompe una pantalla antes de iniciar sesión | Lo mismo, solo con **Reload** |
| Se rompe el marco de la app (`Shell`, `GatedLayout`, `Root`) | El mismo mensaje, sin la Navigation |
| La app falla por fuera de sus rutas y no se puede dibujar entera | **Planned in GH-1905 (not yet in the code)**: el mismo mensaje, sin la Navigation |
| Algo que la persona acaba de hacer no terminó por un error inesperado | El mensaje de siempre, "Something went wrong. Try again.". **Planned in GH-1905 (not yet in the code)**: nunca falla en silencio |
| Un error sin efecto visible | No se muestra nada. **Planned in GH-1905 (not yet in the code)**: se registra |
| Se cayó la red | El Offline notice, como siempre; no se registra nada |

- La Navigation se queda donde la pantalla rota la muestra normalmente, si todavía funciona. Un formulario o una Sheet no tiene barra en el teléfono, así que la salida es la acción del mensaje: hoy, **Reload**.
- El mensaje no muestra códigos ni texto técnico y no tiene botón para reportar. Al User nunca se le pide que reporte nada.
- Nunca dice que algo se guardó o no se guardó. El trabajo sin guardar, como una Sale in progress, no se recupera.
- El comportamiento es el mismo en el teléfono y en la computadora, sin pulido dedicado para esta última.

## Límites conocidos

- El release no dice si la computadora tenía cambios locales sin commitear.
- No está verificado si git puede responder en la instalación publicada (Render), así que ahí no se promete un commit; si no puede, valen las reglas de "El release".
- **Planned in GH-1905 (not yet in the code)**: Un error del front antes de iniciar sesión muestra el mensaje pero no deja registro.
- **Planned in GH-1905 (not yet in the code)**: Un error del front que no llega a la instalación se puede perder.
- **Planned in GH-1905 (not yet in the code)**: En una ráfaga, el límite puede descartar algunos errores del front, así que el conteo puede ser menor que el real.
- La rotación y el tope borran los registros viejos.

## Métricas

**Planned in GH-1905 (not yet in the code)**, salvo la 4, la 5 y la parte ya entregada de la 3:

1. **El Operator encuentra el error.** Después de un error inesperado de la API, o del front con un User con sesión iniciada, un solo comando lo muestra agrupado, también después de un reinicio o de una actualización, y alcanza para abrir una tarea sin preguntarle nada al vendedor.
2. **No se registra nada personal.** Ningún dato de muestra marcado aparece en un registro ni en la salida del comando; lo prueba un test.
3. **Nunca una pantalla en blanco.** Después de un error del front, la persona lee un mensaje claro y puede seguir, con la sesión iniciada o no. Ya se cumple cuando se rompe algo dentro de las rutas de la app, con las métricas de [Crash message](crash-message.md); falta lo que falla por fuera de ellas.
4. **El release sirve para comparar.** Con el arranque normal y git disponible, todo registro nuevo de la API lleva el commit completo que estaba corriendo, sin que el Operator configure nada; en cualquier otro caso lleva un commit válido puesto a mano o `unknown`, y la app arranca siempre. Lo prueban los tests.
5. **La falla de la marca de primer uso queda registrada sin que el User lo note.** Cada pedido en el que la base de datos no puede guardar la marca deja exactamente un registro, sin ningún dato de muestra marcado, y una lectura sana no deja ninguno. La respuesta es la misma aunque el registro no se pueda escribir. Lo prueban los tests.

## Fuera de alcance

- Avisarle al dueño en su teléfono cuando aparece un tipo de error nuevo (más adelante).
- Una pantalla para ver los errores.
- Cualquier servicio externo de errores o monitoreo.
- Recuperar el trabajo sin guardar.
- Comparar versiones o marcar errores como arreglados.
- Usar el valor de commit propio de Render.
