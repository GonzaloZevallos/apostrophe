## Jobs

- When I set a Product's price from my phone and I charge less per unit at more than one quantity, I want to enter each minimum with its price in one place, so that the app applies the right price to bigger sales and I never price from memory.

## Qué es

El bloque que muestra y edita los Bulk steps de un Product: cada escalón es un mínimo con su precio, en una sola línea. En el código es `BulkStepRows` (`web/src/screens/varieties/BulkStepRows.tsx`).

**Todavía ninguna pantalla lo muestra.** Una parte posterior de GH-1762 lo monta en el formulario de precio. Hasta entonces una Price entry sigue teniendo como máximo un Bulk price con su Bulk minimum, y ninguna Sale se cotiza por escalones. Este archivo define solo las filas, no cómo se cotiza con ellas.

Los escalones son opcionales: a quien tiene un solo precio mayorista, o ninguno, nunca se le piden más.

## El bloque

- Es un grupo con la etiqueta visible "Bulk price" y, debajo, la ayuda "Optional · the highest step reached applies".
- Muestra exactamente las filas que recibe, en ese orden. Nunca valida, ordena, recorta ni agrega una fila.
- Admite de cero a cinco filas. Con cinco, "Add a step" no está. Sin ninguna, se ven solo la etiqueta, la ayuda y "Add a step".
- Quien lo monta actualiza las filas en el momento, dentro del aviso de agregar o quitar, o ignora el toque.

## La línea de un escalón

En este orden: número de escalón, mínimo con la abreviatura de la Unit del Product, flecha `→`, precio con el símbolo del Money format del Business adelante, y el botón de quitar. Todas las filas tienen botón de quitar, también cuando hay una sola.

- Los mínimos y los precios van alineados a la derecha, en Tabular figures. No se promete que los dígitos coincidan por valor posicional: un "1,5" sobre un "10" no coincide, y está aceptado.
- Una fila vacía no muestra ningún texto de ejemplo: podría tomarse por un valor real o sugerir cómo vende el Business.
- Con una Unit desconocida no se muestra ninguna abreviatura ni se supone una.

## Lo que se tipea

- El mínimo llega tal como se tipeó y nunca se reescribe. Su teclado sigue a la Unit del Product.
- El precio llega tal como se tipeó. La única excepción es la reescritura de siempre de un monto legible al salir del campo, cuando el Business usa decimales ("11.5" pasa a "11,50"); llega como un cambio común de esa fila. Su teclado sigue al Money format.

## Nombres accesibles

- Mínimo: "Minimum of step N, in {unit plural}"; sin Unit, "Minimum of step N".
- Precio: "Price of step N".
- Quitar: "Remove step N".
- Agregar: "Add a step".

La flecha, el símbolo y la abreviatura de la Unit no se leen en voz alta.

## Desactivado

- Todo sigue a la vista, con sus valores.
- Se atenúan cada campo junto con su símbolo o su Unit, cada botón de quitar y "Add a step", ninguno dos veces. La etiqueta, la ayuda, los números y las flechas no cambian.
- No avisa ningún cambio, tampoco el de la reescritura del precio al salir del campo.

## Ancho angosto

- A 246 px (el caso de texto al 130 %) cada escalón queda en una sola línea, nada se desplaza de costado y cada campo y cada botón mide como mínimo 44x44 px. La línea nunca se parte ni pierde un elemento.
- A 246 px cada campo muestra al menos dos dígitos enteros junto a su símbolo o su Unit, también con "kg", "cm" y un símbolo común de cuatro caracteres como "CLP$". Un valor más largo se desplaza dentro de su campo.
- A 320 px, "100" g y "12.000" entran enteros.
- **Límite conocido (decisión del dueño, #1778, Decision 1):** con un símbolo tan ancho como "WWWW" puede verse alrededor de un dígito, y quien vende se desplaza dentro del campo. Menos de un dígito no está aceptado y se informa. El tamaño de los controles, la línea única y la ausencia de desplazamiento de costado valen para todo símbolo.

No hay dibujo de este bloque: el dueño aprobó la fila tal como está descripta ("Design 1: B" en #1762). Toda diferencia visible con ella la decide el dueño.

## Lo que falta

- Los mensajes de rechazo de una fila y adónde va el foco después de agregar o quitar llegan en la parte siguiente. Hoy el bloque no mueve el foco.
- La parte que lo monte en el formulario resuelve qué se ve después de quitar el único escalón y si el formulario abre con un primer escalón vacío. El bloque nunca agrega una fila por su cuenta.

## Métricas

Se juzgan sobre el bloque, con sus tests de componente y la evidencia de ancho (`docs/evidence/GH-1773-bulk-step-rows.md`):

1. A 246 px, cada escalón en una línea, sin desplazamiento de costado y con al menos dos dígitos enteros por campo, salvo el límite conocido; a 320 px, "100" g y "12.000" enteros.
2. Cualquier escalón, también el único, se agrega, cambia o quita con controles de al menos 44x44 px, y se conservan el orden y lo tipeado, salvo la reescritura de siempre del precio.
3. Se lee bien con el símbolo, los decimales y la Unit de cualquier Business, y no supone ninguna Unit cuando no se conoce.
4. Un lector de pantalla distingue cada campo y cada botón de quitar por su número de escalón, y cada mínimo por su Unit cuando se conoce.
