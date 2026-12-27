# Visual bar

La vara visual del dueño: qué tiene que cumplir una pantalla de la app en marcha, en el teléfono y en la computadora, para darse por terminada. Las reglas, y cómo se aplican, están escritas una sola vez en [DESIGN_STANDARDS.md](../../DESIGN_STANDARDS.md), sección "Visual bar". Este archivo registra el job, cómo se mide su éxito y con qué documentos convive; no copia ninguna regla, y donde difieran gana esa sección.

## Jobs

- Cuando un agente diseña, construye o revisa una tarea que cambia una pantalla, quiero la vara visual del dueño en un solo lugar al que se lo manda primero, sin nada en los demás estándares que la contradiga, para que la pantalla cumpla la vara antes de fusionarse y el dueño no tenga que encontrar y reportar otra vez la misma falla. (GH-1890)

Los usuarios directos son los roles de diseño, construcción y revisión. El dueño deja de ser quien detecta las fallas, y el vendedor recibe una pantalla que funciona y se lee bien, primero en el teléfono.

## Criterios de éxito

1. **Sin contradicción.** Ninguna oración que funcione como regla deja que un rol descarte o postergue una falla visual de la app en marcha.
2. **Comprobable.** Ante cualquier pantalla tocada, quien revisa puede responder si pasa o no pasa, regla por regla y nombrándola, sin abrir ningún issue.
3. **Se llega ahí.** `CLAUDE.md` manda a leer "Visual bar" primero a toda tarea que cambia una pantalla, y la regla de mantenimiento está escrita en la sección.

## Comportamiento

### Qué guarda la sección

- Cada regla tiene un nombre estable, qué falla, qué pasa y cómo se comprueba: el nombre del test que la cubre, o "review" cuando no hay ninguno. Un número de issue figura solo como origen, nunca como lectura obligatoria.
- La sección también dice cómo se aplica la vara: qué es una pantalla tocada, qué pasa con una falla que ninguna regla nombra, qué se mira antes de entregar y quién puede dar una excepción.
- Una regla escrita no quiere decir que la app ya la cumpla. Las definiciones de `docs/product/` siguen describiendo lo que la app hace hoy, y cambian cuando cambia la pantalla.

### Con qué convive

- **Drawing as guide** juzga solo la diferencia con un dibujo. Una falla visual de la app en marcha es siempre un hallazgo, con dibujo o sin él.
- **Phone first** decide qué sale primero. No sirve para descartar ni para postergar una falla visual.
- **Design capture** ([design-capture.md](design-capture.md)) compara con el dibujo. Una captura que falta no reemplaza la mirada a la app en marcha que pide la vara.
- **Newest first** ([newest-first.md](newest-first.md)) dice dónde se aplica hoy esa regla.
- Las decisiones, con su fecha, están en [design-direction.md](design-direction.md), "Decisiones".

### Cómo se mantiene

Cuando el dueño corrige cómo se ve o se comporta algo, el issue que lo arregla también agrega o afina la regla en la sección, en el mismo pull request.

## Métricas

- Oraciones que funcionan como regla y dejan descartar o postergar una falla visual de la app en marcha, en `DESIGN_STANDARDS.md`, `CODING_STANDARDS.md` §10, `BRIEF.md`, `CONTEXT.md` y `docs/product/`: 0.
- Reglas de la sección sin nombre, sin qué falla, sin qué pasa o sin su test o "review": 0.
- Reglas escritas dos veces: 0.
- `CLAUDE.md` manda a "Visual bar" a toda tarea que cambia una pantalla: verdadero.
- Para observar después de la entrega, no como condición para fusionar: fallas que el dueño reporta y que una regla escrita ya cubría, objetivo 0; correcciones del dueño arregladas sin agregar ni afinar una regla en el mismo pull request, objetivo 0.

## Fuera de alcance

- Arreglar las pantallas que hoy no cumplen la vara: el deslizamiento de filas es de #1834, el orden arrastrando es de #1836, y lo demás se arregla cuando una tarea toca la pantalla o en su propio issue.
- Auditar las pantallas de hoy o las notas de excepción viejas.
- Puntuar las pantallas en marcha contra la sección (agentic-system #1526).
