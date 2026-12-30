## Jobs

- **Cuando** estoy tipeando el nombre de un Customer, para registrarlo (muchas veces en medio de una Sale) o para corregir su ficha, y ya existe alguien con ese nombre, **quiero** ver quién es antes de guardar, para usar ese registro o mantener a sabiendas un Customer aparte, **para que** las Sales, los Payments y el Balance de una misma persona queden juntos. (GH-1790. La parte 1 entrega la respuesta del servidor y la parte 2 el componente del aviso; el job se completa cuando un formulario lo monte.)

# Aviso de mismo nombre

## Qué es

La forma de saber, al dar de alta o editar un **Customer**, qué Customers del mismo **Business** ya tienen ese nombre. Un nombre repetido es información, nunca un rechazo: dos personas distintas pueden llamarse igual, y nada de esto impide guardar un segundo Customer con el mismo nombre (customers.md). El aviso dice que el Business ya tiene un Customer con el nombre que está en el campo, y muestra quién es.

El formulario ya rechaza un **Phone number** repetido, pero no dice nada de un nombre repetido. Como el número es opcional, una persona sin número se puede registrar dos veces sin que quien vende lo note, y lo que compró, pagó y debe queda partido en dos. Hasta que una pantalla monte el aviso, la única defensa es buscar antes de crear.

## Estado

Existen la lectura del servidor (parte 1 de GH-1790) y el componente del aviso con sus textos, que la llama (`SameNameNotice`, `web/src/screens/clientes/SameNameNotice.tsx`). **Todavía ninguna pantalla monta el componente**, así que nada de lo que ve o hace una persona cambió. Un archivo propio en `web/scripts/docs/front-exclude/` lo registra como no montado, y la parte de GH-1790 que lo monte borra ese archivo (D-62e6dc23).

## La lectura

`POST /customers/same-name`, con `{name: string, customer_id: int | null}`. `customer_id` es el Customer que se está editando, o null al dar de alta. Es un POST solo para que el nombre tipeado no quede en la URL ni en el registro de accesos: no escribe ni confirma nada.

Responde 200 con una lista de 0 a 3 elementos: `{id, name, phone_display: string | null, customer_type_id: int | null, last_sale_on: date | null}`.

- **Mismo nombre**: `fold` (`app/shared/names.py`) da textos enteros iguales. No cuentan las mayúsculas, los acentos ni los espacios de más: "Peña" y "Pena" son el mismo nombre. Una parte de un nombre no es una coincidencia, y nunca se usa `name_matches`, que significa "contiene". Los nombres se comparan solo en el servidor.
- **Lista vacía, no un error**: cuando el nombre está en blanco, queda vacío al plegarlo o pasa el límite del nombre de un Customer (60 caracteres, medidos como se guardaría: recortado y con los espacios internos colapsados).
- **Orden**: primero la `last_sale_on` más reciente, al final los Customers sin ninguna Sale, y los empates por id más bajo. De ese orden quedan los primeros 3.
- **Última Sale**: la fecha propia más reciente (`sold_on`) de las Sales registradas del Customer, pagas o no; null cuando no tiene ninguna. Una Sale eliminada no cuenta.
- **Teléfono**: `phone_display`, la misma forma agrupada que ya da el servidor (customers.md), o null sin número. El front nunca agrupa un número.
- **Customer type**: el `customer_type_id` guardado, esté como esté el interruptor Customer types. Ocultarlo es cosa de la pantalla.

### Al editar

- El Customer que se edita nunca aparece en la lista: nadie es su propio homónimo.
- Si el nombre nuevo se pliega igual que el guardado, la lista es vacía, aunque otro Customer tenga ese nombre. Solo se informa un nombre al que de verdad se está cambiando.
- Un `customer_id` desconocido o de otro Business responde el mismo 404. Se chequea primero, así que también vale con un nombre en blanco o demasiado largo.

### Privacidad

- Las dos lecturas filtran por el Business de la Session. Un Customer de otro Business con el mismo nombre nunca aparece, y nada revela que existe.
- El nombre tipeado viaja solo en el cuerpo del pedido. Ningún error ni registro repite un nombre ni un número, tampoco el rechazo de un pedido mal formado. El front tampoco lo pone en una URL, la consola ni el almacenamiento del dispositivo.

### Costo

