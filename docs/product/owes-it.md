## Jobs

**Cuando** entrego un pedido a alguien que va a pagar después y la venta todavía no tiene Customer, **quiero** elegir "Owes it" y que me digan cómo agregar el Customer, **para** registrar la deuda sin empezar la venta de nuevo. (GH-1784: apareció el primer día de uso real. Sin Customer la opción no estaba, y la vendedora concluyó que una venta no se puede dejar debiendo.)

## Qué es

**"Owes it"** es la opción de "How they pay", en la Collect Sheet de New sale, que guarda la venta sin pago y deja la deuda en el Customer. Se ofrece siempre, haya o no un Customer. Si falta, la pantalla lo dice y ofrece elegirlo ahí mismo.

Mostrar y explicar le gana a esconder (decisión del dueño, 2026-12-22).

Este archivo gobierna cuándo se ofrece "Owes it", qué pasa sin Customer y cómo se vuelve a Collect. Si `sale-in-progress.md` o `new-sale-register.md` dicen otra cosa sobre esos puntos, vale lo de acá. El resto de Collect sigue en esos archivos.

## Reglas

### Cuándo se ofrece

- "Owes it" está siempre en la lista, última, después de los Payment methods, en el teléfono y en la computadora.
- Nunca lleva la marca "no longer available", tampoco cuando está elegida y no hay Customer.
- Con la lista de Payment methods vacía o sin poder leerse, "Owes it" se ofrece igual y debajo del campo se muestra la línea existente que lo explica, haya o no un Customer.
- Record payment nunca ofrece "Owes it".

### Elegida sin Customer

- Apenas se elige, debajo del campo aparece "Owing needs a customer. Pick one, or choose how they pay.", con el Attention icon y la acción "Choose a customer". No hace falta tocar Collect para verla.
- Tocar Collect así no manda ningún pedido: la línea sigue y el foco va al campo.
- La línea se va al elegir un Payment method o cuando la venta tiene Customer.
- Si después se saca el Customer con "Owes it" elegida, la elección se conserva y Collect vuelve a mostrar la línea y la acción.
- La acción nunca guarda la venta ni pregunta "Discard the sale?". Para guardar hay que tocar Collect.

### Ir a elegir el Customer y volver

- Se conservan "Owes it", todas las líneas, la fecha, el envío y la nota. Los precios siguen al Customer nuevo con las reglas de siempre.
- Es la única forma de cambiar el Customer que empieza dentro de Collect; la fila del Customer sigue siendo de solo lectura.
- Volver es una apertura nueva de Collect: la fecha y el total de referencia se toman otra vez, salvo al volver sin total en el teléfono (ver abajo). Lo escrito en Received no se conserva; nunca se guarda y con "Owes it" no se ve.
- Collect se reabre cuando se conoce el total, con la excepción del teléfono de abajo. Mientras carga el Customer type se ve New sale con su marca de carga.
- En el teléfono, si no hay total porque una línea no tiene precio en la fecha o el envío se rechaza, Collect se reabre igual, sin total, con "Owes it" elegida y la fecha y el envío editables, también si además falló la lectura del Customer type: se ven el nombre del Customer y qué hay que corregir. Conserva la fecha y el total de referencia de antes del recorrido hasta que haya un total nuevo, y tocar Collect así no manda ningún pedido.
- Si solo la lectura del Customer type, u otra que se puede reintentar, impide el total, la vendedora queda en New sale con el aviso existente y "Owes it" elegida, y Collect no se reabre solo.
- Si la vendedora hace otra cosa en la venta, la reapertura pendiente se descarta: Collect nunca aparece de sorpresa.
- Cruzar el ancho de computadora cierra lo apilado, como siempre. La vendedora queda en la venta con "Owes it" elegida y Collect no se reabre solo.

### En el teléfono

- La acción abre la Customer search. Si no puede abrirse encima de Collect sin un patrón nuevo, Collect se cierra, se abre la búsqueda y Collect se reabre al terminar.
- Al elegir o crear un Customer se vuelve a Collect con "Owes it" elegida y ese Customer a la vista.
- Salir de la búsqueda con Close, con volver atrás o con "No customer" también vuelve a Collect, con "Owes it" y la línea.

### En la computadora

- La acción cierra Collect y pone el foco en el campo de Customer de la caja.
- Al elegir o crear un Customer, Collect se reabre con "Owes it" elegida.
- Dejar el campo sin elegir, o elegir "No customer", no reabre Collect; "Owes it" sigue elegida.
- Abrir Create customer desde el campo no cuenta como dejarlo. Si se guarda, se reabre Collect en lugar de ir a la Products search. Si se cierra sin guardar, el foco vuelve al campo y la reapertura sigue pendiente.

### Qué guarda

- Una venta con "Owes it" no crea ningún Payment y suma al Balance del Customer.
- Cuenta en Sales y en Profit en su fecha, y no mueve Cash ni Money in.
- Received y Change no se muestran, y el texto del botón Collect no cambia.

## En pantalla

- El dibujo `NuevaVentaCobrar` ya ofrece dejar debiendo sin Customer.
- La acción junto a la línea y el recorrido en la computadora no tienen dibujo aprobado: quedan `unverified` hasta que el dueño los vea en el PR.

## Textos

- "Owes it", "Owing needs a customer. Pick one, or choose how they pay." y "Choose a customer". Los tres ya existían; el último es el nombre de la Customer search y ahora también el de la acción.

## Fuera de esta capacidad

- Cómo se busca o se crea un Customer.
- Un pago parcial al guardar la venta.
- Record payment, los Payment methods y las Pricing rules.
- Un diseño nuevo para la computadora.

## Métricas

- "Owes it" en la lista con y sin Customer, en los dos anchos: 100 % en los tests (criterio 1).
- Datos que hay que volver a cargar después de elegir el Customer: 0. En el e2e de teléfono, la deuda se ve en el Customer (criterio 2).
- Pedidos enviados por Collect con "Owes it" y sin Customer: 0 (criterio 3).
