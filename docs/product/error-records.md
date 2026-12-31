# Error records

Lo que lleva la marca **Planned in GH-1905 (not yet in the code)** todavía no existe. Cada parte de GH-1905 saca solo las marcas de lo que entrega.

## Jobs

- **Operator (principal):** Cuando un vendedor me dice que algo se rompió, o cuando reviso la instalación (después de una actualización, por ejemplo), quiero ver qué errores inesperados hubo, dónde, cuántas veces y desde cuándo, para poder hacerlos arreglar sin depender de que el vendedor se acuerde o los reproduzca.
- **Operator (release):** Cuando encuentro un error en los Error records, sobre todo después de actualizar la instalación, quiero saber qué versión de la API estaba corriendo cuando falló, para saber si una actualización ya lo arregló o si todavía tengo que hacerlo arreglar.
- **Operator (marca de primer uso):** Cuando reviso la instalación, después de una actualización o de que un vendedor me diga que algo se rompió, quiero que una falla al guardar la marca de primer uso del Onboarding aparezca junto con los demás errores inesperados, para poder hacer arreglar la causa sin que un vendedor tenga que notarla o reproducirla.
- **Operator (errores del front):** Cuando algo se rompe en el front mientras un vendedor con la sesión iniciada está trabajando, quiero que mi propia instalación guarde un Error record con qué tipo de error fue, en qué pantalla y en qué release, sin datos personales, para enterarme y hacerlo arreglar sin que el vendedor tenga que notarlo, recordarlo o describirlo.
- **Operator (fallas que el front atrapa):** Cuando la app recibe una respuesta que no sabe manejar, o choca con un bug mientras carga o guarda algo para un vendedor con la sesión iniciada, quiero que la instalación guarde un solo Error record de eso, sin datos personales, para encontrar dónde se rompió y hacerlo arreglar sin depender de que el vendedor lo note, lo recuerde o lo describa.
- **Operator (listas de Settings):** Cuando un vendedor choca con un bug mientras edita sus Customer types, Expense categories, Payment methods o Withdrawal reasons, quiero que mi instalación guarde un Error record de eso, sin datos personales, para encontrar dónde se rompió y hacerlo arreglar sin depender de que el vendedor lo note, lo recuerde o lo describa.
- **Operator (Products):** Cuando un vendedor choca con un bug mientras crea un Product, edita su nombre o su Unit, lo restaura, lo elimina o lo archiva, quiero que mi instalación guarde un Error record de eso, sin datos personales, para encontrar dónde se rompió y hacerlo arreglar sin depender de que el vendedor lo note, lo recuerde o lo describa.
- **Operator (Stock y Publish):** Cuando algo se rompe de forma inesperada mientras un User carga, guarda o borra una Stock entry o un Stock withdrawal, o publica el Catalog, quiero un Error record de eso, para encontrar el bug y hacerlo arreglar sin esperar a que el User lo note y me avise.
- **User:** Cuando la app falla mientras trabajo, quiero que me lo diga con claridad y tener una forma de seguir, para volver al trabajo sin preguntarme si la app está muerta.
- **User (cerrar sesión y Settings):** Cuando cierro sesión o cambio algo en Settings y falla, quiero que la app me diga que no pasó, para no dejar un dispositivo con mi Session todavía abierta ni creer que un cambio quedó guardado. El Operator también tiene que encontrar la falla en los Error records sin que yo se la describa. El protagonista es quien vende, en el teléfono, y cerrar sesión es el caso más importante.

## Qué es

**Planned in GH-1905 (not yet in the code)**, salvo el mensaje de una pantalla que se rompe al dibujarse, o de la app que no se puede dibujar entera, que ya existe ([Crash message](crash-message.md)):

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
- El release de un error del front es el commit del que se construyó el front, o `unknown`.

## Qué se registra

