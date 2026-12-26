# Copia diaria

La copia cifrada de la base de datos viva pensada para guardarse todos los días en un repositorio privado, fuera de la máquina que corre la app. Hoy se hace solo cuando el Operator corre el comando a mano (ver "Estado actual"). Le sirve al Operator; ningún User la ve y no aparece en ninguna pantalla. Cada copia que hace el comando es una Sealed copy ([sealed-copy.md](sealed-copy.md)), y que se pueda restaurar lo comprueba el Restore drill ([restore-drill.md](restore-drill.md)).

## Jobs

- Cuando la base de datos viva se pierde o se daña, yo, el Operator, quiero una copia cifrada reciente, guardada fuera de la máquina que corre la app, de la que pueda confiar que es de verdad la última, para poder restaurar todos los Businesses y perder como mucho cerca de un día de registros.
- Cuando quiero saber si la instalación está cubierta si su base de datos se perdiera ahora mismo, en una revisión de rutina o antes de algo riesgoso como un deploy, yo, el Operator, quiero un solo comando que me diga si la copia más nueva del repositorio privado es lo bastante reciente, para enterarme de que las copias se frenaron antes de necesitar una.
- Cuando la base de datos viva tiene registros que no existen en ningún otro lado (al final de un día de ventas, o antes de algo riesgoso como un deploy), yo, el Operator, quiero un solo comando que saque de esta máquina una copia cifrada y actual, para que, si pierdo la máquina o la base, pueda restaurar todos los Businesses y perder como mucho lo registrado desde esa corrida.

## Estado actual

- `python -m scripts.daily_copy`, sin argumentos, hace una Sealed copy de la base de datos viva y la sube al repositorio privado.
- Ninguna copia está programada: se hace una solo cuando el Operator corre el comando. Instalar la programación es un paso del dueño, y mientras no la instale, lo que se puede perder es todo lo registrado desde la última corrida.
- Para llegar al repositorio real hace falta la clave de deploy del dueño en la máquina.
- El comando todavía no borra las copias vencidas, así que se acumulan. Lo hace una parte posterior de GH-1914.
- El Operator puede revisar la copia más nueva con `python -m scripts.daily_copy --check`.
- De las operaciones sobre el repositorio de copias que se definen más abajo, se usan la de listar y la de subir. Nada llama todavía a la de borrar.
- El Restore drill y los comandos de `deploy/README.md` no usan todavía `--now` para elegir la copia más nueva. La protección contra copias con fecha futura rige para quien la pide y para `--check`, que la aplica siempre.

## Hacer y subir una copia

`python -m scripts.daily_copy` no recibe argumentos ni pregunta nada. Su resultado se lee en una línea y en el código de salida, así que también sirve para una corrida sin nadie delante.

### Pasos

1. **Encontrar la base.** Es la que indica la configuración de la app. Si la dirección no es de SQLite, si el archivo falta o no es una base de datos, o si la base no tiene tablas, falla en el momento, aunque el repositorio esté inalcanzable. Una base bloqueada no es una falla en este paso. Nunca se crea una base.
2. **Esperar al repositorio.** Se reintenta hasta que responda. Lo que ya tenga guardado no se juzga.
3. **Tomar la copia** en un directorio temporal privado, esperando mientras la base esté bloqueada. La hora de la copia se lee una sola vez, justo después de tomarla y al segundo. La copia tiene que pasar el chequeo de integridad.
4. **Contar las filas** de la copia, nunca las de la base viva.
5. **Sellarla**, con el nombre armado con esa hora y el número del proceso como `run_id`.
6. **Subirla.** Una subida sin confirmar se reintenta siempre con el mismo archivo sellado y el mismo nombre. Un archivo que supera el límite de tamaño termina la corrida en el momento, con su propia línea.
7. **Limpiar e informar.** Recién cuando se confirma que el directorio temporal ya no está, sale por stdout una línea con la ruta completa de la base y el nombre de la copia nueva.

### La espera

Los pasos que se reintentan comparten un solo plazo de diez minutos. Cada uno hace al menos un intento, y reintenta solo si la pausa entra antes del plazo. Cada intento de subida tiene como mínimo 30 segundos, así que una corrida puede terminar un poco después de los diez minutos. Cualquier otra falla termina la corrida en el momento.

### Cómo termina

Una corrida que no sale bien da una sola línea fija por stderr. Si se cumple más de una situación, gana la que está más arriba en esta tabla:

| Situación | Qué recibe el Operator | Código de salida |
|---|---|---|
| No se pudo confirmar que el directorio temporal se borró | Una línea que avisa que pueden quedar datos sin cifrar y que hay que borrarlos a mano; nombra el prefijo del directorio, no su ruta | 1, o 128 más el número de la señal si además hubo una |
| SIGINT, SIGTERM o SIGHUP | La línea de interrupción del paso en que ocurrió | 128 más el número de la señal |
| La copia se subió, pero no se pudo escribir la línea de éxito | Una línea que dice que la copia se subió | 1 |
| Falló un paso, también por un error inesperado | La línea de falla de ese paso | 1 |
| El repositorio confirmó la subida y el directorio temporal ya no está | Una línea en stdout con la ruta completa de la base y el nombre de la copia nueva | 0 |

