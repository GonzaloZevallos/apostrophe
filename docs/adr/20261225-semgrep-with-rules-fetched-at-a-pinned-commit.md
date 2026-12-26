---
status: accepted
date: 2026-12-25
summary: "El análisis estático de seguridad es Semgrep y no CodeQL: `scripts/security/install.sh` instala una versión exacta desde su propio lock y baja las reglas de `semgrep/semgrep-rules` en un commit fijo, solo los directorios `security` de Python, `cryptography`, SQLAlchemy, FastAPI, JavaScript, navegador, TypeScript y React, menos unas reglas de ruido. La licencia de las reglas no permite distribuirlas, así que ninguna entra al repositorio. El costo es un análisis entre archivos más débil"
---

# Semgrep, con las reglas bajadas en un commit fijo

GH-2116 (parte 1 de GH-1973). El instalador de seguridad deja Semgrep y sus reglas junto a gitleaks. El módulo que
lo corre es `scripts/security/static_analysis.py` (GH-2149), y `python -m scripts.security.scan` lo llama (GH-2118).

## Por qué Semgrep y no CodeQL

- CodeQL necesita el permiso `security-events: write`.
- CodeQL no hace fallar un job solo porque levantó una alerta.
- Es poco probable que CodeQL termine en menos de 3 minutos.

## Qué se instala

1. **Semgrep**, una versión exacta, en `scripts/security/tools/semgrep/`. Es un proyecto de uv aparte, con su
   `uv.lock`, que no es un paquete ni forma parte del proyecto raíz: sus dependencias no se mezclan con las del
   producto. `uv sync --locked` instala exactamente el lock y falla si `pyproject.toml` cambió sin él.
2. **Las reglas**, de `semgrep/semgrep-rules` en un solo commit de 40 caracteres, pedido por ese ID y nunca por una
   rama o un tag. Así el resultado de un escaneo no cambia sin un diff en este repositorio.
3. **Solo lo que nombra la lista** `RULE_DIRECTORIES` de `install.sh`, con las rutas relativas del origen, sin las
   muestras de prueba y con las reglas `audit`: `python/lang`, `python/cryptography`, `python/sqlalchemy`,
   `python/fastapi`, `javascript/lang`, `javascript/browser`, `typescript/lang` y `typescript/react`, cada uno en su
   subdirectorio `security`. Un directorio de la lista que no existe, o no tiene reglas, hace fallar la instalación.

## La licencia de las reglas

El archivo `LICENSE` del commit fijado (`bcee624f7732fd29d7fea9a3256a4aa9d3a9bbe3`) dice que rige la Semgrep Rules
License v1.0 y remite a <https://semgrep.dev/legal/rules-license> (texto actualizado el 2024-12-13). Ese texto:

- permite usar las reglas solo para los fines internos del negocio propio;
- no permite distribuirlas ni ofrecerlas a otros como servicio;
- exige conservar los avisos de licencia y de copyright en toda copia.

Este repositorio es público, así que tener las reglas adentro sería distribuirlas. Por eso no entra ninguna regla ni
muestra: el instalador las baja cada vez, en la máquina que las va a usar, y quien conecte el escaneo no debe
publicar el directorio instalado.

## Reglas que se sacan

La lista `REMOVED_RULE_FILES` de `install.sh` nombra archivos de reglas de esos directorios que no se instalan. Cada
uno tiene una sola regla. Una regla se saca solo si marca una construcción por su mera presencia y además cada
coincidencia en el repositorio se leyó y es segura; que haya muchas no es razón. Se borran sin `-f`, así un nombre
que quedó viejo hace fallar la instalación.

- `python.lang.security.audit.formatted-sql-query`: marca cualquier consulta armada con texto. Lo que se interpola
  son constantes, literales, un booleano o nombres del esquema entre comillas.
- `python.sqlalchemy.security.sqlalchemy-execute-raw-query`: la misma construcción, sobre las mismas líneas y con los
  mismos valores.
- `python.sqlalchemy.security.audit.avoid-sqlalchemy-text`: marca cualquier texto SQL formateado. Los nombres de
  tabla son literales de cada migración.
- `javascript.lang.security.audit.detect-non-literal-regexp`: marca cualquier `RegExp` que no sea literal. Las
  entradas son datos del repositorio, texto escapado, enteros o ayudas de las pruebas.
