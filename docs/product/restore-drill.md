# Restore drill

La prueba que el Operator ejecuta a mano para saber si una **Sealed copy** se puede recuperar. Recibe la copia cifrada y el archivo de identidad, la abre en un directorio temporal propio, comprueba que la base de datos está sana, que cada tabla tiene la cantidad de filas registrada en la copia y que ninguna **Product photo** está dañada, borra ese directorio y recién entonces imprime. Pasa o falla, y nunca toca la app en marcha. Ningún User la ve y no aparece en ninguna pantalla. Cuándo se hace una copia, dónde se guarda y cuál es la más nueva se define en `docs/product/daily-copy.md`.

El formato de la Sealed copy y las reglas para sellarla se definen en [sealed-copy.md](sealed-copy.md); esta página dice cómo `open_sealed` abre una y cómo la juzga el Restore drill.

## Jobs

- Cuando la base de datos viva se pierde o se daña, yo, el Operator, quiero un solo archivo cifrado que tenga la base de datos y la cantidad de filas de cada tabla, y que solo abra mi identidad, para poder comprobar que lo que recuperé es lo que se copió, de todos los Businesses, sin exponer los datos de nadie mientras tanto.
- Cuando necesito saber si una copia cifrada puede traer de vuelta los Businesses (en una prueba de rutina, antes de salir en vivo o después de perder datos), yo, el Operator, quiero darle la Sealed copy y mi identidad a un solo comando y que me diga si pasa o falla, para poder confiar en esa copia, buscar otra o arreglar mi máquina, sin descifrar a mano, sin juzgar conteos a ojo y sin dejar datos descifrados.
- Cuando un Restore drill que empecé se corta antes de terminar (Ctrl+C, una terminal cerrada, un `kill`) o no puede escribir su salida, yo, el Operator, quiero que borre lo que descifró y termine como una corrida que no pasó, para que los datos de ningún Business queden descifrados en mi computadora sin que yo lo sepa y para no tomar nunca una corrida sin terminar por una que pasó.
- Cuando compruebo si una Sealed copy puede traer de vuelta los Businesses, yo, el Operator, quiero que el Restore drill falle si le falta una Product photo o tiene una dañada, y quiero la prueba, antes de que alguien pueda agregar una foto, de que la copia sigue entrando con cada Business en su límite de fotos, para no confiar nunca en una copia que perdió las fotos de quien vende y para que las fotos nunca frenen las copias.

## Estado actual

- El Restore drill se corre desde la raíz del repositorio con `uv run --locked python -m scripts.drill <copy.age> --identity <file>`. Los pasos están en la sección 6 de `deploy/README.md`.
- `python -m scripts.daily_copy` hace una Sealed copy de la base viva y la sube al repositorio privado, pero ninguna copia está programada. Hasta que el Operator haga la primera, no hay una real sobre la que correr la prueba, y la corrida mensual y la de antes de salir en vivo no se pueden cumplir.
- Está probado sobre Sealed copies de prueba. Eso no demuestra que los datos reales se puedan recuperar.
- Las fotos ya se comprueban, aunque todavía nadie puede agregar una ([product-photo.md](product-photo.md)): hasta entonces la tabla `product_photo` está vacía y la copia pasa igual.
- `open_sealed` la llama el Restore drill, y `seal`, la función que escribe una Sealed copy, la llama `scripts.daily_copy`.
- Las copias que el repositorio privado tuviera de antes de ese comando tienen el formato anterior, sin conteos registrados. El Restore drill responde que no se pueden abrir, y eso no quiere decir que la clave esté mal ni que la copia esté perdida.

## Cómo corre

1. **Trabaja.** Crea un directorio `apostrophe-drill-*` con permisos 0700, en el directorio temporal del sistema o en el que diga `TMPDIR`. Abre ahí la Sealed copy, hace las tres lecturas del informe, compara los conteos con los registrados y comprueba las fotos.
2. **Borra.** Elimina ese directorio y comprueba que ya no esté. Solo cuenta como borrado cuando el sistema responde que no existe. También lo hace cuando la corrida se interrumpe.
3. **Imprime.** Muestra el informe, si lo hay, y al final la línea de falla, si corresponde.

