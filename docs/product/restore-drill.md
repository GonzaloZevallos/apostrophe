# Restore drill

La prueba que el Operator ejecuta a mano para saber si una copia de la base de datos se puede restaurar, siempre en un destino de prueba y nunca en la app en marcha. Informa el chequeo de integridad, los conteos de filas y la hora del último cambio de la copia restaurada. Ningún User la ve y no aparece en ninguna pantalla. Cuándo se hace una copia, dónde se guarda y cuál es la más nueva se define en `docs/product/daily-copy.md`.

El formato de la **Sealed copy**, la copia que lleva sus propios conteos, y las reglas para sellarla se definen en [sealed-copy.md](sealed-copy.md); esta página dice cómo `open_sealed` abre una.

## Jobs

- Cuando la base de datos viva se pierde o se daña, yo, el Operator, quiero un solo archivo cifrado que tenga la base de datos y la cantidad de filas de cada tabla, y que solo abra mi identidad, para poder comprobar que lo que recuperé es lo que se copió, de todos los Businesses, sin exponer los datos de nadie mientras tanto.

## Estado actual

- La Sealed copy existe solo como formato, con una función que la escribe (`seal`) y otra que la abre (`open_sealed`), las dos en `scripts/backup_copy.py`.
- Nada las llama todavía: ningún comando, script ni paso de `deploy/README.md`. Lo que hace hoy el Operator no cambia.
- Hoy no corre ninguna copia diaria. Las copias que pueda haber en el repositorio privado no son Sealed copies y no llevan conteos propios.
- El Restore drill informa los conteos de la copia restaurada, pero todavía no los compara con los de una Sealed copy.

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
- La Sealed copy y la base de datos abierta se crean con permisos 0600.
- Ningún mensaje de error propio muestra el texto de la excepción de origen, datos de las filas ni un secreto.

## Métricas

No se registra ningún dato de uso. Se juzga con los tests, salvo la última, que se comprueba a mano en la entrega:

- Sealed copies que al abrirse devuelven otros bytes u otros conteos que los sellados: 0.
- Copias malas tomadas como buenas: 0.
- Problemas de la máquina informados como una copia mala: 0.
- Tar sin cifrar escritos en disco, o archivos creados con permisos distintos de 0600: 0.
- La Sealed copy se abre con el comando estándar `age -d`: sí.