- Una falla de la API que la app no decidió, con o sin Session.
- Una falla del Upkeep por fuera de las causas que explica Out of date.
- Una falla de la base de datos al guardar la marca de primer uso del Onboarding, aunque el User reciba la respuesta de siempre. Cada pedido que falla deja un solo registro, con la plantilla de su ruta. Como una lectura posterior vuelve a intentar guardar la marca, el conteo dice cuántos pedidos fallaron, no cuántos Businesses o Users están afectados.
- Una Sale que muestra "Payment can't be shown". Cada respuesta que trae una o más Sales así deja un solo registro. Puede registrarse en cada lectura, así que su conteo dice cuántas veces se notó, no cuántas Sales están afectadas. El registro nunca identifica la Sale ni su Customer.
- Un error no capturado en el front, y una pantalla que se rompe al dibujarse, cuando hay una Session.
- Un error inesperado que atrapa una pantalla en una de estas acciones, cuando hay una Session. Registrarlo no cambia lo que muestra la pantalla:
  - de gastos: al guardar o borrar un gasto, o al crear una categoría;
  - de ventas: al guardar una Sale, deshacerla o anularla, o al leer las sugerencias de New sale;
  - del detalle de un Product: al guardar o borrar un precio, al guardar o apagar el Low-stock threshold, o al guardar los Catalog attributes;
  - de Customers: al registrar o borrar un Payment, o al guardar un Customer, nuevo o editado, también mientras se asigna uno a una Sale o desde New sale;
  - de Settings: al cerrar sesión, cambiar la contraseña, renombrar el Business o cambiar su idioma, guardar el Catalog header and footer, guardar la moneda y los decimales, usar Find my chat o Test it en Integrations, crear un link de Invitation para sumarse, o guardar los interruptores de Prices; también donde el Onboarding usa esos mismos formularios. Al cambiar la contraseña, el registro nunca lleva la contraseña actual, la nueva ni el email;
  - de las listas de Settings: al editar los Customer types, las Expense categories, los Payment methods (los archivados incluidos) o los Withdrawal reasons, en cualquier lugar donde se muestre esa lista o ese formulario. El registro nunca lleva el nombre tipeado de un tipo, una categoría, un medio o un motivo;
  - de Products: al crear un Product en New product, editar su nombre o su Unit, restaurarlo (desde Archived o desde su página), eliminarlo o archivarlo, también cuando el bug ocurre después de que el servidor aceptó el cambio. El registro nunca lleva el nombre del Product. Crear un Product durante el Onboarding no está incluido;
  - de stock: al guardar o borrar una Stock entry, en cualquier lugar donde se muestre su formulario (el paso de stock del Onboarding incluido), o al guardar o borrar un Stock withdrawal, incluida la relectura de los Products que hace su formulario. El registro nunca lleva el Product, la cantidad, el costo ni la nota;
  - de Publish: al publicar el Catalog desde su pantalla o desde Products, incluida la lectura previa que dice si se puede publicar, y también cuando la persona ya salió de Products;
  - de compartir: al compartir por la hoja de compartir del dispositivo. Cerrar la hoja sin compartir no registra nada.
- Una respuesta que el front no sabe manejar, cuando hay una Session: una ilegible, un error de servidor que no vino de la API, o un rechazo para el que el front no tiene palabras.
- Un error lanzado dentro de una consulta (query) o de un guardado (mutation) del front, cuando hay una Session.

Las dos últimas siguen la tabla de "Las fallas que el front atrapa".

## Las fallas que el front atrapa

Vale solo con una Session y dentro del límite de reportes. Un código "conocido" es uno para el que el front tiene palabras (`isRefusalCode` en `web/src/i18n/refusalTable.ts`). La "marca" es el encabezado con el que la API avisa que ya registró la falla (`marker` en `web/src/api/errorReports.json`).

| Situación | Registro que agrega el front |
|---|---|
| Respuesta aceptada cuyo cuerpo no se puede interpretar | Uno, `UnreadableAnswer` |
| 5xx sin la marca y con un código que no es conocido, o sin código | Uno, `ServerErrorNotFromApi` |
| 5xx con la marca, o con un código conocido | Ninguno |
| 4xx distinto de 401, sin código o con uno desconocido | Uno, `UnknownRefusal` |
| `RequestInvalid` en cualquier método salvo GET | Uno, `UnknownRefusal` |
| `RequestInvalid` en un GET | Ninguno |
| 401 con cualquier cuerpo, o cualquier otro rechazo conocido | Ninguno |
| Conexión perdida en cualquier momento, también a mitad de la respuesta, o una cancelación | Ninguno |
| Error lanzado dentro de una consulta o de un guardado | Uno, con el tipo de lo que se lanzó |
| Una misma falla que llega al cliente de la API y a la caché de consultas o de guardados | Uno en total |

