---
status: accepted
date: 2026-12-25
summary: "el escaneo de seguridad falla un cambio solo por lo que ese cambio introduce o toca; la corrida semanal en modo `full` falla por todo y no frena ningún merge"
---

# El escaneo de seguridad falla un cambio solo por lo que ese cambio es responsable

## Contexto

Una llave filtrada tiene que fallar antes de integrarse, y master se revisa cada semana. Un solo comando,
`python -m scripts.security.scan`, hace las dos cosas: lo corren el job `security` de `ci.yml` y el workflow
`security-weekly.yml`. Los escáneres que se sumen al comando corren sin cambiar ningún workflow.

Los hallazgos aceptados viven en `security-exceptions.toml` con fecha de vencimiento. Si un pull request fallara
porque una fecha pasó, el Gate quedaría en rojo sin ninguna regresión del producto.

## Decisión

El modo `change` falla por lo que el cambio es responsable, y el modo `full` falla por todo, incluidas las
entradas que no corresponden a ningún hallazgo.

En `change`, un hallazgo sin excusa falla por una de tres razones:

1. el cambio lo introduce;
2. el cambio quitó o editó la entrada que lo excusaba;
3. su herramienta corrió sobre el alcance completo, así que no se puede separar lo que es del cambio.

Las entradas que el cambio no tocó cuentan aunque hayan vencido: el Gate, como lo define `CONTEXT.md`, nunca se
pone en rojo porque el calendario pasó una fecha. Una entrada que el cambio agrega o edita sí tiene que estar
vigente.

El job `security` no tiene `if:` ni `needs`, así que nunca se saltea, y `ci-ok` depende de él. La corrida semanal
no es parte de `ci:` y no frena ningún merge.

## Consecuencias

- Una entrada vencida no frena pull requests ajenos; la corrida semanal en `full` queda en rojo hasta que se
  renueve o se arregle el hallazgo.
- El único aviso de una corrida semanal en rojo es el correo de GitHub por workflow fallido.
- Los jobs que `ci.yml` ya tenía conservan sus checkouts sin `persist-credentials: false`; solo el job y el
  workflow nuevos lo fijan.
