## Jobs

- Cuando uno de mis Products no se vende por peso, quiero decir por qué se vende, para poder ponerle precio, cargarle stock y venderlo en esa Unit.

# Unit de un Product

El vendedor elige en qué **Unit** se vende un Product desde el formulario "Edit product", y la ve en la página del Product. Mientras el Product no tenga Product history, la puede cambiar. Después queda bloqueada, y la pantalla dice por qué.

Este archivo define la elección de la Unit en pantalla. Las reglas del servidor sobre cantidades y decimales están en `quantity.md`, y el resto de la página del Product en `varieties.md`. Si alguno de esos archivos o el glosario todavía dice que ninguna pantalla deja elegir la Unit, o nombra el lápiz "Edit name", vale lo que dice este.

## Las siete Units

| Clave | Nombre en pantalla | Abreviatura | Decimales |
|---|---|---|---|
| `unit` | Unit | u | 0 |
| `gram` | Gram | g | 2 |
| `kilogram` | Kilogram | kg | 2 |
| `liter` | Liter | l | 2 |
| `milliliter` | Milliliter | ml | 0 |
| `meter` | Meter | m | 2 |
| `centimeter` | Centimeter | cm | 0 |

Es un conjunto fijo (`UNITS`): el vendedor no agrega ni renombra Units.

## Formulario "Edit product"

- Se abre con el lápiz de la página del Product. El lápiz y el formulario se llaman "Edit product", y hay un solo botón para guardar, "Save".
- Tiene dos campos: Name y, debajo, "Sold by", una opción única entre las siete Units, con la actual marcada.
- Las opciones se dibujan con el control segmentado compartido (`SegmentedChoice`). Pasan a otra línea cuando no entran, con 8px de separación y un área táctil de al menos 44x44.
- "Save" manda `name`, y manda `unit` solo si cambió.
- Una Unit elegida y sin guardar cuenta como cambio sin guardar al salir.
- La Unit actual y su bloqueo se leen una sola vez, al abrir el formulario: una lectura posterior no cambia las opciones mientras está abierto.
- Si la Unit que llega falta o no es una de las siete, no se marca ninguna opción. Nunca se supone `gram`. El nombre se puede guardar igual, y elegir cualquier Unit cuenta como un cambio.

### Precios ya guardados

Si la Unit elegida es distinta de la actual y el Product tiene algún Price entry, de cualquier fecha, debajo del campo se lee "Saved prices keep their amounts, now per {abbr}.", con la abreviatura de la Unit elegida. Los montos no se convierten. La línea desaparece si se vuelve a elegir la Unit actual. Con una Unit actual desconocida, la línea aparece al elegir cualquiera.

### Unit bloqueada

Cuando `unit_locked` es verdadero, el Product ya tiene Product history: alguna línea de Sale, algún Stock entry o alguna línea de Stock withdrawal. Entonces no hay opciones: se ve el nombre de la Unit y "Can't change: this Product already has sales, stock or withdrawals.". Si además la Unit es desconocida, se ve solo el motivo. El nombre del Product se puede seguir editando y guardando.

## Rechazos

Los rechazos de la Unit se muestran debajo de "Sold by":

| Rechazo del servidor | Texto |
|---|---|
| `product.unit_locked` | Cannot change: this product already has sales, stock or withdrawals. |
| `quantity.too_many_decimals` con `field` = `bulk_minimum` | A saved bulk minimum has too many decimals for this unit. Pick another unit. |
| `quantity.too_many_decimals` con `field` = `low_stock_threshold` | Warn when below has too many decimals for this unit. Pick another unit. |
| `quantity.too_many_decimals` sin `field` o con otro | El texto genérico de rechazo |

- El servidor revisa todos los Price entries, también los pasados.
- Un cambio rechazado no guarda nada, tampoco el nombre que iba con él.
- El formulario queda abierto con lo que se escribió y se eligió. El rechazo se va al volver a guardar.
- Si el rechazo es `product.unit_locked`, el Product queda marcado como desactualizado, pero no se vuelve a leer en el momento. El estado bloqueado se ve al abrir el formulario después de que la página lo haya leído de nuevo, por ejemplo al salir de ella y volver.
- Los rechazos del nombre siguen debajo de Name.

## Página del Product

Debajo del nombre y arriba del bloque de estado se lee "Sold by: {unitName}", como texto que no se toca. También se ve en un Product archivado, que no tiene lápiz ni formulario. Si la Unit falta o no es una de las siete, la línea no se dibuja.

![La página de un Product en el teléfono](../assets/screens/VariedadDetalle.webp)

![La página de un Archived product en el teléfono](../assets/screens/VariedadArchivada.webp)

## Después de guardar

El formulario se cierra y se ve "Product saved". Un cambio de Unit actualiza los datos de Products y los de stock (`invalidateProductUnit` invalida `varieties` y `stock`), para que la página del Product y sus cifras de stock no sigan mostrando la Unit anterior. Guardar solo el nombre actualiza lo mismo que antes.

## Métricas

Criterios de éxito, que se comprueban con las pruebas:

1. En el teléfono, un Product sin Product history se cambia a "Unit", se le pone precio, se le carga stock, se registra una Sale de 3 y en el detalle de la Sale se lee "3 u".
2. Un Product bloqueado muestra su Unit y el motivo, y no ofrece elegir.
3. Un cambio rechazado dice por qué debajo de "Sold by" y conserva lo escrito y lo elegido.

## Límites conocidos

- La Unit no se elige al crear un Product, ni en New product ni en Onboarding, y no hay una Unit por defecto que el vendedor pueda configurar.
- El formulario de precio sigue diciendo "Price per gram" y "Minimum in grams". New sale también habla de gramos. Los textos de stock, Home y Analysis tampoco cambian con esta parte.
- El nombre de la Unit es "Kilogram", pero otros textos pueden seguir diciendo "kilo" o "kilos".
- El rechazo por un Bulk minimum guardado no dice qué precio lo causa, y con Bulk price desactivado ese mínimo no se ve en la lista de precios.
- El Mobile check recorre solo el formulario con la Unit bloqueada. El área táctil de las siete opciones la mide el e2e del teléfono.
