---
status: accepted
date: 2026-12-08
summary: "Publish catalog en Products nunca se deshabilita, su disponibilidad sale solo de `can_publish` y `publish_blocked_by`, y `/first-run` es solo best effort"
---

# Publish catalog en Products nunca se deshabilita y `/first-run` es solo best effort

GH-848. Products tuvo un link que abría la pantalla del Catalog y que se deshabilitaba con un motivo cuando
no se podía mandar; ADR-0081 lo lista, en su decisión 1, entre las cosas de ADR-0046 que siguen. Ese link ya
no existe: lo reemplazó el botón "Publish catalog" (`usePublishFromProducts`, `lineFor` y la hoja
`PublishCatalog`, en `web/src/screens/varieties/`). Este ADR deja asentado cómo se comporta el botón, para que
el código, los docs y los tests hablen de lo mismo.

## Decisión

1. **"Publish catalog" en Products nunca se dibuja deshabilitado.** Se dibuja desde el primer pintado, sin
   esperar ninguna lectura, y se puede tocar mientras hay una lectura en curso. Un toque mientras hay una
   lectura o un Publish pendiente devuelve la misma promesa y no inicia un pedido nuevo; el botón queda
   habilitado y `aria-busy`.
2. **La disponibilidad sale solo de `can_publish` y `publish_blocked_by` de `GET /api/pinned-catalog`.**
   Ningún código del front la deduce de un token, de un chat o de un bot. Si `can_publish` es falso, el toque
   navega a Settings → Integrations y no manda ningún POST, así que el Test send de antes de Publish nunca se
   saltea. Todas las lecturas de Products de ese endpoint usan una clave bajo `keys.pinnedCatalog()` y el
   fetcher compartido `readPinnedCatalog`.
3. **Bajo el botón hay como máximo una línea, y sale solo de la función pura `lineFor`**, con esta
   precedencia: primero no disponible, después nada para ofrecer, después el resultado del último toque. Los
   textos y los estilos viven en `docs/product/pinned-catalog.md`; este ADR no los copia.
4. **`nothing_qualifies` de `/first-run` ahora alimenta, después de un toque, la línea "Add a product with a
   price and its stock"**, sin POST, en vez de deshabilitar un control.
5. **`/first-run` es best effort y su falla nunca frena un Publish.** Una lectura que falla, o que sigue
   pendiente pasado `FIRST_RUN_WAIT_MS`, o que no devuelve la checklist, cuenta como que algo califica. Solo
   la lectura de disponibilidad o un `nothing_qualifies` de la checklist detienen el POST.
6. **Fuera de la checklist, un toque publica lo que tenga el Catalog**, incluida la línea vacía "Nothing to
   offer for now." cuando no hay nada. Con la checklist en pantalla, un `nothing_qualifies` detiene el toque antes del POST; si `/first-run` falla o tarda más de `FIRST_RUN_WAIT_MS`, cuenta como que algo califica y el toque publica igual.
7. **El POST, el mapeo de sus fallas y el texto del toast "Catalog published" viven solo en
   `usePublishCatalog`**, que devuelve el resultado; cada pantalla lo dibuja.
   `usePublishFromProducts` decide *si* llamarlo, no cómo.

## Consecuencias

- Quien vende ve siempre el mismo botón; lo que no se puede hacer se le explica con una línea y, si falta
  configurar algo, el toque lo lleva a Integrations.
- Un cambio en `lineFor` o en `usePublishFromProducts` deja este ADR desactualizado: se corrige en el mismo
  cambio, igual que `pinned-catalog.md`.
- Los lectores de `/first-run` de ADR-0081 siguen siendo el Shell y Products; lo único que cambia es qué hace
  Products con `nothing_qualifies`.

## Reemplaza en parte

- **ADR-0081, decisión 1:** reemplaza solo el paréntesis que lista a Products ("Send catalog" deshabilitado con
  su motivo) como regla de primer uso que sigue. El resto de esa decisión, incluida la línea de precio faltante
  del Shell, sigue como estaba, y ADR-0081 conserva `status: accepted`.
- **ADR-0046:** no se edita. Su texto no contiene ninguna regla de deshabilitado: solo cubre la tabla
  `first_run` y sus marcas, que siguen sin cambios.

## Agregado (2026-12-30): sin conexión, la lectura de disponibilidad falla y no se pausa

Aclara la decisión 1.

- La lectura de disponibilidad no se pausa sin conexión: se intenta y falla. Pausada, se reanudaba al volver la
  conexión y el toque que la esperaba terminaba publicando.
- Un toque empieza su propia lectura y descarta cualquier otra anterior. La "lectura pendiente" que devuelve la
  misma promesa es, entonces, una que empezó un toque.
- Una reconexión puede releer la disponibilidad, pero nunca publica por sí sola.

Queda sin cubrir, y aceptado: una lectura del propio toque que empieza con conexión, se cuelga durante un corte y
responde tarde todavía publica.
