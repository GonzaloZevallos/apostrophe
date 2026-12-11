---
status: draft
---
## Goal
Le da al front las piezas compartidas con las que las partes posteriores de GH-390 le muestran Units al vendedor:
- una línea que escribe un total de varias Units, una cifra por Unit y sin sumar nunca Units distintas;
- los dos textos de rechazo que dicen qué decimales admite una Unit;
- un chequeo cruzado que impide que una Unit de la API llegue sin sus palabras.

Es solo front, es una continuación de #1337 y no está conectado a ninguna pantalla.

## Acceptance criteria
- Con 1,5 kg y 3 u, `formatQuantityByUnit` da "1,5 kg · 3 u", y da la misma línea si se agrega una entrada en cero.
- Con la lista invertida, `formatQuantityByUnit` da "3 u · 1,5 kg": conserva el orden de quien llama y nunca junta entradas.
- Con -0,5 kg y 3 u, `formatQuantityByUnit` da "-0,5 kg · 3 u".
- Una lista vacía da un string vacío, y una lista solo de ceros también.
- Cada cifra de la línea se escribe con `formatQuantity`, con su conversión de cantidades de la API, y no con otro formateador.
- El rechazo para una Unit de 0 decimales dice "{Plural} take whole numbers only.", con mayúscula inicial.
- El rechazo para una Unit de 2 decimales dice "{Plural} allow up to 2 decimals.", y para una de 1 decimal dice "{Plural} allow up to 1 decimal.".
- Los templates de rechazo viven solo en `web/src/copy/units.ts`. El plural guardado en `UNIT_TEXT` no cambia.
- Con listas armadas en el test, la función de comparación del chequeo cruzado falla en estos casos y nombra la clave y la lista:
  - a cualquiera de las tres listas (Fixed set de Unit, enum del OpenAPI versionado, `copy/units.ts`) le falta una clave;
  - una clave está de más en una sola lista.
- El chequeo cruzado falla si a una Unit le falta el nombre, el plural, la abreviatura o una palabra que necesita un template de rechazo.
- Con las listas reales del repositorio, el chequeo cruzado pasa.
- Ninguna pantalla cambia, y los módulos nuevos están en `web/scripts/docs/front-exclude.json`.

## Out of scope
- Conectar la línea o los textos de rechazo a cualquier pantalla.
- Elegir qué pantalla muestra la línea primero, o qué muestra cuando la línea está vacía.
- Fijar el orden de las Units en el origen.
- Reemplazar la clave neutra planificada para el rechazo en los campos de la Stock entry y del Low-stock threshold.
- Cualquier cambio de backend o de API.

## Decisions
- La línea conserva el orden de la lista que recibe y nunca junta entradas.
  - Reason: agrupar y ordenar es trabajo de `QuantityByUnit` en la fuente. Si el formateador ordenara por su cuenta, dos pantallas podrían mostrar el mismo total en órdenes distintos.
- Solo se descartan los ceros exactos. Un negativo se muestra con su signo, y una línea vacía es un string vacío, nunca "0".
  - Reason: el Stock bajo cero se muestra y nunca se oculta, y qué mostrar en lugar de una línea vacía lo decide cada pantalla.
- Con 1 decimal el rechazo dice "allow up to 1 decimal", en singular, y esa forma vive en el Copy module.
  - Reason: ADR-0056 deja a cada Unit entre 0 y 2 decimales, así que 1 es un valor válido, y un rechazo con mala gramática es un defecto que el vendedor vería.
- La mayúscula del comienzo de la oración la pone el template del Copy module. Si hace falta un helper, vive en `copy/units.ts`.
  - Reason: el plural guardado se conserva y una traducción futura decide sus propias mayúsculas. Ni las pantallas ni el formateador cambian mayúsculas.
- El chequeo cruzado falla en las dos direcciones y considera completa una Unit solo si tiene todas sus palabras. Es una función pura que se prueba con listas armadas en el test.
  - Reason: así ninguna Unit llega al vendedor con la mitad de sus palabras, y los casos de falla se pueden probar sin romper el repositorio.
- La línea recibe la forma `{unit, quantity}` de la API.
  - Reason: es la forma de `total_by_unit` y `total_quantity_by_unit`, que son los únicos totales por Unit que existen.

## Risks
Interpolar un plural con mayúscula inicial puede pedir un helper en `copy/units.ts`. Ese helper debe quedarse en el Copy module y no repetirse en otro lado.
Las pantallas de stock tienen planificada una clave neutra para el rechazo, que puede convivir con estos templates hasta que una parte decida cuál usar.

## Screens
none

## Slices
### units-line-and-refusal-texts
#### Acceptance criteria
- `formatQuantityByUnit` da "1,5 kg · 3 u", conserva el orden de quien llama, descarta solo los ceros exactos, muestra los negativos con su signo y da "" para una lista vacía o solo de ceros.
- Los templates de rechazo de `copy/units.ts` dan "take whole numbers only." para 0 decimales, "allow up to 2 decimals." para 2 y "allow up to 1 decimal." para 1, con mayúscula inicial.
- El chequeo cruzado del Fixed set de Unit, el enum del OpenAPI y `copy/units.ts` falla en las dos direcciones y ante una Unit incompleta, y nombra la clave y la lista. Con las listas reales pasa.
- Los módulos nuevos están en `front-exclude.json` y ninguna pantalla cambia.
#### Risks
- none
