---
status: draft
---
## Goal
Preparar la fila de línea de la Sheet de New sale para el flip de GH-496. La cantidad de cada línea se tipea o se mueve con − / + en la Unit propia de su Product, mediante `QuantityField`, y la pista de stock se lee en esa misma Unit. Una vendedora que vende por kg, litro o unidad registra una Sale desde el teléfono sin leer gramos ni guardar una cantidad que su Unit no admite. La Sheet sigue sin ruta, así que ninguna vendedora ve el cambio hasta el flip.

## Acceptance criteria
- Con 2,5 en una línea `unit`, antes del blur se ve No price sin oración de rechazo; después del blur, exactamente un rechazo con el Attention icon. El total no cambia, y Save y Collect quedan bloqueados.
- 1,25 en una línea `kilogram` se cotiza en el acto.
- − / + mueven la cantidad de a 1. Con 2,5 en la línea 1, el + de la línea 2 la deja en 2 y la línea 1 sigue rechazada.
- Un 0 o un campo vacío se rechazan con la misma oración única al salir del campo y nunca sacan la línea.
- La pista de stock se lee en la abreviatura de la Unit del Product ("1,25 kg"), y un Stock negativo conserva el signo. Esto vale en las filas de línea, de Most sold y de búsqueda.
- Sin fila de stock, sin Unit, con una Unit distinta o con una respuesta de stock ilegible no hay pista, nunca una cifra en gramos, y la Sheet sigue funcionando.
- Una cantidad por encima del Stock se cotiza normalmente, sin aviso ni rechazo.
- Después del blur, el detalle de línea muestra la misma oración de rechazo una sola vez; sin blur, ninguna. Muestra el nombre completo del Product, sin recortar.
- Una línea sin precio en 3: − la lleva a 2, − queda desactivado en 1, el lugar del + queda vacío y el input es de solo lectura. Al pasar la fecha a un día con precio, se puede editar en 2, sin rechazo y cotizada.
- Con 2,5, después tocar la búsqueda, tipear y borrar, el rechazo sigue apareciendo exactamente una vez.
- Una línea cuyo Product ya no se ofrece muestra `lineProductGone`.
- Un nombre de 60 caracteres en una línea `kilogram` conserva el orden del DOM (nombre, precio, campo) y el valor tipeado completo.
- Un test de CSS comprueba los puntos suspensivos acotados al nombre de la fila de línea, el corte de `.nv-productos__linea` y que ya no existen `.nv-productos__pasos`, `.nv-productos__cantidad` ni `.nv-productos__paso-vacio`.
- `lineStepOf` ya no se usa, y se borra de `saleLines.ts` si nadie más lo importa.
- Existe `docs/product/quantity-field.md`, en español, que apunta a `quantity.md` y deja el WalkState del rechazo y el chequeo a 320 px y 246 px al flip de GH-496. Están corregidas la entrada Quantity field de `CONTEXT.md` y los pasajes de `sale-in-progress.md` sobre el span viejo y la regla "sin +".
- `NuevaVenta.tsx`, las claves del Copy module, `web/src/mobile-standard/offenders` y los docs generados quedan sin cambios, y `front-exclude.json` conserva `QuantityField`.

## Out of scope
- La ruta de la Sheet de New sale y cualquier cambio a `NuevaVenta.tsx` (flip de GH-496).
- Un aviso de cantidad por encima del Stock.
- Un botón para sacar una línea desde la fila.
- Convertir cantidades entre Units o usar gram por defecto.
- El chequeo en el teléfono a 320 px y 246 px y el WalkState del rechazo, que son del flip.

## Decisions
- El nombre largo de una línea se acorta con puntos suspensivos, y se lee completo tocando el nombre o el precio, que abren el detalle de línea.
  - Reason: el nombre completo queda a un toque sin agregar ningún toque al camino de registrar la venta, que tiene que llevar menos de un minuto.
- El 0 o un campo vacío se rechazan como cualquier cantidad inválida y nunca sacan la línea. Sacar una línea sigue siendo del detalle.
  - Reason: una segunda forma de sacar una línea sería alcance sin valor, y una baja silenciosa podría perder una línea por error.
- La pista de stock es solo información: una cantidad por encima del Stock se cotiza y se guarda.
  - Reason: el Stock puede quedar negativo según el glosario, y un aviso de cantidad por encima del Stock sería otra capacidad.
- El chequeo de la fila en el teléfono se deja para el flip de GH-496, y la Design capture se informa "not compared".
  - Reason: Phone first se juzga sobre lo que llega a la vendedora, y esta Sheet no llega a nadie antes del flip.
- Una línea rechazada nunca es solo-bajar, y `decreaseOnly` se deriva en cada render.
  - Reason: la vendedora tiene que poder corregir una cantidad rechazada tipeando, y un estado guardado podría quedar desfasado del precio.

## Risks
El flip hereda una disposición de la fila sin chequear en el teléfono; lo mitiga la entrega a cargo del flip que deja escrita quantity-field.md.
Si la precedencia entre rechazada y solo-bajar sale mal, una línea rechazada podría quedar sin forma de corregirse.

## Screens
La tarea toca la UI de la fila de línea de la Sheet de New sale, que no tiene ruta. Las pantallas salen de la etapa de diseño.

## Slices
### new-sale-line-quantity-field
#### Acceptance criteria
- La fila de línea usa `QuantityField`, con un rechazo único después del blur, la marca No price mientras se tipea, y Save y Collect bloqueados ante una cantidad rechazada.
- Una línea sin precio y sin rechazo solo baja, y vuelve a ser editable en un día con precio.
- La pista de stock se lee en la Unit del Product y no muestra nada ante una Unit faltante, distinta o ilegible.
- La fila de línea acorta el nombre, se parte antes de que el nombre desaparezca y conserva el orden nombre, precio, campo. Lo comprueba un test de CSS.
- Existe quantity-field.md y están corregidos `CONTEXT.md` y sale-in-progress.md.
#### Risks
- phone-layout-unchecked-until-flip
- refused-vs-decrease-only-precedence