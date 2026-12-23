## Jobs

- **Cuando** estoy registrando a un Customer, muchas veces en medio de una Sale, y ya existe alguien con ese nombre, **quiero** ver quién es y usar ese registro, **para que** las Sales, los Payments y el Balance de una misma persona queden juntos. (GH-1790. La parte 1 entrega solo la respuesta del servidor; el job se completa con el aviso en el formulario, en las partes 2 y 3.)

# Aviso de mismo nombre

## Qué es

La forma de saber, al dar de alta o editar un **Customer**, qué Customers del mismo **Business** ya tienen ese nombre. Un nombre repetido es información, nunca un rechazo: dos personas distintas pueden llamarse igual, y nada de esto impide guardar un segundo Customer con el mismo nombre (customers.md).

El formulario ya rechaza un **Phone number** repetido, pero no dice nada de un nombre repetido. Como el número es opcional, una persona sin número se puede registrar dos veces sin que quien vende lo note, y lo que compró, pagó y debe queda partido en dos. Hasta que llegue el aviso, la única defensa es buscar antes de crear.

## Estado

Existe solo la lectura del servidor (parte 1 de GH-1790). Ninguna pantalla la llama todavía, así que nada de lo que ve o hace una persona cambió. El aviso, sus textos y el uso de una coincidencia son de las partes 2 y 3.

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
- El nombre tipeado viaja solo en el cuerpo del pedido. Ningún error ni registro repite un nombre ni un número, tampoco el rechazo de un pedido mal formado.

### Costo

Una lectura de los Customers del Business y una de Sales limitada a los ids que coinciden. Nunca una lectura por Customer.

## Fuera de alcance

- Rechazar o frenar un nombre repetido.
- Unir Customers que ya están duplicados.
- Avisar por un nombre parecido o por una parte del nombre: para eso está la búsqueda (customers.md, customer-search.md).

## Métricas

- **M1. Solo homónimos de este Business**: en los tests, los nombres que difieren solo en mayúsculas, acentos o espacios coinciden, una parte del nombre no coincide, y un Customer de otro Business con el mismo nombre aparece 0 veces.
- **M2. Alcanza para distinguirlos**: cada coincidencia lleva el nombre, el teléfono si hay, la fecha de la última Sale si hay y el Customer type. Nunca hay más de 3, en el orden definido.
- **M3. Al editar, solo un nombre nuevo**: el Customer editado aparece 0 veces, un nombre sin cambios da una lista vacía y los dos casos de 404 responden igual.
- **M4. Nada cambia**: la lectura no escribe ninguna fila, ninguna pantalla la llama en la parte 1, y el nombre tipeado aparece 0 veces en URLs, errores y registros.
