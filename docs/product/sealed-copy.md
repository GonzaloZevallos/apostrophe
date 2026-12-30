# Sealed copy

## Jobs

- Cuando guardo los datos de la instalación en algún lugar fuera de la app en marcha, quiero la base de datos de todos los Businesses sellada en un solo archivo que solo yo pueda abrir, con la cantidad de filas de cada tabla registrada al sellarla, para poder guardarla sin exponer los datos de ningún Customer y después comprobar lo que abro contra lo que había.
- Cuando compruebo si una Sealed copy puede traer de vuelta los Businesses, quiero que el Restore drill falle si le falta una Product photo o tiene una dañada, y quiero la prueba, antes de que alguien pueda agregar una foto, de que la copia sigue entrando con cada Business en su límite de fotos, para no confiar nunca en una copia que perdió las fotos de quien vende y para que las fotos nunca frenen las copias.

La persona es el Operator, nunca un User. Nada de esto se ve en la app.

## Estado actual

`seal` la escribe y `open_sealed` la abre, las dos en [scripts/backup_copy.py](../../scripts/backup_copy.py). El Restore drill llama a `open_sealed`, compara los conteos, comprueba las fotos y pasa o falla ([restore-drill.md](restore-drill.md)). A `seal` la llama `python -m scripts.daily_copy`, que hace una Sealed copy de la base viva y la sube al repositorio privado ([daily-copy.md](daily-copy.md)). Ninguna copia está programada: el riesgo de perder datos baja solo cuando el Operator corre ese comando.

Una Sealed copy es el formato del archivo; cuándo se hace, cómo se llama y dónde se guarda se define en [daily-copy.md](daily-copy.md). No es un Business export, que tiene los datos de un solo Business. Las copias que el repositorio privado tuviera de antes de ese comando tampoco son Sealed copies: tienen el formato anterior, sin conteos registrados.

## Qué tiene el archivo

Es un solo archivo cifrado con `age`. Adentro hay un tar con dos miembros:

- `apostrophe.db`: la base de datos de la instalación, con todos los Businesses. Las **Product photo**s van adentro, cada una con su miniatura y su checksum; no son archivos aparte.
- `counts.json`: la cantidad de filas de cada tabla cuando se hizo la copia, con la forma `{"tables": {"<table>": <rows>}}`.

Quien la lee ignora los miembros y las claves que no conoce. El porqué del formato está en [su ADR](../adr/20261224-a-sealed-copy-is-one-age-file-holding-a-tar-of-the-database-and-its-row-counts.md).

## Cómo se comprueba

Con el Restore drill, que la abre en un directorio propio, compara cada tabla con su conteo registrado, comprueba las fotos y borra lo que descifró. El comando, los resultados y las líneas de falla están en [restore-drill.md](restore-drill.md).

**Las fotos.** De cada una se vuelve a calcular el checksum, a partir de la miniatura y la foto guardadas, y se compara con el que está en la copia. Una foto que falta la detecta el conteo de filas.

- Una foto que falta o está dañada hace que la copia no pase, y la línea de falla nombra solo la tabla `product_photo`.
- No impide sellar ni abrir la copia: ni `seal` ni `open_sealed` miran las fotos.
- Una copia hecha antes de que existiera esa tabla pasa si lo demás está bien.

## Cómo se abre

Con la identidad del Operator y el comando estándar, sin el código de la app:

```
umask 077; d="$(mktemp -d)" &&
age -d -i <archivo-de-identidad> -o "$d/copia.tar" <sealed-copy> &&
tar -xf "$d/copia.tar" -C "$d" apostrophe.db counts.json
```

Si falla cualquiera de los comandos, no se usa nada de lo que hay en `$d` y se lo borra. Si la corrida se interrumpe, `$d` queda con datos sin cifrar y hay que borrarlo a mano. Cuando el Operator terminó, o si algo falló:

```
rm -rf "$d"
```

Que una copia abra, o que sus conteos coincidan, no prueba quién la hizo.

Abrirla así no compara los conteos ni comprueba las fotos: eso lo hace el Restore drill. Lo que queda abierto ya no está cifrado y tiene los datos de los Customers de todos los Businesses.

## Reglas para sellar

Son las reglas que sigue `seal`:

- Se sella para un solo destinatario, con su clave pública. Para abrir se pueden ofrecer varias identidades, y alcanza con que una corresponda.
- Lleva los conteos que `seal` recibe, sin compararlos con la base: que estén los de todas las tablas, y que sean los de la base que se sella, es obligación de quien lo llama. `scripts.daily_copy` los cuenta sobre la copia ya terminada, nunca sobre la base viva.
- El tar sin cifrar nunca se escribe en el disco.
- El archivo se crea con permisos solo para su dueño (0600) desde el primer momento.
- Nunca pisa un archivo que ya existe. Si falla, borra solo el que creó ese intento.
- Sus errores nunca muestran datos, claves, paths, nombres de tablas ni conteos.

## Cómo se juzga

Así se juzga una Sealed copy real. Los tests lo comprueban con copias de prueba; sobre los datos reales lo demuestra recién el Restore drill que el Operator corre con su identidad:

1. Con la identidad del Operator, el `age -d` oficial la abre sin el código de la app y da un tar con `apostrophe.db` y `counts.json`.
2. Sin esa identidad no se puede leer nada del contenido: ni datos, ni nombres de tablas, ni conteos. Sí se ve que el archivo existe, cuánto pesa y que es de `age`.
3. El archivo abierto tiene el conteo de cada tabla tal como se registró al sellar, y el Restore drill pasa sobre ella, salvo que la base ya tuviera una foto dañada cuando se copió.

## Métricas

No se registra ningún dato de uso. Las métricas de sellar, abrir y comprobar una Sealed copy, fotos incluidas, están en [restore-drill.md](restore-drill.md), y las de hacerla, subirla y que entre en el límite de tamaño, en [daily-copy.md](daily-copy.md).
