# Restore drill

La prueba que el Operator ejecuta a mano para saber si una copia de la base de datos se puede restaurar, siempre en un destino de prueba y nunca en la app en marcha. Informa el chequeo de integridad, los conteos de filas y la hora del último cambio de la copia restaurada. Ningún User la ve y no aparece en ninguna pantalla. Cuándo se hace una copia, dónde se guarda y cuál es la más nueva se define en `docs/product/daily-copy.md`.

El formato de la **Sealed copy**, la copia que lleva sus propios conteos, y las reglas para sellarla se definen en [sealed-copy.md](sealed-copy.md); esta página dice cómo `open_sealed` abre una.

## Jobs

- Cuando la base de datos viva se pierde o se daña, yo, el Operator, quiero un solo archivo cifrado que tenga la base de datos y la cantidad de filas de cada tabla, y que solo abra mi identidad, para poder comprobar que lo que recuperé es lo que se copió, de todos los Businesses, sin exponer los datos de nadie mientras tanto.
- Cuando tengo una copia restaurada de la base de datos de la instalación, sea en una prueba de rutina, antes de publicar la app o después de perder datos, yo, el Operator, quiero un veredicto claro sobre si se puede recuperar, para saber si confiar en ella, buscar otra copia o arreglar mi máquina y correr la prueba de nuevo.

## Estado actual

- El Restore drill se corre con `python scripts/drill.py <restored-copy.db> <scratch-path.db>`, sobre una copia ya descifrada. Los pasos están en la sección 6 de `deploy/README.md`.
- La Sealed copy existe solo como formato, con una función que la escribe (`seal`) y otra que la abre (`open_sealed`), las dos en `scripts/backup_copy.py`.
- Nada las llama todavía: ningún comando, script ni paso de `deploy/README.md`.
- Hoy no corre ninguna copia diaria. Las copias que pueda haber en el repositorio privado no son Sealed copies y no llevan conteos propios.
- El Restore drill informa los conteos de la copia restaurada, pero todavía no los compara con los de una Sealed copy.

## El informe

El comando copia la base restaurada al destino de prueba, hace tres lecturas y recién después imprime. El informe sale en inglés, por stdout:

```
integrity: ok
row counts:
  alembic_version: 1
  sale: 214
latest change: 2026-12-20 14:03:11+00:00
warning: the latest recorded change is more than 2 days old. This measures the last recorded change, not the age of the copy.
```

- **`integrity:`** dice `ok` o `not sound`, nunca el texto de SQLite.
- **`row counts:`** lista una tabla por línea, en orden alfabético. Un nombre que no es ASCII imprimible se muestra escapado, para que no pueda agregar ni falsificar una línea.
- **`latest change:`** es el cambio más nuevo entre `sale`, `payment`, `stock_entry` y `expense`, en UTC, con `+00:00` y al segundo. Una hora guardada sin zona se lee como UTC y una con zona se convierte a UTC.
- `none recorded` aparece solo cuando la copia se pudo leer y no tiene ningún registro en esas tablas.
- Una lectura que falló no muestra ni su etiqueta ni un valor. Nunca se muestra como 0 ni como `none recorded`.

### Aviso de antigüedad

La línea `warning:` sale justo después de `latest change:` cuando ese cambio tiene más de 2 días; con 2 días justos no sale. Mide el último cambio registrado, no la antigüedad de la copia. Sin ningún registro no hay aviso. Nunca cambia el resultado: una copia vieja pero sana pasa.

## El veredicto

Si el comando termina con 0 y sin línea de falla, la copia pasó. Una falla se dice en una sola línea fija, en inglés, por stderr y al final:

| Qué pasó | Qué se imprime | Línea de falla | Termina con | Qué hacer |
|---|---|---|---|---|
| La copia está sana | El informe, con el aviso si corresponde | Ninguna | 0 | Comparar los conteos con los esperados |
| La copia está dañada o no se puede leer | Las lecturas que salieron bien, con el aviso si corresponde | `check failed: the copy is damaged or cannot be read.` | 1 | Buscar otra copia |
| La prueba no pudo correr | Ningún informe, salvo lo que ya hubiera salido si lo que falló fue la impresión | `drill could not run on this machine: this says nothing about the copy.` | 1 | Arreglar la máquina y correrla de nuevo |

### Copia dañada o problema de la máquina

- **Es daño:** una copia cortada, un archivo que no es una base de datos, un último cambio que no es una fecha, un texto que no es UTF-8 y cualquier otro error de SQLite que no esté en el punto siguiente.
- **Es un problema de la máquina:** disco lleno, un archivo que no se puede abrir, un destino de solo lectura, un error de lectura o escritura del disco, quedarse sin memoria y cualquier otra falla inesperada.
- Si en la misma corrida hay daño y un problema de la máquina, gana el problema de la máquina: las lecturas ya hechas se descartan, porque no son de fiar.

### Rechazo de la base viva

Usar la base de datos viva como destino de prueba se rechaza antes de copiar nada. El rechazo termina con el error de Python, que muestra la ruta de ese archivo, y no lleva ninguna de las dos líneas de falla. Es el único caso en que una falla se muestra así.

### Límites conocidos

- Un error de lectura del disco que SQLite informa dentro del chequeo de integridad puede verse como `not sound`.
- La prueba dice si la copia se puede leer, no si tiene los datos esperados. Una base sana sin tablas pasa y termina con 0, con `row counts:` sin ninguna línea debajo: ahí no hay nada para recuperar.
- Una ruta de origen mal escrita recibe la línea de que la prueba no pudo correr en esta máquina.
- Un archivo `-wal` o `-journal` que haya quedado al lado del destino de prueba, con su mismo nombre, puede mezclar otra base en el chequeo y dar un veredicto equivocado. Conviene usar un nombre nuevo, en un directorio creado para esa corrida.
- Una copia a la que le faltan solo unos pocos bytes del final puede pasar como sana, porque SQLite no lo detecta.

## Sealed copy

Un solo archivo cifrado con `age` que tiene la base de datos de la instalación, con todos los Businesses, y la cantidad de filas de cada tabla.

- Se abre solo con la identidad del Operator.
- También se abre con el comando estándar `age -d`, sin el código de la app: adentro hay un tar con `apostrophe.db` y `counts.json`.
- Lleva los conteos registrados cuando se hizo, para poder compararlos después de abrirla. Abrirla no hace esa comparación.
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

La copia tiene nombres, teléfonos y saldos de los Customers de todos los Businesses.

- El tar sin cifrar nunca se escribe en disco.
- La Sealed copy y la base de datos abierta por `open_sealed` se crean con permisos 0600.
- Ningún mensaje de error propio de la Sealed copy muestra el texto de la excepción de origen, datos de las filas ni un secreto.
- Nada de lo que imprime el Restore drill lleva el texto de una excepción, una dirección configurada, datos de las filas ni un secreto. La única excepción es el rechazo de la base viva, que muestra su ruta.
- El Restore drill nunca escribe en la base de datos viva.

## Métricas

No se registra ningún dato de uso. Se juzga con los tests, salvo la última, que se comprueba a mano en la entrega:

- Sealed copies que al abrirse devuelven otros bytes u otros conteos que los sellados: 0.
- Copias malas tomadas como buenas, al abrir una Sealed copy o en el Restore drill: 0.
- Problemas de la máquina informados como una copia mala, entre los que se pueden provocar: 0.
- Lecturas fallidas del Restore drill mostradas como 0 o como `none recorded`: 0.
- Salidas del Restore drill con el texto de una excepción, una dirección configurada, datos de las filas o un secreto, sin contar el rechazo de la base viva: 0.
- Tar sin cifrar escritos en disco, o archivos de la Sealed copy creados con permisos distintos de 0600: 0.
- La Sealed copy se abre con el comando estándar `age -d`: sí.