El Operator da la ruta de la copia y la del archivo de identidad, que es obligatorio. La prueba escribe únicamente dentro de su directorio: no cambia ni borra la copia ni la identidad. Ya no acepta una base de datos descifrada, y nunca abre la base de datos viva ni compara con ella.

### Uso equivocado y ayuda

- Con argumentos equivocados muestra por stderr el uso y `error: wrong arguments; nothing was opened.`, y termina con 2. Vale también para la forma vieja de dos rutas, para la falta de `--identity` y para una abreviatura como `--ident`. No repite nada de lo tipeado, y no abre ni crea nada.
- `-h` o `--help` muestra la ayuda por stdout y termina con 0, sin abrir ni crear nada.

## El informe

Sale en inglés, por stdout:

```
integrity: ok
row counts:
  alembic_version: 1
  sale: 214
latest change: 2026-12-20 14:03:11+00:00
warning: the latest recorded change is more than 2 days old. This measures the last recorded change, not the age of the copy.
```

- **`integrity:`** dice `ok` o `not sound`, nunca el texto de SQLite.
- **`row counts:`** lista una tabla por línea, en orden alfabético. Un nombre que no es ASCII imprimible se muestra escapado, para que no pueda agregar ni falsificar una línea. La línea de `product_photo` dice cuántas fotos hay.
- **`latest change:`** es el cambio más nuevo entre `sale`, `payment`, `stock_entry` y `expense`, en UTC, con `+00:00` y al segundo. Una hora guardada sin zona se lee como UTC y una con zona se convierte a UTC.
- `none recorded` aparece solo cuando la copia se pudo leer y no tiene ningún registro en esas tablas.
- Una lectura que falló no muestra ni su etiqueta ni un valor. Nunca se muestra como 0 ni como `none recorded`.
- La comprobación de las fotos no agrega ninguna línea al informe, ni cuando sale bien ni cuando falla.

### Aviso de antigüedad

La línea `warning:` sale justo después de `latest change:` cuando ese cambio tiene más de 2 días; con 2 días justos no sale. Mide el último cambio registrado, no la antigüedad de la copia. Sin ningún registro no hay aviso. Nunca cambia el resultado: una copia vieja pero sana pasa.

## El veredicto

La copia pasa solo si se cumplen las cuatro cosas: la integridad es `ok`, ninguna lectura falló, cada tabla tiene exactamente la cantidad de filas registrada y cada Product photo coincide con su checksum. Una tabla que falta, que sobra o que tiene otra cantidad la hace fallar. Una base sin tablas tampoco pasa.

Si el comando termina con 0 y sin línea de falla, la copia pasó. Deciden la última línea y el número con que termina, no el informe que haya arriba. Una falla se dice en una sola línea fija, en inglés, por stderr y al final:

| Qué pasó | Qué se imprime | Línea de falla | Termina con | Qué hacer |
|---|---|---|---|---|
| La copia está sana, todos los conteos coinciden y ninguna foto está dañada | El informe, con el aviso si corresponde | Ninguna | 0 | Nada: la copia pasó |
| La base está dañada, no se puede leer, no coincide con sus conteos o tiene una foto dañada | Las lecturas que salieron bien, con el aviso si corresponde | `check failed: the copy is damaged, cannot be read or does not match its recorded counts.` | 1 | Buscar otra copia; si nombra `product_photo`, ver "Cuando falta una foto o está dañada" |
| La Sealed copy no se puede abrir | Ningún informe | `drill failed: the copy cannot be opened.` | 1 | Revisar las causas de abajo |
| Los conteos registrados faltan o son inválidos | Ningún informe | `drill failed: the row counts in the copy are absent or malformed.` | 1 | Buscar otra copia |
| Falta la biblioteca de cifrado | Ningún informe | `drill could not run: the encryption library is not installed.` | 1 | Correrla con `uv run --locked`, que la instala |
| La prueba no pudo correr, o no pudo escribir su informe entero | Ningún informe, salvo lo que ya hubiera salido si lo que falló fue la impresión | `drill could not run on this machine: this says nothing about the copy.` | 1 | Arreglar la máquina o la salida y correrla de nuevo |
| La corrida se interrumpió y el directorio temporal se borró | Ningún informe, salvo lo que ya hubiera salido | `drill interrupted: this run gives no verdict on the copy.` | 128 más el número de la señal | Correrla de nuevo |
| No se pudo confirmar que el directorio temporal se borró | El informe, si lo hay | `decrypted data may remain: the temporary directory could not be removed. Delete the apostrophe-drill-* directory by hand.` | 1, o 128 más el número de la señal si además se interrumpió | Borrar el directorio a mano y seguir los pasos de abajo |

