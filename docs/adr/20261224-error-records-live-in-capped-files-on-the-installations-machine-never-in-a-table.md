---
status: accepted
date: 2026-12-24
summary: "los Error records viven en archivos JSON Lines con tope fijo en la computadora de la instalación, nunca en una tabla; un solo proceso por directorio y sin `fsync`"
---

# Los Error records viven en archivos con tope en la computadora de la instalación, nunca en una tabla

## Contexto

Un error inesperado tiene que dejar un Error record que sobreviva a un reinicio y a una actualización, sin ningún
servicio externo y sin crecer sin límite (`docs/product/error-records.md`). El registro es de la instalación, no de un
Business.

## Decisión

- Archivos y no una tabla. Un error de la base se tiene que poder registrar igual, y el tope de tamaño se cumple
  borrando archivos enteros.
- El directorio sale de `APOSTROPHE_ERROR_RECORDS_DIR`; por defecto, `~/apostrophe-error-records`.
- Segmentos `errors-000001.jsonl`, `errors-000002.jsonl`, ..., de 1.000.000 de bytes como máximo y 10 como máximo.
- Una línea por registro: un objeto JSON en ASCII terminado en `\n`, con las claves `when` (ISO 8601 en UTC),
  `release`, `kind`, `place` y `route`. La va a leer un comando del Operator. Quien lea salta las líneas que no se
  pueden decodificar e ignora las claves que no conoce.
- Un archivo `since` guarda desde cuándo hay registros. Puede decir de menos sobre lo que se conserva y nunca de más:
  se escribe antes de borrar un segmento. Al arrancar, uno legible solo cambia si el arranque borra segmentos.

## Consecuencias

- Un disco efímero pierde los archivos: la tarea 12 tiene que dar un disco persistente o revisar esta decisión.
- Un solo proceso por directorio, porque el candado cubre solo los hilos de un proceso.
- Sin `fsync`: un corte de luz puede perder los últimos registros; un reinicio o una actualización, no.
- Los segmentos no se renombran nunca, porque puede haber alguien leyéndolos.
- Un directorio que ya existe se usa con los permisos que tiene; los archivos se crean 0600. Es distinto de
  `app/business_removal/adapters/export_file.py`, que rechaza un directorio abierto a otros: ahí el archivo tiene datos
  personales y acá no.
- El almacén levanta una excepción cuando falla; `ErrorRecorder` no deja que llegue a quien lo llama.
