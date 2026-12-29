# Product photo

**Texto provisional.** Esta página se reemplaza completa por la del commit `deefb9a84`, con los agregados aprobados en esta tarea. Reúne solo lo que dice el documento de la tarea: no es una fuente para reconstruir el texto aprobado ni se mezcla con él.

La foto de un Product: una como máximo por Product.

## Jobs

- Cuando construyo, reviso u opero una parte posterior de la Product photo (GH-2303), quiero que lo que es una foto, cómo se comporta y dónde se guarda esté aprobado y escrito en la documentación propia del producto, para trabajar desde una sola fuente y nunca reconstruir ni contradecir una decisión a partir de ramas o del historial de tareas.

El job de quien vende está escrito en la sección `## Jobs` de la página del commit `deefb9a84`, y esta tarea no lo cambia.

## Estado actual

- Nada de esto se ve todavía en la app.
- Dónde se guardan las fotos y con qué presupuesto de tamaño está decidido en [el ADR de almacenamiento](../adr/20261229-product-photos-live-in-the-database-file-within-a-fixed-budget.md).

## La foto

- Un Product tiene una foto como máximo.
- Un Business tiene hasta 65 fotos, y cada una pesa hasta 307.200 bytes.
- Quitar la foto no lleva versión: quita la que esté vigente en ese momento.

## Compartir

Si otro User reemplaza o quita la foto mientras la página está abierta, Share y "Save photo" no envían ni guardan nada. La sección Photo pasa a mostrar la foto actual, o queda vacía con "Add photo", junto con una línea que dice que la foto cambió o se quitó y que no se compartió o no se guardó nada. La línea no agrega controles y desaparece con la siguiente acción en la sección o al salir de la página. "Copy text" no depende de la foto: un reemplazo no lo frena.

Si otro User archiva el Product mientras la página está abierta, ninguna acción de la foto tiene efecto: no se comparte, guarda, copia ni cambia nada. La página pasa a ser la del Archived product y la sección Photo muestra una sola línea, sin controles, que dice que el Product se archivó y qué no se hizo. Esa línea reemplaza a cualquier otra de la sección. Si el Product no tiene foto, la sección queda solo con su título y la línea: es la única excepción a la regla de que un Archived product sin foto no muestra la sección. La línea dura hasta salir de la página o recargarla.

## Almacenamiento y copias

- Las fotos viven en el mismo archivo de la base de datos, así que la copia diaria, el Business export y la Business removal las incluyen.
- El presupuesto de tamaño es una cuenta que todavía hay que probar. Si la prueba posterior falla, baja el peso máximo de cada foto a 250 KB; el límite de 65 fotos por Business no baja.

## Métricas

No se registra ningún dato de uso. Esta tarea se juzga con una revisión de la documentación:

- Diferencias entre la página final y la del commit `deefb9a84`, aparte de "Estado actual", los dos párrafos de "Compartir" y la corrección de los 250 KB: 0.
- Diferencias entre la entrada Product photo de `CONTEXT.md` y la del commit: 0.
- Cifras del presupuesto o huecos aceptados que faltan en el ADR: 0.
- Lugares que presentan la foto como algo que ya se ve en la app, o el presupuesto como algo ya probado: 0.