Cuando se sabe qué tablas difieren, la línea `check failed` sigue, en el mismo renglón, con ` Tables that differ: <name>, <name>.` Los nombres se escapan igual que en el informe, y la línea nunca muestra cantidades. Cada tabla se nombra una sola vez, también `product_photo` cuando fallan a la vez su conteo y un checksum. Si los conteos no se pudieron leer, sale sin nombres.

### Las fotos

Por cada fila de `product_photo`, el Restore drill vuelve a calcular el checksum y lo compara con el guardado: el SHA-256, en hexadecimal y minúsculas, de los bytes de la miniatura seguidos de los de la foto.

- Un solo byte distinto en la foto, en la miniatura o en el checksum hace fallar la copia.
- Una foto, una miniatura o un checksum vacío o de un tipo que no corresponde cuenta como dañado: lo que no se puede comprobar nunca pasa.
- Una fila que falta la detecta el conteo de filas.
- Una copia hecha antes de que existiera la tabla, o con la tabla vacía, pasa si lo demás está bien.
- Se leen de a una, así que nunca están todas en memoria a la vez.
- La salida nombra solo la tabla: ni qué foto es, ni de qué Product o Business, ni cuántas están dañadas.

### Cuando falta una foto o está dañada

La línea `check failed` termina nombrando `product_photo`. Ese nombre puede querer decir dos cosas, que falta o sobra una fila, o que cambiaron los bytes de una foto, y la línea no las distingue. En los dos casos la copia no pasó y no es una copia buena. El Operator:

1. Prueba con una copia anterior.
2. Si esa pasa, la guarda, cifrada como está, fuera del repositorio antes de que venza. La copia diaria no comprueba las fotos: si el daño está en la base viva, todas las copias que siguen también van a fallar, y las buenas se borran al vencer ([daily-copy.md](daily-copy.md)).
3. Conserva mientras tanto la que falló, si la integridad es `ok`, el informe muestra `latest change:` y la única tabla nombrada es `product_photo`: el Restore drill no encontró diferencias en los conteos de las otras tablas.

No hay ninguna herramienta para reparar una foto ni para saber cuál está dañada. Una copia guardada fuera del repositorio no vence sola: qué implica para las fotos quitadas lo dice [daily-copy.md](daily-copy.md).

### Cuando no se puede escribir la salida

- Si el informe no se puede escribir entero (stdout cerrado, un disco lleno, un pipe que se cerró antes), la corrida nunca pasa: da la línea `drill could not run on this machine` y termina con 1. Una interrupción o un borrado fallido ganan sobre esa línea.
- Si no se puede escribir en stderr, la línea de falla se pierde y la única señal es el número con que termina, que no cambia.

### Cuando la corrida se interrumpe

Ctrl+C (SIGINT), una terminal cerrada (SIGHUP) y un `kill` común (SIGTERM) cortan la prueba, que igual borra su directorio. Al final sale `drill interrupted: this run gives no verdict on the copy.` y termina con 128 más el número de la señal: 130 con Ctrl+C, 129 con la terminal cerrada y 143 con `kill`. Vale también mientras comprueba las fotos.

- Esa corrida no da ningún veredicto, ni bueno ni malo, aunque arriba haya un informe. El Operator la corre de nuevo.
- La interrupción gana sobre la línea de que la prueba no pudo correr en esta máquina.
- Si además falla el borrado, sale solo la línea `decrypted data may remain`, porque los datos que quedan en disco importan más. El número sigue siendo 128 más el de la señal.
- Una señal que llega al final, cuando el informe ya salió entero y la prueba ya no las atiende, no convierte una corrida terminada en una interrumpida.

### Cuando la copia no se puede abrir

La línea `the copy cannot be opened` no distingue la causa, a propósito. El Operator revisa:

- que la identidad sea la de esa copia y sea una clave X25519 simple, sin contraseña;
- que las dos rutas estén bien escritas;
- que los dos archivos se puedan leer (permisos o un error de lectura);
- que el archivo cifrado no esté dañado ni cortado;
- que sea una Sealed copy: un archivo sin la base de datos adentro da esta línea, y también una copia del formato anterior, que no por eso está perdida.

