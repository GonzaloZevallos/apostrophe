---
status: accepted
date: 2026-12-24
summary: "Las cabeceras de protección del navegador y `Cache-Control: private, no-store` las pone una sola capa que envuelve toda la pila de middleware: HSTS sale de la configuración y la caché de lo que escribió el servidor de estáticos queda como estaba, por una marca en el scope y no por la ruta"
---

# Las cabeceras de protección del navegador las pone una sola capa alrededor de toda la app

GH-1916 (parte 1 de GH-1902). Toda respuesta de la app (front, API y errores) lleva las protecciones básicas del
navegador, y las respuestas con datos de un Business no las guardan las cachés compartidas. No cambia nada
visible. La Content-Security-Policy y el rechazo de escrituras desde otros sitios son tareas aparte, que agregan
sus decisiones a este ADR.

## Decisión

1. **Una sola autora.** `app/browser_protection.py` es el único lugar que pone `X-Content-Type-Options: nosniff`,
   `Referrer-Policy: no-referrer` (los tokens de invitación y de reinicio de contraseña viajan en la ruta), una
   `Permissions-Policy` que niega cámara, micrófono, geolocalización, pagos y USB (el portapapeles y compartir no
   se restringen) y `Strict-Transport-Security`. Las asigna: reemplaza el valor que la respuesta ya trajera.
2. **La capa envuelve toda la pila.** Es ASGI puro, y `ProtectedFastAPI` la pone alrededor de lo que devuelve
   `build_middleware_stack`. Una capa agregada con `add_middleware` queda dentro de `ServerErrorMiddleware` y no
   ve el 500 de una excepción sin manejar. Por fuera también alcanza a lo que contesta `FrontNavigation`.
3. **HSTS sale de la configuración.** `Strict-Transport-Security: max-age=31536000` se envía solo cuando
   `settings.secure_cookie` es verdadero, es decir cuando la dirección pública es https. Nunca se lee el esquema
   del pedido ni las cabeceras reenviadas. No lleva `includeSubDomains` ni `preload`: la app habla solo por su
   propio host.
4. **La regla de caché.** Toda respuesta que no escribió el servidor de estáticos lleva
   `Cache-Control: private, no-store`, errores incluidos. `SpaStatic.get_response` marca en el scope las
   respuestas que devuelve, y en esas la capa no agrega, cambia ni quita `Cache-Control`: `no-cache` en el shell,
   el manifest y `sw.js`, nada en los assets con hash. La marca reemplaza a adivinar por la ruta, porque el front y
   la API comparten algunas (docs/adr/0024).

## Consecuencias

- El 308 de `FrontNavigation` y los errores que el montaje de estáticos levanta (401, 404, 405) no quedan
  marcados, así que llevan `private, no-store`.
- Un 304 de un estático no tenía `Cache-Control` y sigue sin tenerlo.
- `tests/test_browser_protection.py` recorre las rutas de la API y las demás respuestas, y falla cuando la app
  suma una ruta o un montaje que no conoce. Corre en la tanda rápida.

> Enmendado por [ADR-20261224-the-session-cookie-is-secure-by-the-direct-peer-and-the-forwarded-scheme](20261224-the-session-cookie-is-secure-by-the-direct-peer-and-the-forwarded-scheme.md): `settings.secure_cookie` se llama ahora `settings.public_url_is_https`. La regla de HSTS no cambia.
