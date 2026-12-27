---
status: accepted
date: 2026-12-24
summary: "Las cabeceras de protección del navegador y `Cache-Control: private, no-store` las pone una sola capa que envuelve toda la pila de middleware: HSTS sale de la configuración y la caché de lo que escribió el servidor de estáticos queda como estaba, por una marca en el scope y no por la ruta. La misma capa pone una Content-Security-Policy sin script en línea ni `data:` ni `blob:`, con una propia para cada página de documentación, y toda violación hace fallar la corrida e2e. Un POST, PUT, PATCH o DELETE se acepta solo desde las páginas de la app o con un token bearer, decidido por el método y las cabeceras, en todas las rutas"
---

# Cabeceras de protección en una sola capa, y escrituras solo desde las páginas de la app

GH-1916 (parte 1 de GH-1902). Toda respuesta de la app (front, API y errores) lleva las protecciones básicas del
navegador, y las respuestas con datos de un Business no las guardan las cachés compartidas. Las cabeceras no
cambian nada visible. GH-1917 (parte 2) suma la Content-Security-Policy. GH-1919 (parte 4) agrega la regla de
escritura: una página de otro sitio ya no puede escribir con la sesión de un vendedor.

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
5. **La Content-Security-Policy.** La misma capa la asigna en toda respuesta:
   `default-src 'self'; script-src 'self'; style-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self';
   frame-ancestors 'none'`. Sin `unsafe-inline`, `data:` ni `blob:`: hoy ninguna pantalla los necesita, y la tarea
   que los necesite la amplía en su propio diff.
6. **La excepción de la documentación.** `/docs`, `/docs/oauth2-redirect` y `/redoc`, por ruta exacta, llevan cada
   una la política mínima que les permite funcionar. `/docs` y `/redoc` permiten el CDN que usan, estilos en línea y
   sus imágenes; `/redoc` suma las hojas y fuentes de Google Fonts (`fonts.googleapis.com`, `fonts.gstatic.com`) y los
   workers `blob:`. `/docs/oauth2-redirect` permite solo su script. Los hashes de los scripts en línea se calculan una
   vez con el HTML que genera FastAPI, nunca con el cuerpo que sale, porque eso aprobaría cualquier script que se
   hubiera metido. `frame-ancestors 'none'` se mantiene. Una página apagada no tiene excepción. El validador externo
   de Swagger no se permite.
7. **Las fuentes.** `build.assetsInlineLimit` es 0: algunos subconjuntos de Geist pesan menos que el límite de Vite
   y saldrían como `data:`, que la política bloquea.
8. **La corrida e2e juzga.** Cada contexto reporta las violaciones a su worker, la prueba que las encuentra falla y
   además quedan en un archivo de la corrida que `globalTeardown` juzga, para que un reintento que pasa no las
   borre. Ningún registro guarda la dirección de la página, porque los tokens viajan en la ruta. Las pruebas y los
   scripts de diseño ponen estilos por CSSOM.

## La regla de escritura

`app/browser_protection.py` revisa todo `POST`, `PUT`, `PATCH` y `DELETE` en una segunda capa ASGI, justo adentro de
la de cabeceras: el rechazo sale con las protecciones y `private, no-store`, y ocurre antes de que se lea el cuerpo.
Decide solo con el método y las cabeceras del pedido. No hay rutas exentas ni ajuste que la apague. El orden es:

1. **Bearer.** `Authorization` con el esquema `Bearer` (en cualquier combinación de mayúsculas) y un token no vacío:
   se acepta. Se parsea como lo hace `HTTPBearer`, porque en ese caso exacto `require_session` usa el bearer e
   ignora la cookie, y un token que el navegador no manda solo no se puede falsificar desde otro sitio. Un
   `Authorization` vacío o de otro esquema no exime.
2. **`Sec-Fetch-Site` presente.** Se acepta solo si es exactamente `same-origin`, una sola vez. La cabecera del front
   no lo rescata.
3. **`Sec-Fetch-Site` ausente.** Se acepta solo con `X-Apostrophe-Front: 1` (`app/front_header.py`). Es el caso de
   http plano en la red de casa, donde el navegador no manda `Sec-Fetch-*`. Otra página no puede agregar esa cabecera
   sin un preflight, que la app no autoriza.

El rechazo es un 403 con un `detail` fijo y `code: "request.cross_site"` (docs/adr/0008). No repite nada del pedido
ni escribe nada en el log. El front lo muestra con el texto genérico que ya tiene.

- **`same-site` se rechaza.** Otro subdominio, u otro puerto del mismo host, es el mismo sitio para el navegador pero
  no es la app, y la cookie de sesión viaja igual. Solo `same-origin` dice que escribió una página de la app.
- **Las escrituras públicas entran en la regla** (inicio y cierre de sesión, aceptar una invitación, el enlace de
  reinicio de contraseña): si no, otra página podría abrirle a alguien una sesión ajena o cerrarle la suya.

## Consecuencias

- El 308 de `FrontNavigation` y los errores que el montaje de estáticos levanta (401, 404, 405) no quedan
  marcados, así que llevan `private, no-store`.
- Un 304 de un estático no tenía `Cache-Control` y sigue sin tenerlo.
- `tests/test_browser_protection.py` recorre las rutas de la API y las demás respuestas, y falla cuando la app
  suma una ruta o un montaje que no conoce. Corre en la tanda rápida.
- No se ven las violaciones dentro del service worker, y puede perderse un evento que todavía no salió cuando una
  spec cierra su contexto.
- Lo que Swagger y ReDoc cargan desde su propio JS o CSS solo lo prueba una persona: abrir `/docs` y `/redoc` con
  la consola abierta.
- En http plano, a una pestaña abierta antes del despliegue se le rechazan las escrituras hasta que se recarga.
- En https pasa lo mismo con un navegador sin `Sec-Fetch-*` que tenga una pestaña así.
- Esa pestaña muestra un rechazo genérico, que no sugiere recargar.
- El «Try it out» de Swagger por http plano en la red de casa se rechaza para las escrituras con cookie y las
  anónimas; funciona una vez cargado un bearer en «Authorize».

> Enmendado por [ADR-20261224-the-session-cookie-is-secure-by-the-direct-peer-and-the-forwarded-scheme](20261224-the-session-cookie-is-secure-by-the-direct-peer-and-the-forwarded-scheme.md): `settings.secure_cookie` se llama ahora `settings.public_url_is_https`. La regla de HSTS no cambia.
