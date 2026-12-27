---
status: draft
---
## Goal

Que quien vende pueda iniciar sesión, seguir adentro y cerrar sesión desde el teléfono tanto en la red de casa, por http, como afuera, por el Tunnel de Cloudflare, sin que nadie edite una configuración para pasar de una entrada a la otra. Hoy la dirección pública decide sola si la cookie de la Session es `Secure`: con la dirección https del Tunnel, el navegador de un teléfono en casa descarta la cookie y nadie puede entrar ahí. El Operator recibe además las instrucciones exactas para configurar el Tunnel. Es la parte 2 de 3 de GH-1901.

## Acceptance criteria

- `secure_cookie(request, settings) -> bool` existe en `app/accounts/adapters/deps.py`, junto a `client_address`, y comparte con ella el helper privado que lee la conexión directa y si es de confianza.
- Con una conexión de confianza, la cookie es `Secure` si el último valor de `X-Forwarded-Proto`, leídas todas sus líneas, es `https`, o si `public_url` es https.
- Con una conexión que no es de confianza, la cookie es `Secure` si `public_url` es https, salvo que `trusted_proxies` no esté vacío, todos sus rangos sean loopback y la conexión esté en `10.0.0.0/8`, `172.16.0.0/12` o `192.168.0.0/16`. Los tres rangos son una sola constante privada, no una configuración, y no se usa `is_private`.
- Todo `set_cookie` y `delete_cookie` de la cookie de la Session toma `Secure` de `secure_cookie`: login, aceptar una Invitation, reseteo, Password change y cierre de sesión. Ninguna ruta lee `public_url_is_https`.
- En `app/settings.py` la propiedad `secure_cookie` pasa a llamarse `public_url_is_https`, y un método dice si todos los rangos de confianza son loopback. Una dirección pública https sin proxies de confianza se sigue rechazando al arrancar, y ningún mensaje de rechazo contiene un valor configurado.
- Con los valores del README, las cuatro formas de recibir una Session dan una cookie `Secure` por el Tunnel y una sin `Secure` desde casa. Las dos Sessions sirven en la solicitud siguiente, y cerrar sesión funciona por las dos entradas.
- Lo anterior vale también con un `public_url` viejo, y la cookie del Tunnel es `Secure` aunque `public_url` siga en http.
- Una Session de casa abierta antes de configurar el Tunnel sigue sirviendo.
- A través del Tunnel, 20 fallos desde una dirección real bloquean esa dirección y ninguna otra.
- Las cabeceras de dirección y de esquema falsas de una conexión que no es de confianza no cambian ni el conteo ni `Secure`. `X-Forwarded-For` se sigue leyendo de todas sus líneas y recorriendo desde la derecha.
- Con `public_url` https, conexión `127.0.0.1` y proxies de confianza `::1/128` o `127.0.0.2/32`, la cookie es `Secure` con cabeceras reenviadas y sin ellas, y una conexión de casa la recibe sin `Secure`.
- Con los valores del Tunnel, una conexión dentro de cada rango de casa la recibe sin `Secure`; `172.32.0.1` y conexiones de `100.64.0.0/10`, `169.254.0.0/16` y `203.0.113.0/24` la reciben con `Secure`.
- Los rangos documentados de Render con `public_url` https siguen dando `Secure`. Sin Tunnel y con `public_url` http no cambia nada.
- Los links nuevos de Invitation y de reseteo siguen empezando con `public_url`.
- `README.md` tiene una sección del Tunnel con: los tres valores exactos (el comando `cloudflared`, `APOSTROPHE_TRUSTED_PROXIES=127.0.0.1/32` y `APOSTROPHE_PUBLIC_URL` con la dirección https); las advertencias de no usar ese proxy en la instalación publicada y de no listar la red de casa; los costos de un Tunnel rápido y que uno con nombre no los tiene; que abrir un link nuevo necesita el Tunnel funcionando; las direcciones de casa cubiertas y el uso de la dirección de red en lugar de `localhost`; y la comprobación a mano.
- `README.es.md` apunta a esa sección sin copiar los valores. `scripts/serve.sh` cambia solo en comentarios, con los mismos valores y con el texto corregido sobre quién lee las cabeceras reenviadas.
- Ningún valor rotulado para el Tunnel en `README.md`, `scripts/serve.sh` o `.env.example` confía en nada más amplio que loopback, y un test lee del README el valor del proxy.
- Existe un ADR nuevo `docs/adr/YYYYMMDD-slug.md` con `summary:`, que enmienda la consecuencia de ADR-0002 sobre `Secure`, cita ADR-0017, registra al nuevo lector de `X-Forwarded-Proto`, explica la excepción y por qué quedan afuera IPv6, `169.254.0.0/16` y `100.64.0.0/10`.
- `docs/product/accounts.md` corrige el criterio 14, el criterio 38, "Cookie de la Session" y la métrica "Cookie", con links a `docs/product/tunnel.md`. `docs/architecture/flujos-clave.md` muestra en el flujo de login dónde se decide `Secure` y cita el símbolo.
- Las aserciones de `tests/accounts/test_cookie_secure.py`, y toda otra sobre `Secure` o la dirección del visitante, quedan o se reemplazan por otras al menos igual de estrictas; ninguna solo se quita.