- **Nunca un éxito falso.** El 0 y la línea de éxito aparecen solo en la última situación.
- **Nunca una pérdida falsa.** Una subida fallida dice que no se confirmó. Ni esa línea ni las de interrupción dicen que no se hizo ninguna copia, porque puede haber llegado.
- **Después de una señal no empieza ningún paso**, y el directorio temporal igual se borra.
- Si no se puede escribir en stderr, la línea se pierde y el código de salida no cambia.

### Límite conocido

Un final forzado, como un SIGKILL o un corte de luz, puede dejar el directorio temporal con datos sin cifrar y sin ninguna línea que lo avise.

## Nombre de una copia

- Cada copia es una rama propia del repositorio privado, con un solo archivo que se llama igual que la rama: `backup-<UTC %Y%m%dT%H%M%SZ>-<run_id>.db.age`.
- La hora es la del momento en que se tomó la copia, en UTC y al segundo. El `run_id` es numérico.
- El formato, la regla de la más nueva y la regla de los 30 días viven solo en `scripts/newest_backup.py`, que arma los nombres y también los lee.
- Un nombre armado siempre se vuelve a leer con la misma hora, al segundo, y el mismo `run_id`. Una hora sin zona o un `run_id` que no es numérico se rechaza: nunca se arma un nombre que después no se pueda leer.

## La copia más nueva

- Es la de hora más reciente en su nombre; en un empate, la de `run_id` mayor. Nunca se mira la hora del commit ni el orden del listado.
- `newest_backup.py` sin argumentos la elige entre todas las copias válidas e imprime `name:`, `run_id:` y `created_at:`.
- `newest_backup.py --now <YYYYmmddTHHMMSSZ>` imprime lo mismo, pero solo cuenta las copias con fecha de hasta 5 minutos después de `--now`. Justo 5 minutos cuenta; un segundo más, no.
- Cada copia que queda afuera por eso se nombra en stderr, una línea por copia y de la más vieja a la más nueva: `skipped, dated in the future: <name>`.
- Si todas están adelantadas, primero salen esas líneas, después el error de siempre por no haber una copia válida, y el comando termina con 1.
- Un `--now` mal escrito se rechaza con el mismo mensaje que en `expired --now` y termina con 2.

## Revisar si la copia más nueva es reciente

`python -m scripts.daily_copy --check` responde una sola pregunta: si la copia más nueva con fecha de hasta ahora tiene como mucho 26 horas. No hace, repara, borra ni programa copias, no escribe nada en el repositorio y no abre la base de datos, así que se puede correr en cualquier momento.

| Situación | Qué recibe el Operator | Código de salida |
|---|---|---|
| La copia más nueva tiene 26 horas o menos | Una línea en stdout con su nombre y cuándo se tomó, con la zona horaria | 0 |
| Tiene más de 26 horas | Una línea fija en stderr: es demasiado vieja | 1 |
| No hay ninguna copia con fecha de hasta ahora, o el repositorio está vacío | Una línea fija en stderr: no hay copia | 1 |
| El listado no se completó o está mal formado | Una línea fija en stderr: no se pudo llegar al repositorio | 1 |
| No se pudo escribir la línea del resultado | Una línea fija propia | 1 |
| SIGINT, SIGTERM o SIGHUP | Una línea fija que no da veredicto | 128 más el número de la señal |

- **Qué copia cuenta.** La que elige la regla de `scripts/newest_backup.py`, con su tolerancia de 5 minutos. Una copia adelantada más que eso no hace pasar ni fallar la revisión, y no se nombra.
- **La edad.** Justo 26 horas pasa; un segundo más, no. Se mide contra la hora leída después de que llega el listado, sin la fracción de segundo.
- **La espera.** Un listado que no se completa, por la razón que sea, se reintenta. Pasados diez minutos no empieza ningún intento nuevo, y el que ya estaba en curso termina dentro de sus propios tiempos máximos. Siempre se hace al menos un intento, y ninguna opción cambia el plazo. Un listado mal formado no se reintenta.
- **Lo que no dice.** Que la revisión pase no significa que la copia se pueda restaurar, y ningún texto lo sugiere: eso lo comprueba el Restore drill.
- **Sin respuesta.** Una corrida interrumpida o un resultado que no se pudo escribir nunca se confunden con una revisión que pasó ni con una de las tres fallas.
- Justo después de una corrida que hizo y subió una copia con éxito, la revisión pasa.

## Uso equivocado y ayuda

- Con argumentos incorrectos, el comando muestra el modo de uso y una línea fija, sin repetir lo tipeado, no hace nada y termina con 2.
- `--help` muestra la ayuda, no hace nada y termina con 0.
- Sin argumentos no es un uso equivocado: hace y sube una copia.