### Cuando pueden quedar datos descifrados

La línea `decrypted data may remain` reemplaza a cualquiera de las otras. Una corrida que termina así no pasó y no da ningún veredicto sobre la copia, ni bueno ni malo, aunque arriba haya un informe. También puede salir sin informe, cuando falló el trabajo mismo o la corrida se interrumpió. El Operator:

1. Borra a mano el directorio `apostrophe-drill-*`. Va primero porque los datos descifrados son lo urgente.
2. Arregla lo que impidió borrarlo.
3. Corre la prueba de nuevo.

Un final forzado, como un SIGKILL, un corte de luz o `Ctrl+\`, también puede dejar ese directorio con datos descifrados, y sin ninguna línea que lo avise. Después de uno hay que buscar `apostrophe-drill-*` en el directorio temporal del sistema, o en el que diga `TMPDIR`, y borrarlo a mano.

### Copia dañada o problema de la máquina

- **Es daño:** una base cortada, un archivo que adentro no es una base de datos, un último cambio que no es una fecha, un texto que no es UTF-8, una foto que no coincide con su checksum y cualquier otro error de SQLite que no esté en el punto siguiente.
- **Es un problema de la máquina:** disco lleno, no poder escribir la base abierta, un directorio temporal que no se puede crear o es de solo lectura, un error de lectura o escritura del disco durante las lecturas o la comprobación de las fotos, quedarse sin memoria y cualquier otra falla inesperada.
- Si en la misma corrida hay daño y un problema de la máquina, gana el problema de la máquina: las lecturas ya hechas se descartan, porque no son de fiar.

### Límites conocidos

- Un error de lectura del disco que SQLite informa dentro del chequeo de integridad puede verse como `not sound`.
- Una copia o una identidad que la máquina no puede leer recibe la línea de que la copia no se puede abrir, no la de la máquina.
- Que pase habla solo de esa copia: está sana, coincide con los conteos registrados en ella y sus fotos coinciden con sus checksums. No dice si es reciente, no la compara con la base viva y no prueba quién la hizo.
- Los conteos comparan cantidades. Una fila editada, sin que cambie cuántas hay, no se nota. La única excepción es `product_photo`, donde se nota un cambio en la foto, en la miniatura o en el checksum, pero no en el resto de la fila. Una foto cambiada junto con su checksum tampoco se nota.
- No comprueba el límite de pérdida de menos de 1 minuto. Eso se comprueba aparte y a mano, con una restauración a un punto en el tiempo de Turso.
- Atiende solo SIGINT, SIGHUP y SIGTERM, y solo mientras trabaja. Una señal que llega antes de que empiece a atenderlas, cuando todavía no hay directorio, o después de que deja de hacerlo, cuando ya se borró o se avisó que no, corta el comando como a cualquier programa de Python, sin la línea `drill interrupted`.

## Sealed copy

Un solo archivo cifrado con `age` que tiene la base de datos de la instalación, con todos los Businesses, y la cantidad de filas de cada tabla.

- Se abre solo con la identidad del Operator.
- También se abre con el comando estándar `age -d`, sin el código de la app: adentro hay un tar con `apostrophe.db` y `counts.json`.
- Lleva los conteos registrados cuando se hizo. `open_sealed` los devuelve sin compararlos; la comparación la hace el Restore drill.
- `counts.json` tiene la forma `{"tables": {"<table>": <rows>}}`.

### Conteos válidos

La misma regla vale para escribir y para leer.

- `tables` es un objeto no vacío de nombres de tabla a números enteros de 0 o más. `true` no es un número.
- Una sola entrada inválida hace inválidos todos los conteos.
- Al leer, otra clave al lado de un `tables` válido se ignora. Al escribir, se guarda solo `tables`.

### Sellar

- El destinatario sale de `deploy/age-recipient.txt`, salvo que se indique otro archivo. Todo archivo de destinatario tiene exactamente uno, sin contar líneas en blanco ni comentarios con `#`: una línea de más no puede darle a otra persona los datos de todos los Businesses.
- Los conteos se reciben, no se calculan ni se comparan con la base. Si no son válidos, se rechazan antes de crear el archivo.
- Un archivo que ya existe en el destino no se toca, y una salida a medias se borra.
- Cualquier falla, incluida la falta de la biblioteca de cifrado, es el error de sellado.