## Out of scope

- Cualquier pantalla o texto dentro de la app.
- Comprar o configurar un dominio, otros servicios de túnel, descubrir solo la dirección del Tunnel y TLS en casa.
- Los límites del Login brake.
- La configuración de la app en marcha: la aplica el Operator.
- Rechazar un valor de proxy que confía en todas las direcciones (parte 1, #1921).
- Apagar la documentación de la API (parte 3).
- Hacer commit de `docs/architecture/generated/**`, `docs/api/**` o `docs/architecture/decisiones.md`.

## Decisions

- La promesa sobre el Login brake se limita al bloqueo por dirección: el bloqueo por email no cambia, y quienes comparten una dirección real comparten su límite.
  - Reason: decir que los fallos de una persona nunca afectan a otra sería falso para el bloqueo por email, que rige desde cualquier red.
- Un dispositivo de casa fuera de los tres rangos, por ejemplo por IPv6, conserva `Secure` y no puede iniciar sesión por http; el README dice qué direcciones están cubiertas.
  - Reason: el pedido fija los tres rangos y deja afuera los demás, así que el Operator tiene que poder reconocer ese caso.
- La regla completa de `Secure` vive en `docs/product/tunnel.md`, y `docs/product/accounts.md` la resume y apunta ahí.
  - Reason: una regla con una excepción escrita entera en dos lugares termina diciendo dos cosas distintas.
- El código, sus tests, el ADR y las instrucciones van en una sola entrega.
  - Reason: describen la misma regla, y las instrucciones sin el código dejarían a la casa sin poder iniciar sesión.

## Risks

- Que una cookie salga sin `Secure` donde no corresponde, si la excepción de casa se aplica con proxies que no son todos loopback, con la lista vacía o con un rango de más. Lo cubre la matriz de conexiones y cabeceras.
- Que una ruta quede afuera de la regla y una de las cuatro formas de recibir una Session, o el cierre de sesión, falle por una de las dos entradas. Lo cubren los tests por la API HTTP.
- Que el Operator copie el valor del Tunnel en la instalación publicada o liste la red de casa. Lo advierte el README.
- Que un dispositivo de casa llegue por IPv6 y no pueda iniciar sesión. Se acepta y se documenta.

## Screens

none

## Slices

### session-cookie-on-both-ways-in

#### Acceptance criteria

- `secure_cookie` decide `Secure` según la conexión directa, los proxies de confianza y `public_url`, y toda ruta que pone o borra la cookie de la Session la usa.
- Con los valores del README, las cuatro formas de recibir una Session y el cierre de sesión funcionan por el Tunnel, con `Secure`, y desde casa, sin `Secure`, también con un `public_url` viejo.
- La matriz de conexiones y cabeceras del pedido pasa: loopback, los tres rangos de casa, las direcciones que quedan afuera, los rangos de Render y las cabeceras falsas.
- A través del Tunnel, 20 fallos desde una dirección real bloquean esa dirección y ninguna otra.
- Sin Tunnel y con `public_url` http no cambia nada, y ninguna aserción existente sobre `Secure` o la dirección se quita ni se afloja.
- Están escritos el ADR nuevo, la sección del Tunnel en `README.md`, el puntero de `README.es.md`, los comentarios de `scripts/serve.sh`, las cuatro correcciones de `docs/product/accounts.md` y el flujo de login en `docs/architecture/flujos-clave.md`.

#### Risks

- cookie-without-secure-outside-home
- session-route-missing-the-rule
- tunnel-proxy-value-on-published-install
- home-device-over-ipv6-cannot-sign-in