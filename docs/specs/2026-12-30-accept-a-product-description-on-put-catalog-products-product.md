---
status: draft
---
## Goal

Que `PUT /catalog/products/{product_id}` guarde, cambie y borre la Product description de un Product, y que el Pinned catalog la siga con la Upkeep que ya existe. Es la mitad de escritura del job de quien vende: escribir una sola vez lo que sus Customers tienen que saber de un Product. Es solo API: ninguna pantalla manda el campo, así que quien vende todavía no puede hacerlo desde el teléfono y el job sigue cumplido a medias.

## Acceptance criteria

- Un pedido sin `description` conserva la guardada, y un Product sin ninguna sigue sin ninguna. Los llamadores actuales que omiten el campo siguen funcionando.
- `description` en `null` o en blanco borra la guardada.
- Un texto de hasta 500 code points después de normalizar se guarda normalizado y con sus `**` intactos; el test usa exactamente 500.
- Un texto de 501 code points responde 422 `catalog.description_too_long`, no guarda nada del pedido, tampoco los demás Catalog attributes, y no repite el texto.
- El PUT del Business B sobre un Product del Business A responde el mismo 404 que uno que no existe y deja igual la Product description de A.
- Un Archived product se rechaza como hoy, también con un texto demasiado largo, y su Product description no cambia.
- Un tipo equivocado y un surrogate suelto, enviado como escape `\ud800` en bytes crudos con `Content-Type: application/json`, responden 422 `RequestInvalid`, igual para cualquier id. El 422 del surrogate nombra `description`, ninguno repite lo enviado y la guardada no cambia.
- Ningún mensaje de error ni línea de log contiene parte alguna de la Product description.
- Con Telegram simulado, un Pinned catalog publicado, Catalog language `english` y un Product en oferta, guardar, cambiar y borrar hacen cada uno exactamente una edición en el lugar, sin mensaje nuevo ni fijado nuevo.
- Para un Hidden product, uno sin Stock, uno sin precio hoy o un Business con Catalog language `spanish`, se guarda y hay cero ediciones.
- Una Product description que lleva el Catalog de debajo a encima del límite de Telegram se guarda, no hace ninguna edición y deja el Pinned catalog Out of date con el motivo `too_long`.
- `write_variety_attributes`, `set_variety_attributes` y `CatalogAttributesRepository.put` reciben la descripción como argumento sin valor por defecto, y `SqlCatalogAttributes.put` la toma solo de ese argumento.
- Una descripción llega al repositorio solo como resultado de `ProductDescription.of`, como `None` o como `Keep`.
- `catalog.description_too_long` está en `web/src/api/contract.json` como `{ "kind": "refusal" }` y en `web/src/copy/refusalKeys.json` como `refusals:generic`; no cambia ningún otro archivo de textos ni de idiomas.
- `tests/fixtures/openapi_snapshot.json` incluye el campo opcional nuevo.
- `tests/test_business_isolation.py` manda `description` en la entrada de esta ruta en `BODIES`, tiene el test directo del 404, y `test_each_business_reads_only_its_own_product_description` escribe por la ruta y no por SQL.
- `docs/product/catalog.md` tiene solo las tres ediciones pedidas: la ruta acepta la Product description y ninguna pantalla la ofrece; por ahora se guarda solo por la API; y admite `**`.
- `docs/product/product-description.md` y las entradas **Product description** y **Catalog attributes** de `CONTEXT.md` dicen que la ruta acepta el campo, con este comportamiento, y que ninguna pantalla lo ofrece todavía.
- El diff no toca `docs/api/**`, `docs/architecture/generated/**` ni `docs/architecture/decisiones.md`, ni código de producción de `pinned_catalog`.
- El control `ci-ok` está en verde.

## Out of scope

- Una pantalla, un campo o un contador de caracteres.
- Mostrar la Product description en la Spanish layout.
- Acortar una Product description o revisar si sus `**` tienen pareja.
- Rechazar Unicode inválido en el Aroma y en el Catalog header and footer; si el test confirma el problema, se abre un issue aparte.

## Decisions

- Un guardado que no cambia el texto publicado no hace ninguna edición, sea cual sea el motivo.
  - Reason: es lo que ya hace la Upkeep, y los cuatro casos pedidos son ejemplos de esa regla.
- Un Archived product conserva su rechazo actual sin importar el largo enviado.
  - Reason: que exista y que no esté archivado se comprueba antes de juzgar el largo.
- El validador de Unicode se agrega solo si el test muestra que un surrogate suelto no se rechaza sin él; si ya se rechaza, queda solo el test y no se abre ningún issue.
  - Reason: el test decide si hace falta, y así no se agrega código que no cambia nada.
- El éxito se juzga solo con tests a través de la API, sin medir el uso.
  - Reason: ninguna pantalla ofrece el campo, así que quien vende todavía no puede usarlo.
- El texto aprobado del commit `25fa96cd1` gana en la redacción de `product-description.md` y de `CONTEXT.md`, y este Spec gana si difieren en el comportamiento.
  - Reason: el pedido nombra ese commit como la fuente del texto, y el comportamiento es el que se valida acá.

## Risks

Que el 422 de un surrogate suelto repita el carácter enviado, porque el texto de `UnicodeEncodeError` lo cita y la API devuelve ese mensaje.
Que un pedido sin el campo se lea como `null` y borre una Product description guardada.
Que un texto largo deje el Pinned catalog Out of date; es el comportamiento esperado, y la app nunca acorta el texto.
Cualquier User de un Business puede poner texto libre a la vista de quienes leen el canal de Telegram de ese Business; no llega a ningún otro.

## Screens

none

## Slices

### put-accepts-product-description

#### Acceptance criteria

- `PUT /catalog/products/{product_id}` conserva la Product description cuando falta el campo, la borra con `null` o en blanco y la guarda normalizada hasta 500 code points.
- Un texto demasiado largo, un tipo equivocado, Unicode inválido, un Archived product y un Product de otro Business se rechazan sin guardar nada y sin repetir el texto.
- Con un Pinned catalog publicado, hay exactamente una edición en el lugar cuando cambia el texto publicado, cero cuando no cambia, y Out of date con `too_long` cuando pasa el límite de Telegram.
- El código de rechazo está en `contract.json` y en `refusalKeys.json`, el snapshot de OpenAPI está al día y los tres documentos del producto dicen lo que hace la ruta.
- El control `ci-ok` está en verde.

#### Risks

- refusal-echoes-sent-text
- omitted-field-clears-stored-description
- catalog-over-telegram-limit