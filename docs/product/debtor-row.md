## Jobs

- **Cuando** recorro mis Customers en la computadora y algunos me deben, **quiero** que la fila de cada deudor me diga de un vistazo quién es, cuánto me debe y desde cuándo, con "Collect" al lado de ese monto, **para poder** registrar el Payment de la persona correcta sin releer la fila.

# Fila de deudor en la computadora

Cómo se ubica y se lee, a 900 px de ancho o más, la fila de un Customer que debe en Customers. Sirve al job del Brief de saber quién me debe qué y desde cuándo.

Quien vende ya podía cobrar desde la fila. El costo era leerla: era alta, y el nombre competía con el monto y con el botón. Esta definición cambia solo la disposición, con el diseño que eligió el dueño en #2345 (Design 1: A). La computadora sigue siendo secundaria (**Phone first**), y esto no justifica otro pulido en ella.

Qué datos muestra cada lista de Customers, su orden y sus estados se definen en [customers.md](customers.md). El **Balance** y el **Owing since** se definen en [payments.md](payments.md).

## Dónde vale

En toda lista de Customers que dibuja la fila de un deudor, solo en la computadora:

- "All";
- "Owed to you";
- los resultados de búsqueda;
- la lista plana que se ve cuando falla la lectura de deudores.

Cada lista conserva los datos que ya mostraba. "Owed to you" sigue sin Phone number ni marca VIP.

No vale para el celular, para las filas de deudor de Home ni para las filas de quien no debe o tiene un **Credit**.

## Qué se ve

- **Arriba, el nombre**, con la marca VIP y el Phone number donde esa lista ya los mostraba.
- **Debajo, el monto**, alineado con el borde izquierdo del nombre, y bajo el monto "owes you since dd/mm".
- **"Collect"**, el botón completo, con su ícono y su palabra, en la línea del monto y con la misma línea de base de texto.
- **El círculo de iniciales**, en su propia columna y arriba, con el mismo borde izquierdo que en todas las demás filas.
- La fila es más baja que la anterior a este diseño y más alta que la de un Customer que no debe.

### Cuando falta ancho

En este orden de prioridad:

1. El monto se ve siempre entero y en una sola línea: nunca se corta, se acorta ni queda tapado.
2. "Collect" sigue siendo el botón completo, en la línea del monto.
3. "owes you since dd/mm" puede pasar a otra línea debajo del monto, sin cortar nunca la fecha. Con montos comunes queda en una sola línea.
4. El nombre es el único texto que termina en puntos suspensivos; la marca VIP queda entera a su lado. Nunca empuja al monto ni al botón, tampoco en el panel angosto de la lista a 1024 px.

Nada se superpone ni se sale de los bordes de la lista. Si un monto real no entra al lado de "Collect", el caso va al dueño como un desvío del diseño elegido: no se improvisa otra disposición.

## Comportamiento

- Un click en cualquier parte de la fila, salvo "Collect", abre la ficha del Customer. Eso incluye el círculo de iniciales, el nombre, el monto, "owes you since dd/mm" y el espacio vacío.
- "Collect" abre Record payment con ese Customer ya elegido.
- Son dos links separados. Con el teclado se llega primero a la fila y después a "Collect".
- Mientras se presiona la fila, "Collect" sigue a la vista: la fila presionada nunca lo tapa.
- Cada deudor tiene exactamente un link "Collect from {name}", siempre visible. La fila no se desliza ni lleva chevron.

## En el código

- `web/src/screens/clientes/ClienteFila.tsx` marca la fila de un deudor con la clase `lista-clientes__item--debe`. El link de la fila y el de "Collect" son hermanos.
- Las reglas están en `web/src/styles/app.css`, dentro de `@media (min-width: 900px)` y bajo esa clase, con el espaciado solo en tokens de diseño.
- La fila es una grilla de tres columnas y dos renglones, y su link toma esas mismas columnas y renglones con `subgrid`. Así el monto, que está dentro del link, y el botón, que está afuera, comparten renglón y línea de base.
- El botón nunca se superpone al link con un ancho reservado: los dos ocupan su lugar en la misma grilla.

## Excepción del dueño

La fila crece por "Collect" y su monto se alinea con el nombre, no con el borde derecho. Las dos cosas se apartan de la regla 5 de la **Visual bar** ("Rows line up") y valen solo para las filas de deudor de Customers en la computadora. La excepción, con su fecha, está registrada en [customers.md](customers.md). Esa fecha se dedujo del registro de la tarea GH-2345, porque no se pudo leer la respuesta del dueño en el issue.

## Métricas

Criterios de éxito, a 900 px o más y solo en Customers:

1. **Se lee como un solo bloque.** El nombre va arriba, y el monto y "owes you since dd/mm" debajo, sobre el mismo borde izquierdo.
2. **"Collect" pertenece al monto.** Comparte su línea y su línea de base, no se superpone a nada y hay exactamente uno por deudor.
3. **La lista es más compacta y nada más se mueve.** La fila es más baja que antes y más alta que la de quien no debe. Las filas sin deuda, las de Credit, Home y el celular se ven igual que antes.

Cómo se miden:

- **En el navegador** (`web/e2e/clientesCobrar.spec.ts`), a 900 y 1024 px, en "All", con un nombre de 60 caracteres, una deuda de nueve dígitos y un Customer que no debe:
  - el borde izquierdo del monto es el del nombre;
  - las líneas de base del monto y de "Collect" difieren en 1 px como máximo;
  - "Collect" no se superpone al monto ni a "owes you since";
  - el monto no puede pasar a otra línea, y ni él ni "owes you since" se cortan;
  - el nombre termina en puntos suspensivos;
  - el círculo de iniciales tiene el mismo borde izquierdo en las dos filas;
  - la fila del deudor es más alta que la otra;
  - "Collect" mide al menos 44 px de alto y no toca el borde inferior de la fila;
  - el contenido y el botón quedan dentro de los bordes de la lista;
  - con la fila presionada, "Collect" sigue encima;
  - un click en el nombre, en el monto o en el espacio vacío abre la ficha, y uno en "Collect" abre Record payment.
- **En los tests de pantalla** de `Clientes` y `TeDeben`, en la computadora: un solo link visible "Collect from {name}" por deudor y ninguna fila que se deslice; en `Clientes`, además, las filas sin deuda sin cambios.
- **La altura** antes y después, a 900 y 1024 px, la informa la entrega; ningún test la compara con la anterior. No hay otro número objetivo que ser más baja que antes y más alta que la de quien no debe.
- **A ojo**, a 900, 1024, 1280 y 1440 px, en claro y oscuro, con un nombre largo, un monto grande y contenido vacío y cargando.

## Fuera de alcance

- La disposición del celular.
- Las filas de deudor de Home y el control del **Reminder**.
- Acciones, cifras, pasos o textos nuevos.
- El orden de las listas y el cálculo del Balance y del Owing since.
- Agregar el Phone number o la marca VIP a una lista que no los mostraba.