Una lectura de los Customers del Business y una de Sales limitada a los ids que coinciden. Nunca una lectura por Customer.

## El componente del aviso

### Qué recibe

- El nombre que está ahora en el campo.
- El id del Customer que se edita, o null cuando se registra uno nuevo.
- Una acción opcional: un tipo (`use` u `open`) y un callback que recibe la coincidencia tocada.

### Cuándo lee

- Un nombre que ya estaba en el campo al abrir se lee enseguida. Mientras se tipea, se lee después de una pausa corta, de unos 250 ms.
- Un nombre en blanco, o de solo espacios, no manda ningún pedido.
- Se muestra solo la respuesta del nombre exacto que está en el campo y del Customer que se edita. Desde la primera tecla hasta que llega esa respuesta no se muestra nada, nunca la respuesta del nombre anterior. El front nunca normaliza ni compara los nombres de dos Customers.
- Una lectura que falla no muestra ni aviso ni error, y nunca frena ni desactiva Save. El Offline notice de la app conserva su propio comportamiento.
- Su clave de consulta queda fuera del prefijo `customers`: Save invalida ese prefijo antes de que se cierre el formulario, y una nueva lectura encontraría al Customer recién creado.

### Qué se ve

- Sin coincidencias no hay aviso.
- Con 1 a 3 coincidencias se ve el aviso de atención (`AvisoAmbar`), con el título "A customer with this name already exists." y una fila por coincidencia, en el orden recibido.
- Cada fila lleva el nombre, el teléfono y la última Sale:
  - el teléfono es el `phone_display` del servidor tal como viene, o "no phone";
  - la última Sale es "last sale dd/mm", sin año, o "no sales yet".
- Con una acción, la fila entera es un solo botón que termina en "Use" u "Open". Su nombre accesible es "Use {name}, {phone}, {lastSale}" u "Open {name}, {phone}, {lastSale}".
- Sin acción, la fila es texto común.
- Las filas miden al menos 44 px de alto, un nombre largo se trunca, la pulsación tiene un estado visible y el ícono es decorativo.
- El aviso se anuncia sin interrumpir, en una región de estado que está siempre montada. El foco nunca se mueve.

### Reglas para la pantalla que lo monte

- El aviso no se muestra desde que se envía un Save hasta que se cierra el formulario; puede volver si el Save se rechaza. El componente no recibe ninguna señal de Save: la parte que lo monta cumple esta regla y la prueba.
- Usar una coincidencia pasa por la salida que ya tiene la pantalla, con `id`, `name` y `customer_type_id`. El aviso no agrega un segundo control de cambios sin guardar.

## Fuera de alcance

- Rechazar o frenar un nombre repetido.
- Unir Customers que ya están duplicados.
- Avisar por un nombre parecido o por una parte del nombre: para eso está la búsqueda (customers.md, customer-search.md).

## Métricas

### La lectura

- **M1. Solo homónimos de este Business**: en los tests, los nombres que difieren solo en mayúsculas, acentos o espacios coinciden, una parte del nombre no coincide, y un Customer de otro Business con el mismo nombre aparece 0 veces.
- **M2. Alcanza para distinguirlos**: cada coincidencia lleva el nombre, el teléfono si hay, la fecha de la última Sale si hay y el Customer type. Nunca hay más de 3, en el orden definido.
- **M3. Al editar, solo un nombre nuevo**: el Customer editado aparece 0 veces, un nombre sin cambios da una lista vacía y los dos casos de 404 responden igual.
- **M4. Nada cambia**: la lectura no escribe ninguna fila, ninguna pantalla la llama en la parte 1, y el nombre tipeado aparece 0 veces en URLs, errores y registros.

### El aviso montado

Se juzgan sobre el aviso completo, ya montado. La app no registra ningún uso del aviso.

1. Con el aviso solo, sin salir del formulario, quien vende puede juzgar si es la misma persona, por el teléfono y la fecha de la última Sale; lo que falta se dice en palabras.
2. Cuando es la misma persona, un toque en la fila lleva a ese Customer donde la pantalla ofrece "Use" u "Open", y no se crea un segundo registro.
3. Cuando es otra persona, o la lectura falla, guardar funciona igual que sin el aviso: ningún toque, espera ni error de más.
4. El aviso nunca habla de un nombre distinto del que está en el campo.