- `javascript.lang.security.html-in-template-string`: marca cualquier plantilla con etiquetas. Son mensajes de los
  chequeos y herramientas de diseño locales, con datos del repositorio. Las notas de la planilla comparativa pueden
  sumar el texto de un error del navegador; se dibuja en la máquina de quien la genera.
- `python.lang.security.audit.dangerous-subprocess-use-audit`: marca cualquier comando que no sea literal. Todos son
  listas de argumentos, sin shell.
- `python.lang.security.audit.dynamic-urllib-use-detected`: marca cualquier URL que no sea literal. Una tiene una
  base HTTPS fija y la otra es el servidor local de muestra.
- `python.lang.security.use-defused-xml`: marca el `import`. Las dos coincidencias leen informes junit de nuestras
  propias corridas.
- `python.lang.security.use-defused-xml-parse`: marca cualquier parseo de XML que no sea literal. Es el mismo origen.

**Lo que se pierde:** sin las tres reglas de SQL, esas reglas ya no van a marcar una consulta armada con una f-string
que se agregue después. Lo mismo vale para las otras construcciones de la lista.

Se quedan, aunque sus coincidencias de hoy son seguras, `unsafe-dynamic-method` y `prototype-pollution-loop`: no está
claro que marquen por la mera presencia, porque apuntan a una forma acotada de usar una clave que viene de afuera.

## El costo

El análisis entre archivos de Semgrep es más débil que el de CodeQL: un flujo que entra por un archivo y llega a
un uso peligroso en otro puede no verse.

## Lo que queda afuera

Quedan afuera los frameworks y bibliotecas que el producto no usa, entre ellos Django, Flask, Pyramid, Jinja2,
`requests` y boto3 en Python; Express, Vue, jQuery y Sequelize en JavaScript; Angular y NestJS en TypeScript.
También quedan afuera las reglas de otros lenguajes y las genéricas. **Sumar un framework es agregar su directorio a
`RULE_DIRECTORIES`.**

## Consecuencias

- Instalar pide red hacia GitHub y PyPI. Si las reglas no bajan después de tres intentos, el instalador lo marca
  como falla de infraestructura de CI.
- Las versiones no se actualizan solas. Para subirlas, la cabecera de `install.sh` dice qué cambiar.

## Cómo se corre

El módulo recibe los archivos como texto, los escribe en un árbol temporal junto a una copia real de las reglas y corre
Semgrep desde ese árbol, nombrando cada archivo. El comando exacto está en `build_command`; las razones:

- `env -u PYTHONPATH -u PYTHONHOME`: sin eso, un paquete puesto en `PYTHONPATH` reemplaza código de Semgrep. No se
  quitan del entorno limpio común porque git, gitleaks y npm lo comparten. Las variables `SEMGREP_*` sí se quitan ahí.
- `SEMGREP_SETTINGS_FILE` y `SEMGREP_LOG_FILE` apuntan a la carpeta temporal, porque por defecto van a `HOME`. El de
  configuración nunca es el dispositivo nulo: Semgrep reemplaza ese archivo.
- `--legacy`: corre el CLI de Python de la instalación. Sin la opción, Semgrep 1.190.0 ejecuta el primer
  `pysemgrep` que encuentra en `PATH`, que puede ser de otra instalación.
- `--oss-only`: usa solo el motor abierto aunque la configuración de quien corre pida el Pro, así el resultado no
  depende de una cuenta.
- `--metrics=off`: sin eso, Semgrep puede mandar datos de uso a su servidor, según de dónde vengan las reglas y si hay
  una sesión iniciada.
- `--disable-version-check`: la versión está fijada, así que preguntar por una nueva es un pedido de red que no sirve.
- Los comentarios que suprimen hallazgos van apagados: la única forma de perdonar un hallazgo es una entrada en
  `security-exceptions.toml`.
- `--max-target-bytes=0` y `--timeout=0`: sin límite. No se fija un límite de tiempo: ninguna regla resultó
  demasiado lenta en el árbol completo.
- Las reglas se nombran con la ruta relativa `../rules`, así el ID de cada regla no depende de dónde se instalaron;
  el módulo le quita el prefijo `rules.`.
- Un `.mts` o `.cts` se escribe con `.ts` detrás de su nombre y se informa con el propio.
- El texto de un hallazgo se lee del archivo escaneado en la línea informada: sin login, el campo `lines` del informe
  no trae el código.