- Un rechazo cuyo cuerpo no se puede interpretar se juzga por su estado, como una respuesta sin código. Nunca se registra como `SyntaxError` ni como `UnreadableAnswer`.
- Una repetición posterior es otra falla y puede dejar otro registro.
- Las fallas de funciones distintas de la API se distinguen por su lugar en el código, que es el de la función que hizo el pedido, siempre que el navegador conserve esa función en el stack. En un iPhone puede no conservarla (ver "Límites conocidos").
- Las respuestas las juzga el cliente de la API (`web/src/api/client.ts`, con `reportAnswer`); los errores lanzados dentro de una consulta o de un guardado los reportan las dos cachés (`web/src/queryClient.ts`, con `reportUnexpected`). Los dos usan el mismo camino de envío, en `web/src/errorReports/report.ts`.
- Quien vende no nota nada: cada pantalla muestra lo mismo que sin el reporte, también cuando reportar falla.

## Qué no se registra

- Los rechazos que la app explica, el Login brake incluido. La única excepción es un `RequestInvalid` en un método que no es GET: quiere decir que el front mandó algo mal formado.
- Una Session vencida.
- Una página que no existe.
- Un teléfono sin señal.
- Las causas de Telegram que ya explica Out of date: Telegram caído, el bot no puede enviar, mensaje eliminado, texto demasiado largo.

**Planned in GH-1905 (not yet in the code)**:

- Las fallas de los scripts propios del Operator, que las ve en la terminal.

## Reglas del registro

- **Una falla cuenta una sola vez.** Si la registró la API, el front no agrega otro registro. Si la misma falla llega a dos lugares del front, se reporta una sola vez.
- **Registrar nunca empeora las cosas.** En la API, si un registro no se puede escribir, la respuesta original no cambia y esa falla no genera otro registro (`record_failure` en `app/error_records/adapters/api_failures.py`). Una falla ya capturada en el Onboarding también conserva su respuesta cuando no se puede registrar (`get_first_run` en `app/onboarding/adapters/first_run_router.py`). Una respuesta con una Sale que muestra "Payment can't be shown" tampoco cambia, ni cambian sus líneas de log de ventas, cuando no se puede registrar (`UnreconciledReporter.report` en `app/sales/adapters/unreconciled.py`). En el front, si un registro no se puede mandar, la persona no ve nada de más y esa falla no genera más reportes.
- Los registros viven en la computadora de la instalación, sin ningún servicio externo, y sobreviven a un reinicio y a una actualización de la instalación. El porqué de guardarlos en archivos está en [su ADR](../adr/20261224-error-records-live-in-capped-files-on-the-installations-machine-never-in-a-table.md).
- El directorio sale de `APOSTROPHE_ERROR_RECORDS_DIR`; por defecto es `~/apostrophe-error-records`. Lo usa una sola app en marcha a la vez.
- Rotan y tienen un tope fijo de tamaño, de unos 10 MB en total; primero se descartan los más antiguos. La cifra la puede ajustar el Tech Lead, pero siempre hay un tope fijo.
- El endpoint que recibe los errores del front exige una Session y tiene un límite, así que no sirve para llenar el disco. Un pedido sin Session se rechaza y no registra nada. Sus reglas están en "El endpoint de los errores del front".

## El endpoint de los errores del front

`POST /error-reports` recibe un Front report y lo convierte en un solo Error record. El front lo llama, siempre con una Session, en estos casos:

- nadie atrapó un error;
- se rompe una pantalla al dibujarse;
- una pantalla atrapa un error inesperado en una de las acciones de gastos, de ventas, del detalle de un Product, de Customers, de Settings, de las listas de Settings, de Products, de stock, de Publish o de compartir que nombra "Qué se registra";
- llega una respuesta que el front no sabe manejar, o se lanza un error dentro de una consulta o de un guardado, según la tabla de "Las fallas que el front atrapa".

**Qué recibe**

- Un tipo de error, una ruta, un release y una lista de hasta 10 frames, que puede estar vacía. Los cuatro campos son obligatorios, igual que los tres de cada frame (`chunk`, `line`, `column`).
- Los tipos y las plantillas de ruta salen de listas cerradas. `NetworkError` y `AbortError` no son tipos aceptados.

**Qué responde**