## Copias vencidas

- `newest_backup.py expired --now <YYYYmmddTHHMMSSZ>` lista las copias de más de 30 días, de la más vieja a la más nueva, y nunca la más nueva. Una de exactamente 30 días se conserva.
- Límite conocido: esta lista no deja afuera las copias con fecha futura. Mientras haya una, ella cuenta como la más nueva, y la última copia real pierde su protección: se listaría como vencida al pasar los 30 días. Hace falta una copia con fecha futura y más de 30 días sin una copia buena.

## Operaciones sobre el repositorio de copias

**Listar.** Devuelve las ramas tal como las lee `newest_backup.py`. Un repositorio vacío da un listado vacío, que es una respuesta válida.

**Subir una copia.**
- La rama tiene un solo commit, sin padre, con ese único archivo.
- Nunca se fuerza: una rama con el mismo nombre y otro contenido queda como estaba y la subida falla.
- Repetir la subida de la misma copia preparada manda el mismo commit y termina bien, aunque la primera vez ya hubiera llegado. Es la forma segura de resolver una duda.
- Un archivo de más de 94371840 bytes (90 MB) se rechaza antes de mandar nada; uno de exactamente ese tamaño se acepta.

**Borrar copias.** Borra exactamente los nombres que recibe, todos o ninguno; un conjunto vacío no ejecuta nada. No decide cuáles se pueden borrar: quien la llama le pasa solo nombres que salieron de `newest_backup.py`.

### Cómo puede fallar

| Resultado | Cuándo |
|---|---|
| Inalcanzable | Un listado que no se completa, por la razón que sea, incluido un timeout. Nunca se lee como un listado vacío. |
| Demasiado grande | Subir un archivo que supera el límite, antes de mandar nada. |
| Operación fallida | Una subida o un borrado que git no confirmó, por la razón que sea, incluida una falla local al preparar el commit. |

Una subida o un borrado nunca se da por bueno si git no lo confirmó.

## Seguridad

Las copias tienen nombres, teléfonos y saldos de los Customers de todos los Businesses.

- Ningún error muestra la salida de git, la dirección del repositorio, la ruta de la clave ni un secreto. Las líneas de `scripts.daily_copy`, con o sin `--check`, tampoco muestran el texto de una excepción, la dirección configurada de la base ni datos de un Business. La ruta de la base aparece solo en la línea de éxito de una copia hecha.
- La base viva se abre solo para lectura. Su contenido lo lee únicamente la API de backup de SQLite, y la única otra lectura comprueba si tiene tablas. Nunca se copia, mueve, escribe ni cambia de permisos de otra forma.
- Todo archivo sin cifrar se crea dentro de un directorio temporal propio con permisos 0700, que se borra antes de informar.
- El comando nunca lee, muestra ni comprueba la identidad de `age` ni `APOSTROPHE_SECRET_KEY`. Del `.env` conserva solo `APOSTROPHE_DATABASE_URL`.
- El `.env`, la base de una ruta relativa y el archivo del destinatario se buscan desde la ubicación del propio comando, nunca desde el directorio actual.
- Git recibe solo variables nombradas una por una, nunca una copia del entorno del proceso, y no usa configuración global ni del sistema.
- La conexión acepta solo el servidor cuya clave está en `deploy/github_known_hosts`.
- Toda llamada a git tiene un tiempo máximo, y su directorio temporal, con permisos 0700, siempre se borra.

## Métricas

No se registra ningún dato de uso. Se juzga con los tests:

- Copias subidas por el comando sobre las que el Restore drill no pasa: 0.
- Corridas que terminan con 0 sin una subida confirmada o sin confirmar que el directorio temporal se borró: 0.
- Cambios en la base viva después de una corrida: 0.
- Corridas, terminadas o interrumpidas por una señal que atienden, que dejan un archivo sin cifrar sin avisarlo cuando se puede escribir en stderr: 0.
- Copias del repositorio borradas o reemplazadas por una corrida: 0.
- Pasos que fallan o se interrumpen sin que la línea diga cuál fue, salvo que otra línea la reemplace: 0.
- Líneas de una subida sin confirmar o de una interrupción que dicen que no se hizo ninguna copia: 0.
- Copias existentes pisadas por una subida: 0.
- Fallas que se leen como éxito o como un listado vacío: 0.
- Borrados a medias: 0.
- Con `--now`, copias adelantadas más de 5 minutos elegidas como la más nueva: 0; y todas las que quedan afuera se nombran.
- Secretos, direcciones o salida de git en un mensaje de error: 0.
- Revisiones con `--check` que pasan con una copia de más de 26 horas, sin copia con fecha de hasta ahora o sin haber leído el repositorio: 0.
- Situaciones de falla, de interrupción o de resultado sin escribir de `--check` que comparten la misma línea: 0.
- Cambios en el repositorio de copias después de un `--check`: 0.