- Solo se aceptan como error de parseo los tipos `PartialParsing` y `Syntax error` que además nombren un archivo
  pedido. Cualquier otro error, incluidos un tiempo agotado, falta de memoria o una regla rota, hace fallar la corrida,
  porque Semgrep termina con código 0 aun con errores en el informe.

### Qué escanea cada corrida

`scan.py` elige el alcance de Semgrep y `static_analysis.py` elige los archivos.

- **Todo el alcance en HEAD, sin escanear la base** (no se perdona nada): en `full`, en un `change` sin base resuelta, y
  en uno que toca `scripts/security/`, `scripts/docs/ci-fetch.sh` o `scripts/ci_changes.py`, o que cambia
  `security-exceptions.toml` de cualquier forma.
- **Solo las rutas cambiadas, en HEAD y en la base** (se perdona lo que ya estaba): en cualquier otro `change`. Un
  archivo movido va con sus dos nombres.

El alcance de gitleaks es otro: compara solo sus propias entradas, porque una entrada de otra herramienta no cambia qué
claves puede excusar. Semgrep se amplía ante cualquier cambio del archivo de excepciones. Ampliar Semgrep no cambia el
rango de commits de gitleaks ni cuándo corren las auditorías de dependencias.

La salida nombra con `not fully read:` las rutas que no se leyeron completas en HEAD y con `not read at base:` las de la
base.

### Las muestras

Cada corrida empieza por un repositorio descartable con un archivo inseguro en `app/` y otro en `web/src/`, armados en
tiempo de ejecución, uno de ellos en una línea con el comentario que suprime hallazgos. Los dos tienen que fallar en
`change` y en `full`, cada uno con su regla, ruta y línea; si no, el escaneo no se puede hacer.

## Qué repetir al subir Semgrep o las reglas

Sobre una instalación real, con archivos inventados:

- un patrón plantado se informa en un `.d.ts`, en un `.mts` escrito como `x.mts.ts` y en un `.d.mts` escrito como
  `x.d.mts.ts`;
- con un `HOME` temporal vacío no se escribe nada en él;
- el ID empieza con `rules.` y es idéntico desde dos carpetas de instalación;
- `REMOVED_RULE_FILES`: que cada archivo siga teniendo una sola regla y que su razón siga valiendo. Si uno ya no
  existe, la instalación falla;
- ejecutables falsos `semgrep`, `pysemgrep` y `semgrep-core` primeros en `PATH` nunca se ejecutan;
- un paquete `semgrep` falso en `PYTHONPATH` nunca se importa;
- las reglas que usan `paths:` (hoy ninguna): correr un archivo que deban alcanzar, en una ruta como la del
  repositorio;
- los tipos de error de parseo aceptados, `PartialParsing` y `Syntax error`, y la forma del campo `type`;
- un archivo vacío aparece en `paths.scanned` (hoy sí, con cero bytes).

## Límites conocidos

- **Parseo parcial:** `web/src/api/paymentMethods.ts` no parsea completo: queda sin analizar la llave de cierre de
  una interfaz. No hay otra versión para probar: 1.190.0 era la más nueva publicada el 2026-12-26.
- Para una ruta de `PARSED_IN_PART`, el escaneo imprime `not read at base:` aunque solo quedó sin leer un fragmento, y
  sus hallazgos de la base siguen contando.
- Un archivo que por sus palabras ninguna regla puede alcanzar no se parsea, así que no se sabe si parsea.
- Semgrep lee parte del Python roto sin informar error de parseo.
- **Reglas de flujo de datos (`taint`):** con la máquina cargada, Semgrep puede no informar un hallazgo en una función
  muy grande, sin ningún error. Se vio el 2026-12-26 con `insecure-object-assign` en
  `scripts/design/comparisons.mjs`: en el árbol completo apareció en unas corridas y en otras no, y al correr ese
  archivo solo apareció siempre. La causa probable es el tiempo interno de ese análisis, que `--timeout=0` no saca.
  Ese hallazgo se corrigió, así que no necesita entrada.

## Árbol completo

El 2026-12-26, en el commit `c621ecccb72992428daff4f314c194598bbd983b`, se corrieron 1167 archivos de `app`,
`scripts`, `deploy`, `web/src` y `web/scripts`, sin las pruebas ni las muestras, en 35 segundos. Todos figuraron en
`paths.scanned`, incluidos los 81 de cero bytes.