| Situación | Respuesta | Registro |
|---|---|---|
| Reporte válido, dentro del límite | 204 sin cuerpo | Uno |
| Reporte válido, por encima del límite | 204 sin cuerpo | Ninguno: se descarta |
| Reporte válido que no se pudo guardar | 204 sin cuerpo | Ninguno, y la falla no genera otro registro ni una línea de log nueva |
| Ruta fuera de la lista, o release inválido | 204 sin cuerpo | Uno, con la ruta vacía o el release `unknown`; nunca el valor que llegó |
| Campos desconocidos | 204 sin cuerpo: se ignoran | Uno, sin ellos |
| Tipo fuera de la lista, demasiados frames, un campo que falta o de otro tipo, o JSON roto | El 422 de siempre | Ninguno |
| UTF-8 inválido | El 400 de siempre | Ninguno |
| Sin Session | 401 | Ninguno |

- Ningún cuerpo hace que responda 500, y ninguna respuesta de error repite una clave o un valor elegido por quien mandó el pedido.
- Una ruta o un release con un carácter que no se puede codificar nunca se guarda tal como llegó: queda vacía o `unknown`, o el reporte se rechaza con el 422 sin dejar registro.

**Qué guarda**

- El tipo, la plantilla de la ruta y el release del propio reporte, nunca el del servidor, y el lugar en el código (`FrontReports` en `app/error_records/application/front_reports.py`).
- El lugar es el archivo y la declaración del fuente, por ejemplo `src/api/stock.ts#getStock`, así que errores en lugares distintos forman grupos distintos. Sale de las tablas que escribe el build del front en `web/place-tables/` (`web/scripts/placeTables.ts`, `PlaceTableFiles` en `app/error_records/adapters/place_table_files.py`), que nunca se sirven.
- Se toma el primer frame que se resuelve, salteando `src/api/client.ts` cuando otro frame se resuelve (`chosen_place` en `app/error_records/domain/place_table.py`).
- El lugar queda `unmapped` cuando ningún frame se resuelve, y eso nunca cambia la respuesta ni deja una línea de log (`FrontReports`, `PlaceTable.place_at`). Pasa cuando:
  - no hay tabla para el chunk, o está dañada;
  - la posición es de código que no es del front;
  - la pestaña tiene un build más viejo que el checkout, o de más de los 30 días que se guardan las tablas (`prune` en `web/scripts/placeTables.ts`);
  - el nombre de la declaración no es ASCII.
- Un directorio de tablas roto o que falta no avisa nada: solo se nota porque los errores del front salen como `unmapped` en `scripts/list-errors.sh`.
- Los frames se controlan pero no se guardan. Ningún valor de un frame ni el Business llega a un registro o a una línea de log.

**El límite**

- Se aceptan hasta 60 reportes por Business en 10 minutos y hasta 300 por hora en toda la instalación. Lo que pasa cualquiera de los dos se descarta.
- Un Business que llega a su límite no gasta el de otro; el de la instalación lo comparten todos.
- Un reporte deja de contar cuando cumple exactamente 10 minutos para el límite del Business, o 1 hora para el de la instalación.
- Los descartados y los rechazados no cuentan. Uno aceptado cuenta aunque después no se pueda guardar.
- El Business sale de la Session y se usa solo para el límite.

## Qué ve el Operator

- Un comando lista los últimos errores, con una línea por grupo del mismo tipo y lugar, y primero el visto más recientemente.
- Cada línea muestra el tipo, el lugar, cuántas veces, la primera y la última vez que se vio, el release más reciente y la plantilla de la ruta. Si el grupo ocurrió en varias rutas, muestra la más reciente.
- Las horas van en hora de Argentina, para compararlas con lo que cuenta un vendedor.
- La salida dice hasta cuándo se remontan los registros, así la primera vez vista no se lee como la primera real después de un descarte.
- Sin registros, el comando lo dice con claridad.
- La salida está en inglés, como la de los demás scripts del Operator.

## Qué ve el User

La regla completa de una pantalla que se rompe al dibujarse vive en [Crash message](crash-message.md). Ya existen ese mensaje con **Reload** y **Go to Home**, el Offline notice y el mensaje "Something went wrong. Try again.". Lo que falta lleva su marca en la tabla.

