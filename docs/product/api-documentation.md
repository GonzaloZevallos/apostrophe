# API documentation

## Jobs

- **Cuando** otras personas pueden llegar a la app que manejo, en casa o por un túnel, **quiero** que no revele nada sobre su API salvo que yo mismo lo active, **para poder** compartir el acceso sin darles a los visitantes un mapa de cómo funciona. (GH-1901, parte 3)

El protagonista es el **Operator**. Lo que se protege son los vendedores y los datos de sus **Customers**. Ocultar la documentación reduce lo que aprende un visitante; no reemplaza el inicio de sesión ni la separación entre **Businesses** (accounts.md).

## Qué es

Las páginas que describen la API y que la propia app puede servir en tres direcciones: `/docs`, `/redoc` y `/openapi.json`. Están apagadas por defecto y solo el Operator las prende, con la configuración `APOSTROPHE_API_DOCS`.

No es la referencia de la API en `docs/api/`: esa se genera desde el código, sin una app en marcha, y no depende de esta configuración.

## Comportamiento

### Apagada (por defecto)

- `APOSTROPHE_API_DOCS` sin definir o vacía significa apagada. No hace falta ninguna configuración nueva para arrancar.
- Cada dirección responde igual que una dirección desconocida de su mismo tipo: mismo estado, mismo cuerpo y mismo tipo de contenido, para GET, HEAD y POST.
  - `/docs` y `/redoc` responden como `/asdf`.
  - `/openapi.json` responde como `/asdf.json`.
- Vale con el front compilado (`web_dist`) y sin él. Con el front compilado, un GET a una dirección desconocida sin extensión recibe la app y uno a una con extensión recibe un 404 simple; por eso cada dirección se compara con la de su tipo.
- Lo que se sirve solo como parte de esas páginas, como `/docs/oauth2-redirect`, también está apagado y responde como una dirección desconocida.

### Prendida

- Solo `APOSTROPHE_API_DOCS=1` la prende. Un GET a cada una de las tres direcciones responde entonces la documentación, con el front compilado y sin él.
- La ve cualquiera que pueda llegar a la app, en casa o por un túnel, sin iniciar sesión. `README.md` y `.env.example` lo advierten donde explican la configuración.

### Valor inválido

- Cualquier otro valor (`0`, `true`, un `1` con espacios alrededor) impide que la app arranque. Nunca se interpreta en silencio como prendida ni como apagada.
- El mensaje nombra la configuración y nunca muestra el valor.

### Lo que no cambia

- La descripción de la API que arma la app (`app.openapi()`) es idéntica con la configuración prendida o apagada.
- El generador de documentación y los tests funcionan con ella apagada, y los tests conservan ese valor por defecto.
- El servidor de desarrollo del front (`web/vite.config.ts`) no depende de esta configuración.

## Fuera de esta capacidad

- Un interruptor, una pantalla o un texto dentro de la app.
- Pedir inicio de sesión para ver la documentación cuando está prendida.

## Supuesto

Nadie depende hoy de estas páginas en una app servida, así que alcanza con el texto de `README.md` y `.env.example` como aviso.

## Métricas

- **Diferencias con una dirección desconocida, apagada:** 0 en estado, cuerpo y tipo de contenido, para las tres direcciones, con GET, HEAD y POST, con el front compilado y sin él. Se mide con tests que piden las dos direcciones a la misma app.
- **Direcciones que responden la documentación con `APOSTROPHE_API_DOCS=1`:** 3 de 3.
- **Valores inválidos aceptados al arrancar:** 0. **Mensajes de rechazo que muestran el valor:** 0.
- **Diferencias en `app.openapi()` entre prendida y apagada:** 0.
- **Configuraciones nuevas obligatorias para arrancar:** 0.
