---
status: accepted
date: 2026-12-24
summary: "una Sealed copy es un solo archivo `age` con un tar que tiene la base de la instalación y, al lado, los conteos de filas de cada tabla; se va a sellar con `pyrage` para un solo destinatario"
---

# Una Sealed copy es un archivo `age` con un tar de la base y sus conteos de filas

## Contexto

Al 2026-12-24 no corre ninguna copia diaria, aunque ADR-0016 y ADR-0017 la describen: el commit `75f5e5e17` quitó el
workflow `backup.yml`, y el código que escriba una Sealed copy todavía no existe. Este ADR extiende ADR-0017 sin
enmendarlo.

## Formato

- Un solo tar sin comprimir dentro de un solo archivo `age`.
- Sus miembros se llaman exactamente `apostrophe.db` y `counts.json`, sin directorio y sin el prefijo `./`.
- `counts.json` tiene la forma `{"tables": {"<table>": <rows>}}`. `tables` no está vacío y sus valores son enteros de 0
  o más.
- Hay una entrada por cada nombre de `type = 'table'` que no empiece con `sqlite_`, `alembic_version` incluida, como en
  `row_counts` de `scripts/drill.py`.
- Los conteos salen del mismo `apostrophe.db` que entra en el tar. Es obligación de quien llama a `seal`, el escritor
  que falta hacer; `seal` no lo va a verificar.

## Por qué

- Los conteos van al lado de la base y no adentro: registrarlos no modifica la base que se copia.
- La lectura es tolerante: quien la lea ignora los miembros y las claves que no conoce, así un formato posterior puede
  agregar datos sin romper a los lectores anteriores.
- Se sella para exactamente un destinatario. Para abrir se pueden ofrecer varias identidades y alcanza con que una
  corresponda: el Operator puede cambiar de clave y seguir abriendo las copias viejas.
- Se usa `pyrage` y no el binario `age`: quien escriba la copia no necesita un programa externo donde corre, y el
  archivo se sigue abriendo con el `age -d` estándar.

## Verificado (2026-12-24, Linux x86_64, Python 3.13, fuera del repositorio y con datos sintéticos)

- `pyrage` 1.4.0, instalado con `--only-binary :all:` desde
  `pyrage-1.4.0-cp310-abi3-manylinux_2_17_x86_64.manylinux2014_x86_64.whl`.
- Funciones: `pyrage.encrypt(plaintext, recipients, armored=False)` y `pyrage.decrypt(ciphertext, identities)`. De las
  variantes `encrypt_file`, `decrypt_file`, `encrypt_io` y `decrypt_io` solo se registran los nombres.
- Tipos X25519: `pyrage.x25519.Identity` (`from_str`, `generate`, `to_public`) y `pyrage.x25519.Recipient` (`from_str`).
- Excepciones, todas con base `Exception`: `pyrage.IdentityError` y `pyrage.RecipientError` (un texto inválido en
  `from_str`), `pyrage.EncryptError` (ningún destinatario) y `pyrage.DecryptError` (identidad equivocada, archivo
  truncado o con un byte cambiado, ambos después de los primeros 64 KiB; `decrypt` no devolvió ningún byte). Ninguna
  prueba levantó algo fuera de `Exception`.
- `Identity.from_str` rechaza un archivo de identidad con sus líneas de comentario: quien llama las tiene que saltear.
- El `age-keygen` de v1.4.0 genera por defecto una clave híbrida poscuántica, que `Identity.from_str` y
  `Recipient.from_str` de `x25519` rechazan. La clave tiene que ser X25519 simple (`age-keygen -pq=false`). El
  destinatario de `deploy/age-recipient.txt` sí carga.
- `age` v1.4.0 oficial, `age-v1.4.0-linux-amd64.tar.gz`, sha256
  `63d2f666efd5456eff86c956449ecb322f2b6eb6c5a5af4714ebb318650867cd`. Su `age -d` abre lo que escribió `pyrage` (el tar
  sale igual byte por byte) y `pyrage` abre lo que escribió `age`. En los tres casos malos `age -d` falla; con el
  archivo truncado o cambiado deja una salida parcial.
- `uv.lock` tiene que tener esta versión de `pyrage` cuando se la agregue; con otra hay que repetir estas pruebas.

## Consecuencias

- Lo que deje un `age -d` que falló se descarta.
- Abrir una copia prueba que el archivo está intacto y que se selló para este destinatario, no quién la selló: el
  destinatario es público, así que cualquiera puede armar un archivo que abre bien y cuyos conteos coinciden con su
  propia base. Que los conteos coincidan no prueba nada sobre el origen.
- No se agrega firma: necesita un secreto nuevo y un cambio de formato, así que es una decisión aparte.