| Situación | Qué pasa |
|---|---|
| Se rompe una pantalla | El mensaje ocupa el lugar de la pantalla: el Attention icon, "Something went wrong." y **Reload**, y debajo **Go to Home** |
| Se rompe Home | El mismo mensaje, solo con **Reload**: **Go to Home** llevaría a la misma falla |
| Se rompe una pantalla antes de iniciar sesión | Lo mismo, solo con **Reload** |
| Se rompe el marco de la app (`Shell`, `GatedLayout`, `Root`) | El mismo mensaje, sin la Navigation |
| La app falla por fuera de sus rutas y no se puede dibujar entera | El mismo mensaje, sin la Navigation |
| Algo que la persona acaba de hacer no terminó por un error inesperado | El mensaje de siempre: el propio de esa acción cuando lo tiene, como el de un Payment method que no se pudo mover en Settings, o "Something went wrong. Try again.". Cerrar sesión ya lo cumple (abajo). **Planned in GH-1905 (not yet in the code)** para el resto de la app: nunca falla en silencio |
| Un error sin efecto visible | No se muestra nada. Con una Session, se registra si nadie lo atrapó, si ocurrió dentro de una consulta o de un guardado, y también cuando es un error inesperado en una de las acciones de gastos, de ventas, del detalle de un Product, de Customers, de Settings, de las listas de Settings, de Products, de stock, de Publish o de compartir que nombra "Qué se registra", como la lectura de las sugerencias de New sale, o anular o deshacer una Sale desde su página cuando la persona ya salió de ella, o la lectura previa a publicar desde Products cuando la persona ya salió de ahí |
| Se cayó la red | El Offline notice, como siempre; no se registra nada |

- La Navigation se queda donde la pantalla rota la muestra normalmente, si todavía funciona. Un formulario o una Sheet no tiene barra en el teléfono, así que las salidas son las del mensaje: **Reload** y **Go to Home**.
- El mensaje no muestra códigos ni texto técnico y no tiene botón para reportar. Al User nunca se le pide que reporte nada.
- Nunca dice que algo se guardó o no se guardó. El trabajo sin guardar, como una Sale in progress, no se recupera.
- El comportamiento es el mismo en el teléfono y en la computadora, sin pulido dedicado para esta última.

### Cuando falla cerrar sesión

En Settings → Your account, un "Sign out" que falla nunca queda en silencio, salvo con un 401:

| Qué pasa | Qué ve quien vende | Reporte de la pantalla |
|---|---|---|
| Se cae la red | Solo el Offline notice | Ninguno |
| 401 | Nada: ni mensaje ni redirección. Sigue en Settings. El endpoint actual no lo responde nunca | Ninguno |
| Un rechazo o un error del servidor, o una respuesta que el cliente de la API no puede interpretar | "Something went wrong. Try again." (`common:genericError`) debajo de los botones | Ninguno: vale la tabla de "Las fallas que el front atrapa" |
| Cualquier otro error, inesperado | El mismo mensaje, en el mismo lugar | Uno |

- El mensaje es la caja de aviso ámbar con el Attention icon que la app ya usa para los errores del servidor (`ErrorGenerico`), debajo de "Sign out", en el mismo lugar que el Offline notice (decisión del dueño, Design 1 de GH-1998). Los botones no se mueven cuando aparece.
- "Sign out" se puede volver a tocar en todos los casos.
- El aviso se borra al volver a tocar "Sign out" y se descarta al salir de la pantalla. No tiene temporizador ni botón para cerrarlo.
- Se ve solo el aviso del último intento, nunca el Offline notice y el mensaje genérico juntos.
- Un cierre de sesión que sale bien funciona como siempre ([accounts.md](accounts.md)).

La pantalla sin ningún aviso:

![Your account en el teléfono](../assets/screens/ConfiguracionCuenta.webp)

## Límites conocidos

Que no haya registros no quiere decir que no haya habido errores:

- El release no dice si la computadora tenía cambios locales sin commitear.
- No está verificado si git puede responder en la instalación publicada (Render), así que ahí no se promete un commit; si no puede, valen las reglas de "El release".
- Los errores del front del mismo tipo que quedan `unmapped` (ver "El endpoint de los errores del front") comparten una sola línea en el comando del Operator, que muestra solo la ruta más reciente (`list_errors` en `app/error_records/application/list_errors.py`).
- Si el frame donde ocurrió el error no se resuelve y otro sí, el registro nombra ese otro, que puede ser el de quien lo llamó (`FrontReports` en `app/error_records/application/front_reports.py`).
- En un iPhone, el registro de una respuesta que el front no sabe manejar puede no decir qué función de la API hizo el pedido. Hasta donde se sabe (no está verificado en un dispositivo), el motor de su navegador saca del stack a una función que solo devuelve otra llamada, y así están escritas muchas de las funciones de la API. Esos registros pueden quedar con el lugar `src/api/client.ts#send`, y entonces los del mismo tipo comparten una sola línea en el comando del Operator, que muestra solo la ruta más reciente. La falla se registra igual, con su tipo, su ruta y su release. Un error lanzado dentro de una consulta o de un guardado conserva su propio stack, así que no lo alcanza de la misma manera.
- Un error del front antes de iniciar sesión muestra el mensaje pero no deja registro. Las pantallas de Sign in, de una Invitation y de un Reset link también reportan los errores inesperados que atrapan, pero un reporte sale solo con una Session y en el uso normal ahí no hay ninguna: abrir el link de una Invitation o un Reset link cierra la Session antes de leerlo. Así que esas fallas, en general, no dejan registro.
- Tampoco deja registro un error que ocurre antes de que la app sepa que hay una Session (la primera respuesta de `/auth/me`), ni uno que ocurre al cerrar sesión cuando el front ya la dio por terminada.
- Un guardado que no usa una mutation se registra igual cuando el front no sabe manejar su respuesta, porque la juzga el cliente de la API. Un bug lanzado en el código propio de ese guardado no deja registro si la pantalla lo atrapa, salvo en las acciones de gastos, de ventas, del detalle de un Product, de Customers, de Settings, de las listas de Settings, de Products, de stock, de Publish y de compartir que nombra "Qué se registra".
- Una fila ilegible en una lista que igual se muestra no deja registro.
- Un bug que una pantalla atrapa en su propio código, por fuera de las consultas y los guardados, no deja registro, salvo en las acciones de gastos, de ventas, del detalle de un Product, de Customers, de Settings, de las listas de Settings, de Products, de stock, de Publish y de compartir que nombra "Qué se registra". Crear un Product durante el Onboarding tampoco lo deja.
- Una falla al copiar el link de una Invitation no deja registro.
- Un `throw null` o un `throw undefined` que nadie atrapa no deja registro cuando llega como error no capturado. Dentro de una promesa llega como un rechazo sin atrapar, y ese sí se registra.
- Un error del front que no llega a la instalación se puede perder, y una falla del propio reporte es silenciosa.
- En una ráfaga, el límite puede descartar algunos errores del front, así que el conteo puede ser menor que el real.
- La rotación y el tope borran los registros viejos.

## Métricas

**Planned in GH-1905 (not yet in the code)**, salvo la 4, la 5, la 6, la 7, la 8 y la parte ya entregada de la 3:

1. **El Operator encuentra el error.** Después de un error inesperado de la API, o del front con un User con sesión iniciada, un solo comando lo muestra agrupado, también después de un reinicio o de una actualización, y alcanza para abrir una tarea sin preguntarle nada al vendedor.
2. **No se registra nada personal.** Ningún dato de muestra marcado aparece en un registro ni en la salida del comando; lo prueba un test.
3. **Nunca una pantalla en blanco.** Después de un error del front, la persona lee un mensaje claro y puede seguir, con la sesión iniciada o no. Ya se cumple cuando se rompe algo dentro de las rutas de la app y cuando falla algo que las envuelve, con las métricas y los límites de [Crash message](crash-message.md).
4. **El release sirve para comparar.** Con el arranque normal y git disponible, todo registro nuevo de la API lleva el commit completo que estaba corriendo, sin que el Operator configure nada; en cualquier otro caso lleva un commit válido puesto a mano o `unknown`, y la app arranca siempre. Lo prueban los tests.
5. **La falla de la marca de primer uso queda registrada sin que el User lo note.** Cada pedido en el que la base de datos no puede guardar la marca deja exactamente un registro, sin ningún dato de muestra marcado, y una lectura sana no deja ninguno. La respuesta es la misma aunque el registro no se pueda escribir. Lo prueban los tests.
6. **La instalación recibe un error del front sin riesgo.** Lo prueban los tests:
   - Un reporte válido con Session, dentro del límite y con el guardado funcionando, deja exactamente un registro con su tipo, su plantilla de ruta, su propio release y el lugar que dan las tablas del build, o `unmapped` si ningún frame se resuelve.
   - Ningún texto libre, dato de muestra marcado, valor de un frame ni id de Business llega a un registro o a una línea de log, y ninguna respuesta de error repite lo que eligió quien mandó el pedido.
   - Sin Session no se registra nada, y lo que pasa cualquiera de los dos límites se descarta.
   - Un reporte descartado o que no se pudo guardar responde 204 igual, ningún cuerpo produce un 500 y una falla al registrar no crea otro registro.
