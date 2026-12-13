## Jobs

**Cuando** registro o edito un Customer desde el celular con su número adelante, **quiero** que el número se lea con el país correcto para ese número, por defecto el del lugar donde estoy, **para poder** guardarlo en pocos toques sin ir a Settings y confiar en que la misma persona nunca se convierte en dos Customers. (Parte 2 de GH-682: lo sirven el Selector "Phone country" del formulario del Customer, el **Detected country** y el bloqueo por el `+`; definido en customers.md.)

**Cuando** edito un Customer en el celular y el formulario tiene que mostrar otros valores guardados (otro Customer, o lo que el servidor acaba de guardar), **quiero** que el formulario arranque de nuevo desde esos valores, sin que quede en pantalla ningún nombre, teléfono, tipo, Phone country ni rechazo de antes, **para** nunca guardar los datos de un Customer sobre otro ni leer un número como si fuera de otro país. (GH-1364, sigue a #1350, parte de GH-866: lo sirven `reset(initial)` de `useCustomerFormState` y `reseed(text)` de `usePhoneCountryField`. Ninguna pantalla los llama todavía; conectarlos es una parte posterior de GH-866.)

# Phone country en el formulario del Customer

Este archivo define solo el estado del lado del formulario: cómo el campo del teléfono y el formulario del Customer guardan en memoria el texto, el país mostrado y su bloqueo, y cómo arrancan de nuevo. Las reglas del **Phone country** (la lista, las reglas de cada país, `GET /phone-countries`), del **Detected country**, del país que muestra el formulario (`shownCountry`) y del **Phone number** viven en customers.md y esta capacidad no las cambia.

El job del reinicio es del vendedor, aunque esta parte lo entrega solo como comportamiento de los hooks. Cuando un formulario montado tiene que mostrar otros valores guardados, hoy la única salida es volver a montarlo con una `key`, y eso descarta todo lo que tenía en memoria. Si el formulario se reutilizara sin reiniciar, conservaría el nombre, el teléfono, el tipo, los rechazos y el Phone country de antes, y el vendedor podría guardar los datos de un Customer sobre otro, o leer un número con el país de otro. Nada de esta parte se ve en pantalla.

## Comportamiento

- **Base del formulario** (`useCustomerFormState`, `web/src/screens/clientes/useCustomerFormState.ts`, desde #1350): los valores iniciales (`initial`) con los que se abre el formulario. Contra ella se miden `dirty` y `phoneChanged`.
- **Reinicio** (`reset(initial)`, GH-1364):
  - toma los nuevos valores iniciales como base;
  - pone el nombre, el teléfono y el tipo en esos valores;
  - borra todos los rechazos y el aviso offline;
  - vuelve a sembrar el campo del teléfono con `reseed`, usando el teléfono de los nuevos valores iniciales;
  - después de esto, `dirty` y `phoneChanged` dan falso hasta que el vendedor edita. `phoneChanged` compara contra el teléfono de la nueva base, así que un formulario de edición reiniciado sigue sin mandar `phone` ni `phone_country` cuando el texto no cambió (customers.md, "Un número sin tocar se conserva").
- **Re-siembra del teléfono** (la acción `seeded` de `countryReducer` en `web/src/phone/countryState.ts`, que expone `usePhoneCountryField` como `reseed(text)`):
  - pone el texto, descarta cualquier país elegido a mano y deja `detectionDone: false`, así que el país se vuelve a calcular;
  - un texto que empieza con `+` muestra el país de su código, bloqueado; un código que no está en la lista, o uno incompleto, muestra Other, bloqueado (la misma regla de `shownCountry`);
  - un texto sin `+` vuelve a mostrar el Detected country, u Other cuando no hay ninguno de la lista, sin bloquear;
  - un teléfono en blanco cuenta como "sin número" y sigue el mismo camino que un texto sin `+`;
  - nunca recuerda un país elegido a mano antes de la re-siembra: el formulario nunca recuerda una elección (customers.md, Detected country).
- **Lo que no cambia**: las reglas del Phone number, la lista de Phone countries y las reglas del Detected country quedan exactamente como están. No cambia ningún texto, ninguna clave del Copy module, ningún estado visible ni ninguna disposición.
- **Todavía sin conectar**: ninguna pantalla llama a `reset` ni a `reseed`. Conectarlos es una parte posterior de GH-866.

## Criterios de éxito

1. **Arranca de nuevo, sin restos.** Después de `reset(initial)`, el nombre, el teléfono y el tipo tienen los nuevos valores, no queda ningún rechazo ni el aviso offline, y `dirty` y `phoneChanged` dan falso hasta que el vendedor edita.
2. **El país sale del número nuevo.** Después de `reseed(text)`, un texto con `+` muestra el país de su código, bloqueado (Other bloqueado si el código no está en la lista o está incompleto), y uno sin `+` o en blanco vuelve a mostrar el Detected country, u Other, sin bloquear.
3. **Una elección a mano no sobrevive.** Un país elegido a mano antes del reinicio no se conserva.
4. **Nada más cambia.** Las reglas del Phone number, la lista de países y el Detected country quedan como estaban, y nada cambia en pantalla.
5. **Probado.** Los tests de renderHook cubren los dos hooks, y los tests del reducer cubren la acción `seeded`, incluido el caso de un país elegido a mano antes del reinicio. La parte entra en el límite de 400 líneas escritas a mano.

## Métricas

- Cantidad de casos de reinicio cubiertos por tests: con `+` de la lista, con `+` fuera de la lista, sin `+`, en blanco, y con un país elegido a mano antes. Meta: los cinco.
- Cambios visibles en esta parte: meta 0 (ninguna clave del Copy module ni ningún cambio de pantalla).
- Líneas escritas a mano: meta 400 o menos.
