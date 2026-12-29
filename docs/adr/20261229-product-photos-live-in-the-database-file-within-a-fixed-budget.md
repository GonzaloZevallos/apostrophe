---
status: accepted
date: 2026-12-29
summary: "las fotos de Product viven en el mismo archivo que la base de datos, con un presupuesto de 307.200 bytes entre foto y miniatura, 65 fotos por Business y 4 Businesses; es una cuenta todavía sin probar contra el límite de la copia diaria"
---

# Las fotos de Product viven en el archivo de la base de datos, con un presupuesto fijo

GH-2303. Qué es la foto y cómo se comporta está en `docs/product/product-photo.md`. Guardarlas aparte obligaría a
copiar, exportar y borrar un segundo almacén.

## Dónde viven

- Las fotos viven en el mismo archivo que la base de datos, así que entran en lo que se lleve la copia y no hay un
  segundo almacén que respaldar, exportar o borrar.
- Esto vale para el archivo SQLite local de hoy, y la copia se hace solo cuando el Operator corre el comando
  (`scripts/daily_copy.py`): ninguna está programada.
- Pasar a Turso (ADR-0016) necesita su propio camino de copia.
- El Business export y la Business removal llegan a las fotos por las tablas de ese archivo (ADR-0015). Por eso la
  tabla que agregue una parte posterior tiene que llevar `business_id`.
- Hoy el Restore drill (`scripts/drill.py`) comprueba que la base esté sana y compara la cantidad de filas. No detecta
  una foto dañada dentro de una base sana: ese chequeo falta construirlo.

## El presupuesto

En este ADR, "foto" es la foto y su miniatura juntas: como máximo 307.200 bytes entre las dos, con 65 fotos por
Business como máximo y 4 Businesses.

- 4 × 65 × 307.200 = 79.872.000 bytes, por debajo de los 94.371.840 (90 MB) de `_MAX_BYTES` en
  `scripts/backup_repository.py`.
- Sobran 14.499.840 bytes, o 10.305.536 después de cuatro logos de 1 MiB (`MAX_LOGO_BYTES` en
  `app/business_logo/domain/business_logo.py`). Ese resto no es espacio libre: ahí también van las páginas de la base,
  lo que agregan tar y `age`, y todos los demás datos.
- Si la prueba posterior falla, el par de foto y miniatura baja a 250 KB (256.000 bytes). Las 65 fotos no bajan.

## Lo que no está probado

El presupuesto es una cuenta. La copia se lleva páginas enteras (`snapshot` en `scripts/backup_copy.py`), así que
también puede contar las páginas que liberan las fotos reemplazadas o quitadas. La prueba posterior debería incluir
reemplazos de fotos con el límite lleno.

## Copias y subida

- Con una copia por día, los 30 días de copias que se conservan (`expired` en `scripts/newest_backup.py`) son unos
  2,4 GB. No está verificado que el proveedor recupere el espacio de las copias borradas; el Operator revisa el tamaño
  real del repositorio.
- Subir 80 MB en 600 s (`WAIT_SECONDS` en `scripts/daily_copy.py`) pide alrededor de 1,1 Mbit/s, que el Operator mide.
  Es un mínimo: los 600 s corren desde el comienzo del comando y el push recibe solo lo que queda, con un piso de 30 s
  (`GIT_TIMEOUT_SECONDS`).

## Huecos aceptados

- `secure_delete`, que la Business removal activa, no está verificado en libSQL.
- Se acepta un JPEG bien formado con datos de imagen corruptos.
- Sin decodificar la imagen no se detectan los bytes escondidos dentro de datos de entropía o valores de tabla válidos.
- La foto todavía puede cambiar entre la comprobación de la versión y la apertura de la hoja de compartir.
- Remove no lleva versión, así que quita la foto que esté en ese momento.
