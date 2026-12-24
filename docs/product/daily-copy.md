# Copia diaria

La copia cifrada de la base de datos viva pensada para guardarse todos los días en un repositorio privado, fuera de la máquina que corre la app; hoy no corre ninguna (ver "Estado actual"). Le sirve al Operator; ningún User la ve y no aparece en ninguna pantalla. Que una copia se pueda restaurar lo comprueba el Restore drill.

## Jobs

- Cuando la base de datos viva se pierde o se daña, yo, el Operator, quiero una copia cifrada reciente, guardada fuera de la máquina que corre la app, de la que pueda confiar que es de verdad la última, para poder restaurar todos los Businesses y perder como mucho cerca de un día de registros.

## Estado actual

- Hoy no corre ninguna copia diaria: nada hace, sube ni depura copias. En el repositorio privado queda solo lo que ya tuviera.
- Las operaciones sobre el repositorio de copias que se definen más abajo ya existen como módulo propio, pero nada las llama todavía: las usa una parte posterior de GH-1900.
- El Restore drill y los comandos de `deploy/README.md` no usan todavía `--now` para elegir la copia más nueva, así que la protección contra copias con fecha futura rige solo para quien la pide.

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

- Ningún error muestra la salida de git, la dirección del repositorio, la ruta de la clave ni un secreto.
- Git recibe solo variables nombradas una por una, nunca una copia del entorno del proceso, y no usa configuración global ni del sistema.
- La conexión acepta solo el servidor cuya clave está en `deploy/github_known_hosts`.
- Toda llamada a git tiene un tiempo máximo, y su directorio temporal, con permisos 0700, siempre se borra.

## Métricas

No se registra ningún dato de uso. Se juzga con los tests:

- Copias existentes pisadas por una subida: 0.
- Fallas que se leen como éxito o como un listado vacío: 0.
- Borrados a medias: 0.
- Con `--now`, copias adelantadas más de 5 minutos elegidas como la más nueva: 0; y todas las que quedan afuera se nombran.
- Secretos, direcciones o salida de git en un mensaje de error: 0.
