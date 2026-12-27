---
status: draft
---
## Goal

Cuando una pantalla se rompe y Reload vuelve a mostrar la misma tarjeta, quien vende puede salir a Home con un toque y seguir trabajando con el resto de la app, sin editar la dirección ni cerrarla. La tarjeta del Crash message suma la acción Go to Home, y la tarjeta terminada queda cubierta por el Mobile check.

## Acceptance criteria

- `offersGoToHome(pathname)` en `web/src/routes.ts` devuelve false para Home, Sign in, Invitation y Reset link, y true para cualquier otra dirección, incluidas Analysis, Onboarding y las desconocidas, con y sin barra final; el archivo sigue sin imports de react-router.
- En Home y en las direcciones públicas la tarjeta ofrece solo Reload; en cualquier otra ofrece Reload y Go to Home.
- Go to Home es un `<a>` común a Home con el texto exacto "Go to Home" (`common:goToHome`), y un toque hace una carga completa que termina en Home, probado en el spec de Playwright de la tarjeta.
- Go to Home se ve como acción secundaria con ícono decorativo, centrada justo debajo de la tarjeta, sin subrayado, de al menos 44×44, en claro y oscuro, solo con design tokens; un doble toque no hace zoom.
- Los tests que rompen rutas reales muestran las dos acciones en una pantalla, en Analysis y en una dirección de Onboarding, y solo Reload en Home y en una pantalla pública.
- La tarjeta no recibe props, no usa hooks del router, lecturas ni providers de la app, no lee el error capturado, no muestra texto técnico y no agrega registros ni reportes.
- El estado `sale/crash-card` del Mobile check reconoce la tarjeta por el texto de Reload (`common:reload`), no declara `offendersAs`, y el control pasa en CI sin ninguna entrada nueva en las listas de infractores.
- Ningún mensaje existente ni su clave cambia, y `en-XA` y las claves generadas salen de los scripts del repositorio.
- Ningún código de producción gana un switch, flag o parámetro cuyo único fin sea romper una pantalla.
- El CSS que reacciona a la tarjeta oculta solo `.behind-pane` y los paneles `[inert]`, nunca un panel vivo ni la Navigation.
- La descripción del pull request adjunta capturas de la tarjeta en teléfono y computadora, en claro y oscuro, junto a "That's gone", marcadas "not compared".

## Out of scope

- Mostrar el mismo mensaje cuando la app falla por fuera de sus rutas.
- Registrar o diagnosticar el error.
- Recuperar el trabajo sin guardar.
- Cambiar la Navigation, la flecha de volver, Reload o el "Go to Home" del Onboarding.

## Decisions

- Las dos acciones se ven desde el primer momento, sin contar intentos de Reload.
  - Reason: el pedido hace depender la oferta solo de la dirección.
- Go to Home aparece también donde ya hay Navigation o flecha de volver.
  - Reason: una regla única por dirección es más predecible que una salida que depende de qué parte se rompió.
- Una dirección que no es pública ofrece Go to Home aunque no haya sesión iniciada.
  - Reason: la regla mira solo la dirección, y Home ya pide iniciar sesión cuando hace falta.
- Go to Home no conserva lo tipeado, no lo avisa y no pide confirmación.
  - Reason: es una carga completa, igual que Reload, y la pantalla rota ya no puede recuperar nada.
- Se reutiliza el estado `sale/crash-card` en lugar de agregar `sale/crashed`.
  - Reason: ese estado ya recorre la tarjeta, y un segundo repetiría el mismo control.

## Risks

- Depende de #2027: tiene que estar integrado antes de empezar.
- El spec de Playwright y el Mobile check se confirman en CI, así que una falla de la tarjeta puede aparecer recién ahí; se corrige la tarjeta, nunca la lista de infractores.

## Screens

Las pantallas salen de la etapa de diseño. No hay un dibujo de una pantalla rota.

## Slices

### crash-card-go-to-home

#### Acceptance criteria

- La tarjeta ofrece Reload y Go to Home en toda dirección que no sea Home ni una pública, y solo Reload en esas.
- Un toque en Go to Home hace una carga completa y termina en Home.
- El Mobile check recorre la tarjeta terminada en `sale/crash-card` sin infractores nuevos.

#### Risks

- none