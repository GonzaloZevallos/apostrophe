---
status: draft
---
## Goal

Que una app servida no le muestre a nadie la documentación de su API salvo que el Operator la prenda. Hoy `/docs`, `/redoc` y `/openapi.json` están abiertas para cualquiera que pueda llegar a la app, en casa o por un túnel. Con este cambio están apagadas por defecto y responden como cualquier dirección desconocida, así que nada revela que existen. Es para el Operator, que comparte el acceso a la instalación, y protege a los vendedores y los datos de sus Customers. No reemplaza el inicio de sesión ni la separación entre Businesses. Es la parte 3 de 3 de GH-1901.

## Acceptance criteria

- Con un front compilado (`web_dist`) y la configuración apagada, GET, HEAD y POST a `/docs` y `/redoc` dan el mismo estado, cuerpo y tipo de contenido que `/asdf`, y a `/openapi.json` los mismos que `/asdf.json`.
- Lo mismo vale sin `web_dist`.
- Con la configuración apagada, `/docs/oauth2-redirect` responde como una dirección desconocida.
- Con `APOSTROPHE_API_DOCS=1`, un GET a cada una de las tres direcciones responde la documentación, con y sin `web_dist`.
- `APOSTROPHE_API_DOCS` sin definir o vacía es apagada, y la app arranca sin ninguna configuración nueva obligatoria.
- Cualquier valor distinto de `1` impide el arranque con un `InvalidSetting` cuyo mensaje nombra la configuración y no muestra el valor.
- `app.openapi()` es idéntico con la configuración prendida o apagada.
- Con la configuración apagada pasan el snapshot de `tests/test_static_spa.py`, `tests/test_gated_routes.py` y el generador de documentación.
- `tests/products/test_products_api.py` y `tests/customer_types/test_customer_types_api.py` usan `app.openapi()` en lugar de pedir `/openapi.json` por HTTP, con las mismas aserciones, y el valor por defecto sigue apagado en los tests.
- `README.md` y `.env.example` explican la configuración y advierten que, prendida, cualquiera que pueda llegar a la app ve la documentación, también por un túnel.
- `web/vite.config.ts` no cambia y el diff no incluye documentación generada (`docs/architecture/generated/**`, `docs/api/**`, `docs/architecture/decisiones.md`).

## Out of scope

- Cualquier interruptor, pantalla o texto dentro de la app.
- La configuración de la app en producción.
- La configuración del servidor de desarrollo (`web/vite.config.ts`).
- Pedir inicio de sesión para ver la documentación cuando está prendida.
- Hacer commit de la documentación generada.

## Decisions

- Lo que se sirve solo como parte de las páginas de documentación, como `/docs/oauth2-redirect`, se apaga junto con ellas.
  - Reason: si una de esas direcciones respondiera distinto de una desconocida, revelaría que la documentación existe.
- Solo el valor exacto `1` prende la documentación; `0`, `true` o un `1` con espacios alrededor se rechazan al arrancar.
  - Reason: el pedido dice que solo `1` la prende, y rechazar el resto evita que el Operator crea que quedó en un estado que no es.
- No hay período de transición ni otro aviso que el texto de `README.md` y `.env.example`.
  - Reason: ni el pedido ni la documentación del producto nombran a alguien que use estas páginas en una app servida, y una sola configuración las devuelve.
- La definición vive en una capacidad nueva, `api-documentation`, con su término en el glosario.
  - Reason: ninguna capacidad actual la cubre, y el término la separa de la referencia generada en `docs/api/`.

## Risks

Que las URLs se apaguen pero `api_segments` siga reservando sus segmentos: `/docs` daría un 404 donde `/asdf` da la app, y esa diferencia revelaría la dirección.
Que el Operator prenda la documentación y se olvide de que también se ve por el túnel; lo cubre solo la advertencia escrita.

## Screens

none

## Slices

### api-docs-off-by-default

#### Acceptance criteria

- Con la configuración apagada, con y sin `web_dist`, `/docs` y `/redoc` no se distinguen de `/asdf`, ni `/openapi.json` de `/asdf.json`, en estado, cuerpo y tipo de contenido para GET, HEAD y POST; `/docs/oauth2-redirect` responde como una dirección desconocida.
- Con `APOSTROPHE_API_DOCS=1`, un GET a cada una de las tres direcciones responde la documentación.
- Sin definir o vacía es apagada; cualquier valor distinto de `1` impide el arranque con un mensaje que nombra la configuración y no el valor.
- `app.openapi()` es idéntico prendida o apagada, y los tests y el generador de documentación pasan con ella apagada, con las mismas aserciones en los dos tests que pedían `/openapi.json` por HTTP.
- `README.md` y `.env.example` llevan la configuración y la advertencia, `web/vite.config.ts` no cambia y no se incluye documentación generada.

#### Risks

- reserved-segment-reveals-docs
- docs-left-on-through-tunnel