### Abrir

- Devuelve la ruta de la base de datos, escrita en el directorio indicado, y los conteos.
- El archivo de identidad es el que escribe `age-keygen`, con una clave X25519 simple (`age-keygen -pq=false`). Puede tener varias claves y se prueban todas, así que quien cambia de clave puede conservar la anterior para abrir copias viejas. Una identidad protegida con contraseña no se admite.
- Los conteos se validan antes de escribir la base en disco.
- Cualquier otro archivo dentro del tar se ignora y nunca se escribe en disco.
- Un archivo que ya existe con el nombre de la base no se toca, y una salida a medias se borra.

| Qué pasó | Resultado |
|---|---|
| La copia o el archivo de identidad no se puede leer o interpretar, la identidad no corresponde, no es el archivo esperado, falta la base de datos o un archivo requerido no es un archivo común | No se puede abrir |
| Los conteos faltan o son inválidos | Error de conteos, sin dejar una base en disco |
| Falta la biblioteca de cifrado | `EncryptionLibraryMissing` |
| Cualquier otra falla, como no poder escribir la base o quedarse sin memoria | Pasa sin cambios: un problema de la máquina nunca se informa como una copia mala |

## Seguridad

La copia tiene nombres, teléfonos y saldos de los Customers de todos los Businesses, y las fotos de sus Products.

- El tar sin cifrar nunca se escribe en disco.
- La Sealed copy y la base de datos abierta por `open_sealed` se crean con permisos 0600.
- Ningún mensaje de error propio de la Sealed copy muestra el texto de la excepción de origen, datos de las filas ni un secreto.
- El Restore drill trabaja en un directorio propio con permisos 0700 y lo borra antes de imprimir, también cuando lo interrumpen con Ctrl+C, al cerrar la terminal o con un `kill` común. Si no puede confirmar que se borró, lo dice y nunca termina con 0.
- Nada de lo que imprime el Restore drill lleva el texto de una excepción, una ruta, una dirección configurada, datos de las filas (tampoco un id, un checksum ni bytes de una foto) ni un secreto. Los nombres de tabla sí se muestran, escapados si hace falta.
- El Restore drill no lee la configuración de la app, no abre la base de datos viva y no escribe en ella.

## Métricas

No se registra ningún dato de uso. Se juzga con los tests, salvo las dos últimas, que se comprueban a mano en la entrega:

- Sealed copies que al abrirse devuelven otros bytes u otros conteos que los sellados: 0.
- Copias dañadas, ilegibles, sin tablas o que no coinciden con sus conteos registrados y terminan con 0 en el Restore drill: 0.
- Copias a las que les falta una foto, o con un byte cambiado en una foto, en una miniatura o en un checksum, que terminan con 0: 0. El checksum se prueba también contra un valor fijo escrito a mano, para que la app y el Restore drill no puedan coincidir en el mismo error.
- Copias sanas, con fotos, con la tabla vacía o de antes de que existiera, que no pasan: 0.
- Casos de la tabla del veredicto que no dan exactamente su salida, su línea y su número: 0.
- Problemas de la máquina informados como una copia dañada, entre los que se pueden provocar: 0.
- Lecturas fallidas del Restore drill mostradas como 0 o como `none recorded`: 0.
- Corridas del Restore drill, terminadas o interrumpidas por una señal que atiende, que dejan su directorio temporal y terminan con 0, o que no lo avisan cuando se puede escribir en stderr: 0.
- Corridas con una interrupción registrada, o con un informe que no se pudo escribir entero, que terminan con 0: 0.
- Corridas interrumpidas que no terminan con 128 más el número de la señal: 0.
- Usos equivocados del Restore drill que abren o crean algo, o que repiten lo tipeado: 0.
- Salidas del Restore drill con el texto de una excepción, una ruta, una dirección configurada, datos de las filas o un secreto: 0.
- Tar sin cifrar escritos en disco, o archivos de la Sealed copy creados con permisos distintos de 0600: 0.
- La Sealed copy se abre con el comando estándar `age -d`: sí.
- El Restore drill pasa con una identidad escrita por el `age-keygen -pq=false` oficial: sí.