7. **Una falla que el front atrapa queda registrada una sola vez, sin que el User lo note.** Lo prueban los tests:
   - Con una Session, cada situación que se registra según la tabla de "Las fallas que el front atrapa" manda un solo reporte, y cada una marcada "Ninguno" no manda nada. Sin Session no se manda nada.
   - La misma falla que llega al cliente de la API y a una caché manda un solo reporte.
   - Las fallas de funciones distintas de la API llevan frames distintos cuando el navegador conserva en el stack la función que hizo el pedido; en un iPhone no se promete (ver "Límites conocidos").
   - Ningún reporte lleva texto del error, valores del pedido, ids reales, el Business ni el User.
   - Quien llama al cliente de la API recibe lo mismo aunque reportar falle, y un reporte que falla no causa otro.
   - En las listas de Settings, un error inesperado al mover un Payment method manda un solo reporte y la pantalla muestra lo mismo de siempre. El test de arquitectura (`web/src/architecture/catchReports.ts`) no tiene pendiente ni exento ningún archivo de esas listas.
   - En Products, un bug al crear, editar el nombre o la Unit, restaurar, y eliminar o archivar manda un solo reporte y la pantalla muestra el error genérico de siempre, también si ocurre después de que el servidor aceptó un Product nuevo. Una conexión perdida o el rechazo de eliminar un Product con Product history no manda nada. El test de arquitectura no tiene pendiente ni exento ningún archivo de esas acciones.
   - En stock y Publish, un error inesperado al borrar una Stock entry manda un solo reporte y la pantalla muestra lo mismo de siempre. El test de arquitectura no tiene pendiente ni exento `EntriesList`, `StockEntryForm`, `WithdrawalDetail`, `WithdrawalForm`, `usePublishCatalog` ni `usePublishFromProducts`, así que un catch nuevo en ellos que no reporte lo hace fallar.
   - En el detalle de un Product, un error inesperado al guardar o borrar un precio, al guardar o apagar el Low-stock threshold, o al guardar los Catalog attributes manda un solo reporte y la pantalla muestra lo mismo de siempre. Una conexión perdida al guardar un precio y un Low-stock threshold rechazado por sus decimales no mandan ninguno, y un bug en la relectura del stock que sigue a ese rechazo manda uno. El test de arquitectura no tiene pendiente ni exento ningún archivo de esas acciones.
8. **Cerrar sesión no falla en silencio y las fallas de Settings se registran.** Lo prueban los tests:
   - Un "Sign out" que falla por un error inesperado muestra el mensaje, manda exactamente un reporte y se puede volver a tocar. Uno que falla por un error que responde la API, distinto de 401, muestra el mensaje y la pantalla no manda ningún reporte propio.
   - Sin red se ve solo el Offline notice, y con un 401 no se ve nada; ninguno de los dos manda un reporte.
   - Volver a tocar "Sign out" borra el aviso anterior.
   - Un error inesperado en cada una de las demás acciones de Settings que nombra "Qué se registra" manda un solo reporte y no cambia lo que muestra la pantalla.
   - `AccountGroup`, `CambiarContrasena`, `BusinessGroup`, `CatalogMessageForm`, `CurrencyAndDecimals`, `IntegrationsGroup`, `InvitePartner` y `PricingGroup` no tienen ninguna entrada pendiente en el test de arquitectura de los catch (`web/src/architecture/catchReports.real.test.ts`), y el test pasa.

## Fuera de alcance

- Avisarle al dueño en su teléfono cuando aparece un tipo de error nuevo (más adelante).
- Una pantalla para ver los errores.
- Cualquier servicio externo de errores o monitoreo.
- Recuperar el trabajo sin guardar.
- Reintentar solo un cierre de sesión que falló.
- Comparar versiones o marcar errores como arreglados.
- Usar el valor de commit propio de Render.
