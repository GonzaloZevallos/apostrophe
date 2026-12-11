## Jobs

**Cuando** registro o edito un Customer desde el celular con su número adelante, **quiero** que el número se lea con el país correcto para ese número, por defecto el del lugar donde estoy, **para poder** guardarlo en pocos toques sin ir a Settings y confiar en que la misma persona nunca se convierte en dos Customers. (Parte 2 de GH-682: lo sirven el Selector "Phone country" del formulario del Customer, el **Detected country** y el bloqueo por el `+`; definido en customers.md.)

**Cuando** edito un Customer en el celular y el formulario tiene que mostrar otros valores guardados (otro Customer, o lo que el servidor acaba de guardar), **quiero** que el formulario arranque de nuevo desde esos valores, sin que quede en pantalla ningún nombre, teléfono, tipo, Phone country ni rechazo de antes, **para** nunca guardar los datos de un Customer sobre otro ni leer un número como si fuera de otro país. (GH-1364, sigue a #1350, parte de GH-866: lo sirven `reset(initial)` de `useCustomerFormState` y `reseed(seed)` de `usePhoneCountryField`. Ninguna pantalla los llama todavía; conectarlos es una parte posterior de GH-866.)

**Cuando** abro Edit customer para corregir un detalle (su nombre, su tipo o un dígito de su teléfono), **quiero** ver su teléfono como lo leo y lo tipeo, el número nacional agrupado con su país ya elegido, **para poder** chequearlo, corregirlo o dejarlo como está, y que la app nunca cambie el número salvo que yo lo toque. (Parte 3 de GH-1067: lo sirven acá `phoneSeed` y `phoneChanged` de `useCustomerFormState`, `seededRequest` de `countryReducer` y `countryTouched` de `usePhoneCountryField`; la pantalla está definida en customers.md.)

# Phone country en el formulario del Customer

Este archivo define solo el estado del lado del formulario: cómo el campo del teléfono y el formulario del Customer guardan en memoria el texto, el país mostrado y su bloqueo, cómo arrancan de nuevo y cómo saben si el teléfono se tocó. Las reglas del **Phone country** (la lista, las reglas de cada país, `GET /phone-countries`), del **Detected country**, del país que muestra el formulario (`shownCountry`) y del **Phone number** viven en customers.md y esta capacidad no las cambia.

El job del reinicio es del vendedor, aunque esta parte lo entrega solo como comportamiento de los hooks. Cuando un formulario montado tiene que mostrar otros valores guardados, hoy la única salida es volver a montarlo con una `key`, y eso descarta todo lo que tenía en memoria. Si el formulario se reutilizara sin reiniciar, conservaría el nombre, el teléfono, el tipo, los rechazos y el Phone country de antes, y el vendedor podría guardar los datos de un Customer sobre otro, o leer un número con el país de otro. Nada del reinicio se ve en pantalla.

El job de la edición con la forma nacional (parte 3 de GH-1067) necesita que el formulario sepa qué país mostraba al abrir, para distinguir un país elegido a propósito de uno que solo se sembró. Desde que Edit customer muestra la forma nacional, sin `+`, un guardado sin tocar que mandara el texto podría releerse con otro país; por eso el formulario guarda el país sembrado una sola vez y manda el número solo cuando el texto o el país mostrado difieren de lo que se mostró.

## Comportamiento

- **Base del formulario** (`useCustomerFormState`, `web/src/screens/clientes/useCustomerFormState.ts`, desde #1350): los valores iniciales (`initial`, de tipo `CustomerFormInitial`: `name`, `phone`, `typeId` y, desde la parte 3 de GH-1067, `phoneLocal: PhoneLocal | null`) con los que se abre el formulario. Contra ella se miden `dirty` y `phoneChanged`. `ClienteForm` solo pasa `phoneLocal: initial?.phone_local ?? null`; New customer pasa `null`.
- **Siembra del teléfono** (`phoneSeed(initial)`, privada de `useCustomerFormState`, parte 3 de GH-1067): con `phoneLocal`, `{text: phoneLocal.text, choice: countryChoice(phoneLocal.country)}`, sin `+`, así el Selector queda sin bloquear y muestra el país guardado; sin él, `{text: phone, choice: NO_CHOICE}`, así un número guardado con `+` decide y bloquea su país, y uno en blanco deja que corra la detección. La usan el montaje y `reset` por igual, y el texto de base del teléfono es el texto sembrado. `usePhoneCountryField` recibe esa siembra como `seed: PhoneSeed | null` (`PhoneSeed { text; choice }`).
- **Tocado** (`phoneChanged` de `useCustomerFormState`, parte 3 de GH-1067): `phone !== baseline.phone || country.countryTouched`. Es la única regla de "tocado": `dirty` la usa y el cuerpo del pedido de edición de `CustomerFormCore` manda `phone` y `phone_country` solo cuando da verdadero. Cuenta la diferencia con lo mostrado, así que volver a poner el texto y el país originales la deja en falso otra vez.
- **Reinicio** (`reset(initial)`, GH-1364):
  - toma los nuevos valores iniciales como base, con el texto del teléfono que da `phoneSeed(next)`;
  - pone el nombre, el teléfono y el tipo en esos valores;
  - borra todos los rechazos y el aviso offline;
  - vuelve a sembrar el campo del teléfono con `reseed(phoneSeed(next))`: con `phoneLocal`, el texto nacional y su país, sin bloquear; sin él, el número guardado, cuyo `+` decide y bloquea el país;
  - después de esto, `dirty` y `phoneChanged` dan falso hasta que el vendedor edita. `phoneChanged` compara contra el teléfono de la nueva base, así que un formulario de edición reiniciado sigue sin mandar `phone` ni `phone_country` cuando el teléfono no se tocó (customers.md, "Un número sin tocar se conserva").
- **Re-siembra del teléfono** (la acción `seeded` de `countryReducer` en `web/src/phone/countryState.ts`, que expone `usePhoneCountryField` como `reseed(seed)`; la acción lleva `text` y un `choice` opcional, que es `NO_CHOICE` si falta):
  - pone el texto y el país que trae la siembra, descarta cualquier país elegido a mano antes y deja `detectionDone: false`, así que el país se vuelve a calcular;
  - vuelve `seededRequest` a `undefined`, así que se captura de nuevo cuando la detección termina (parte 3 de GH-1067);
  - un texto que empieza con `+` muestra el país de su código, bloqueado; un código que no está en la lista, o uno incompleto, muestra Other, bloqueado (la misma regla de `shownCountry`);
  - un texto sin `+` con un país sembrado (desde `phone_local`) muestra ese país, sin bloquear, y la detección no lo reemplaza;
  - un texto sin `+` sin país sembrado vuelve a mostrar el Detected country, u Other cuando no hay ninguno de la lista, sin bloquear;
  - un teléfono en blanco cuenta como "sin número" y sigue el mismo camino que un texto sin `+`;
  - nunca recuerda un país elegido a mano antes de la re-siembra: el formulario nunca recuerda una elección (customers.md, Detected country).
- **El país sembrado** (`seededRequest` de `CountryState`, parte 3 de GH-1067): `string | null | undefined`; `undefined` es "todavía no capturado" y `null` es Other, y solo se compara por igualdad estricta.
  - Cada una de las tres ramas de `listResolved` que pone `detectionDone: true` (el `+` releído contra la lista, una elección ya hecha, y la detección) lo fija en `toRequestCountry(shownCountry(text, settledChoice, listed).choice)`, la misma cadena que da `requestCountry`. Nada más lo escribe: un `typed` posterior, aunque sea con el mismo texto, no lo cambia, y solo `seeded` lo vuelve a `undefined`. No hay acción `opened`.
  - La detección sigue llenando solo una elección vacía, así que un país sembrado desde `phone_local` se conserva aunque el dispositivo detecte otro.
  - Ejemplos: una siembra nacional con AR y Uruguay detectado da "AR" con la elección en AR; un `+` argentino sin el `9` de celular da "AR"; un `+` con un código fuera de la lista da `null` (Other); una siembra en blanco con `+598 99 123 456` tipeado antes de la lista y Argentina detectada da "UY".
  - Caso conocido: un país elegido antes de que resuelva la lista queda capturado como el sembrado, así que ese cambio de solo país no cuenta como tocado; un cambio de texto sí cuenta al instante. Es fricción y no un callejón: el Selector en carga no se abre.
- **País tocado** (`countryTouched` de `usePhoneCountryField`, parte 3 de GH-1067): `seededRequest !== undefined && requestCountry !== seededRequest`, así que es falso antes de que resuelva la lista de países y una lista lenta nunca ensucia un formulario sin tocar. No hay ningún estado de bloqueo nuevo.
- **Lo que no cambia**: las reglas del Phone number, la lista de Phone countries y las reglas del Detected country quedan exactamente como están. Esta capacidad no agrega ningún texto ni ninguna clave del Copy module.
- **Todavía sin conectar**: ninguna pantalla llama a `reset` ni a `reseed`. Conectarlos es una parte posterior de GH-866. `reset` ya siembra el país de un `phone_local` con la misma `phoneSeed` que el montaje.

## Criterios de éxito

1. **Arranca de nuevo, sin restos.** Después de `reset(initial)`, el nombre, el teléfono y el tipo tienen los nuevos valores, no queda ningún rechazo ni el aviso offline, y `dirty` y `phoneChanged` dan falso hasta que el vendedor edita.
2. **El país sale del número nuevo.** Después de `reseed(seed)`, un texto con `+` muestra el país de su código, bloqueado (Other bloqueado si el código no está en la lista o está incompleto); uno sin `+` con un país sembrado muestra ese país sin bloquear; y uno sin `+` o en blanco sin país sembrado vuelve a mostrar el Detected country, u Other, sin bloquear.
3. **Una elección a mano no sobrevive.** Un país elegido a mano antes del reinicio no se conserva; solo sobrevive el país que trae la siembra.
4. **Nada más cambia.** Las reglas del Phone number, la lista de países y el Detected country quedan como estaban.
5. **Probado.** Los tests de renderHook cubren los dos hooks, y los tests del reducer cubren la acción `seeded`, incluido el caso de un país elegido a mano antes del reinicio. La parte entra en el límite de 400 líneas escritas a mano.
6. **El país sembrado, capturado una vez** (parte 3 de GH-1067). `seededRequest` se captura cuando termina la detección, nunca se vuelve a calcular, `seeded` lo borra, y `countryTouched` es falso hasta entonces y después solo cuando el país mostrado difiere del sembrado. `phoneChanged` es la única regla de "tocado" del formulario.

## Métricas

- Cantidad de casos de reinicio cubiertos por tests: con `+` de la lista, con `+` fuera de la lista, sin `+`, en blanco, y con un país elegido a mano antes. Meta: los cinco.
- Cambios visibles en GH-1364: meta 0 (ninguna clave del Copy module ni ningún cambio de pantalla).
- Líneas escritas a mano: meta 400 o menos.
- **El país sembrado (criterio 6, parte 3 de GH-1067)**: tests unitarios de `countryReducer` para las tres formas guardadas: (a) una siembra nacional con AR y `listResolved` con Uruguay detectado deja la elección en AR y `seededRequest` en "AR"; (b) un `+` argentino sin el `9` de celular da "AR"; (c) un `+` fuera de la lista da `null`. Un `typed` posterior con el mismo texto deja `seededRequest` igual, y `seeded` lo vuelve a `undefined`. Tests de renderHook: `countryTouched` es falso antes de la captura y para (c) después de ella; una siembra nacional da `phone` "11 5555-0101" con `phoneChanged` falso; elegir solo otro país pone `phoneChanged` en verdadero; volver al texto y al país originales deja `dirty` en falso; `reset` con un `phoneLocal` siembra el texto y el país sin bloquear y lo conserva con Uruguay detectado. Meta: 100% aprobada.
