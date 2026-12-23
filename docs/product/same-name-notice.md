# Same-name notice

## Jobs

- Cuando estoy tipeando el nombre de un Customer, para registrarlo (muchas veces en medio de una Sale) o para corregir su ficha, y mi Business ya tiene un Customer con ese nombre, quiero ver quién es antes de guardar, para ir a esa persona o mantener a sabiendas un Customer aparte, y que cada Sale y cada deuda quede en la persona correcta.

## Estado

El aviso existe como componente (`SameNameNotice`, `web/src/screens/clientes/SameNameNotice.tsx`) y **todavía ninguna pantalla lo monta**: en la app no se ve nada nuevo. `web/scripts/docs/front-exclude.json` lo registra como no montado, y la parte de GH-1790 que lo monte saca esa entrada (D-62e6dc23).

## Qué es

Un aviso que dice que el Business ya tiene un Customer con el nombre que está en el campo, y muestra quién es. Informa y nunca prohíbe: a un Customer lo identifica su propio registro, no su nombre, y dos personas reales pueden llamarse igual. Un nombre repetido nunca es un rechazo.

## Qué recibe

- El nombre que está ahora en el campo.
- El id del Customer que se edita, o null cuando se registra uno nuevo.
- Una acción opcional: un tipo (`use` u `open`) y un callback que recibe la coincidencia tocada.

## Cuándo lee

- Un nombre que ya estaba en el campo al abrir se lee enseguida. Mientras se tipea, se lee después de una pausa corta, de unos 250 ms.
- Un nombre en blanco, o de solo espacios, no manda ningún pedido.
- Se muestra solo la respuesta del nombre exacto que está en el campo y del Customer que se edita. Desde la primera tecla hasta que llega esa respuesta no se muestra nada, nunca la respuesta del nombre anterior.
- Una lectura que falla no muestra ni aviso ni error, y nunca frena ni desactiva Save. El Offline notice de la app conserva su propio comportamiento.

## La lectura

`POST /customers/same-name`, con el cuerpo `{name, customer_id}`. Responde entre 0 y 3 coincidencias ya ordenadas, cada una con `id`, `name`, `phone_display`, `customer_type_id` y `last_sale_on`. El lado del servidor se construye en otra parte de GH-1790.

- Los nombres se comparan solo en el servidor, por igualdad del texto entero según `fold` (`app/shared/names.py`). El front nunca normaliza ni compara los nombres de dos Customers.
- Toda lectura se filtra por el Business de la Session.
- El nombre tipeado viaja solo en el cuerpo del pedido, nunca en una URL, un mensaje de error, un log, la consola ni el almacenamiento del dispositivo.
- Su clave de consulta queda fuera del prefijo `customers`: Save invalida ese prefijo antes de que se cierre el formulario, y una nueva lectura encontraría al Customer recién creado.

## Qué se ve

- Sin coincidencias no hay aviso.
- Con 1 a 3 coincidencias se ve el aviso de atención (`AvisoAmbar`), con el título "A customer with this name already exists." y una fila por coincidencia, en el orden recibido.
- Cada fila lleva el nombre, el teléfono y la última Sale:
  - el teléfono es el `phone_display` del servidor tal como viene, o "no phone"; el front nunca agrupa un número;
  - la última Sale es "last sale dd/mm", sin año, o "no sales yet".
- Con una acción, la fila entera es un solo botón que termina en "Use" u "Open". Su nombre accesible es "Use {name}, {phone}, {lastSale}" u "Open {name}, {phone}, {lastSale}".
- Sin acción, la fila es texto común.
- Las filas miden al menos 44 px de alto, un nombre largo se trunca, la pulsación tiene un estado visible y el ícono es decorativo.
- El aviso se anuncia sin interrumpir, en una región de estado que está siempre montada. El foco nunca se mueve.

## Reglas para la pantalla que lo monte

- El aviso no se muestra desde que se envía un Save hasta que se cierra el formulario; puede volver si el Save se rechaza. El componente no recibe ninguna señal de Save: la parte que lo monta cumple esta regla y la prueba.
- Usar una coincidencia pasa por la salida que ya tiene la pantalla, con `id`, `name` y `customer_type_id`. El aviso no agrega un segundo control de cambios sin guardar.

## Métricas

Se juzgan sobre el aviso completo, ya montado. La app no registra ningún uso del aviso.

1. Con el aviso solo, sin salir del formulario, quien vende puede juzgar si es la misma persona, por el teléfono y la fecha de la última Sale; lo que falta se dice en palabras.
2. Cuando es la misma persona, un toque en la fila lleva a ese Customer donde la pantalla ofrece "Use" u "Open", y no se crea un segundo registro.
3. Cuando es otra persona, o la lectura falla, guardar funciona igual que sin el aviso: ningún toque, espera ni error de más.
4. El aviso nunca habla de un nombre distinto del que está en el campo.
