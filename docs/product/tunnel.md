# Tunnel

Cómo una instalación queda detrás de un proxy sin que se debilite el **Login brake**, y en particular detrás de un **Tunnel**: un programa (`cloudflared`) que corre en la misma computadora que la app y le da una dirección pública https sin abrir ningún puerto.

Sirve a dos personas: al **Operator**, que aplica la configuración, y a quien vende, que entra desde el teléfono. Ninguna pantalla ni texto de la app cambia. Los límites del Login brake y la cookie de la **Session** se definen en [accounts.md](accounts.md); la instalación publicada, en [deploy/README.md](../../deploy/README.md).

Lo que lleva la marca **Planned in GH-1901 (not yet in the code)** todavía no existe. Cada parte de GH-1901 saca solo las marcas de lo que entrega.

## Jobs

**Cuando** configuro o actualizo una instalación detrás de un proxy, **quiero** que la app frene y explique una configuración que dejaría a cualquier visitante hacerse pasar por cualquier dirección, **para poder** confiar en que los límites de inicio de sesión cuentan a cada visitante real sin tener que auditarlos yo mismo.

- El protagonista es el Operator. A quien vende lo beneficia a través del Login brake.

**Cuando** necesito registrar una venta o ver quién me debe, en casa o afuera, **quiero** iniciar sesión desde el teléfono con la misma seguridad por el Tunnel que en la red de casa, **para poder** llevar mis números esté donde esté.

- La protagonista es quien vende. El Operator hace posible el trabajo.

## Criterios de éxito

1. Ninguna instalación arranca si sus rangos de confianza suman todas las direcciones IPv4 o todas las IPv6, estén partidos como estén, con una dirección pública http o https.
2. Detrás de un proxy de confianza que agrega la dirección real del visitante, en la misma línea o en una nueva, nada de lo que el visitante ponga en `X-Forwarded-For` cambia la dirección que cuenta el Login brake. Desde una conexión que no es de confianza, ninguna cabecera la cambia.
3. Un Operator al que se le rechaza el arranque lo resuelve solo con el mensaje y `.env.example`.
4. Una instalación con un valor correcto, o sin ninguno donde no hace falta, arranca e inicia sesión como antes. Una dirección pública https sin proxies de confianza se sigue rechazando.
5. Un Operator que hoy confía en todas las direcciones se entera antes de actualizar de que la instalación no va a arrancar hasta que corrija el valor.

**Planned in GH-1901 (not yet in the code)**:

- A través del Tunnel la cookie de la Session es `Secure`, y la misma instalación se sigue pudiendo usar por http desde la red de casa.
- La documentación de la API está apagada por defecto.
- El Operator encuentra en `README.md` y en `scripts/serve.sh` la configuración exacta del Tunnel.

## Comportamiento

### Proxies de confianza

- `APOSTROPHE_TRUSTED_PROXIES` lista las direcciones o los rangos de los proxies a los que se les cree la cabecera `X-Forwarded-For`. Se fija en la configuración y nunca se adivina.
- Vacío es lo correcto en la red de casa sin proxy. Con una dirección pública https es obligatorio.
- Un valor correcto nombra solo la dirección o los rangos propios del proxy:

| Instalación | Valor |
|---|---|
| Un proxy en la misma computadora (`cloudflared`) | `127.0.0.1/32` |
| La instalación publicada en Render | `10.0.0.0/8,172.16.0.0/12,192.168.0.0/16` |

- El valor de la misma computadora nunca se usa en la instalación publicada.
- En una instalación de casa nunca se lista el rango de la red de casa: cualquier dispositivo de esa red podría hacerse pasar por otra dirección. La app no rechaza ese valor; lo advierte `.env.example`.

### Rechazo al arrancar

- La app no arranca cuando los rangos, solos o sumados, cubren todo IPv4 o todo IPv6. Vale igual con una dirección pública http o https.
- El mensaje sale en la terminal del Operator, en inglés, y dice tres cosas:
  - el nombre de la configuración, `APOSTROPHE_TRUSTED_PROXIES`;
  - por qué se rechaza: cualquier visitante podría hacerse pasar por cualquier dirección;
  - qué poner en su lugar: solo la dirección o los rangos propios del proxy.
- Ningún mensaje de rechazo al arrancar muestra el valor configurado.
- Un rango demasiado amplio pero que no cubre una versión entera de IP no se rechaza.
- Un rango que no se puede leer, o una dirección pública https sin proxies de confianza, se rechazan con su propio mensaje.

### De dónde sale la dirección del visitante

- Por defecto es la dirección de la conexión.
- Solo si la conexión viene de un proxy de confianza se lee `X-Forwarded-For`:
  - se juntan todas sus líneas, en orden, como una sola lista;
  - se recorre desde la derecha, salteando los proxies de confianza, y se toma la primera dirección que no lo es;
  - si una entrada recorrida no se puede leer, o si todas son de confianza, queda la dirección de la conexión.
- `CF-Connecting-IP` no se lee.
- La dirección nunca va a un log ni a un mensaje.

### Lo que lee el Operator

- `.env.example` tiene un valor rotulado y comentado para cada caso de la tabla, la advertencia sobre la red de casa y el aviso de que un valor que cubre todas las direcciones frena el arranque.
- `README.md` y `README.es.md` avisan, junto a cómo correr la app en local, que una instalación que confía en todas las direcciones tiene que corregir el valor antes de actualizar.
- `deploy/README.md` dice que un valor así frena el arranque, y da los tres rangos de Render.

### El Tunnel

- Un Tunnel rápido cambia de dirección en cada reinicio; a un Tunnel con nombre se le fija una sola vez.
- Si ya estaban configurados `APOSTROPHE_PUBLIC_URL` con https y `127.0.0.1/32` como proxy de confianza, después de reiniciar un Tunnel rápido se puede iniciar sesión en la dirección nueva sin editar nada: la cookie sigue siendo `Secure` y los límites por visitante siguen intactos.
- Ese reinicio cuesta que quienes venden vuelvan a iniciar sesión y que los links sin abrir con la dirección vieja dejen de abrir. Antes de emitirlos de nuevo, el Operator pone la dirección nueva en `APOSTROPHE_PUBLIC_URL` y reinicia la app; si no, salen con la vieja.
- Las Invitations y los Reset links nuevos empiezan con la dirección pública que fijó el Operator (`APOSTROPHE_PUBLIC_URL`). Si es la del Tunnel, abrirlos necesita el Tunnel funcionando, incluso en casa.
- Un link ya enviado con la dirección de casa sigue abriendo en casa hasta que se usa, se retira o vence.
- Las Sessions de casa abiertas antes de configurar el Tunnel siguen sirviendo. Con una dirección pública https, cerrar sesión o hacer un Password change en casa por http plano depende de la regla de la cookie, todavía pendiente.
- Quienes comparten una misma dirección real de internet comparten su límite.

**Planned in GH-1901 (not yet in the code)**:

- **Dos entradas**: casa y Tunnel funcionan a la vez, sin cambiar la configuración para pasar de una a otra, y se cierra sesión por las dos.
- **Cookie de la Session**: es `Secure` a través del Tunnel, en las cuatro formas de recibir una Session: iniciar sesión, aceptar una Invitation, completar un reseteo y hacer un Password change. Bajo una dirección pública https, solo una conexión directa desde la red de casa puede recibirla sin `Secure`, y solo cuando los únicos proxies de confianza son de la misma computadora. Hasta entonces rige la regla de accounts.md: con una dirección pública https la cookie es `Secure` para todos.
- **Documentación de la API**: apagada por defecto; `/docs`, `/redoc` y `/openapi.json` responden como cualquier dirección desconocida. Una sola configuración explícita la enciende, y entonces el Tunnel también la expone.
- **Instrucciones**: `README.md` y `scripts/serve.sh` llevan la configuración exacta del Tunnel, que nunca confía en nada más amplio que la misma computadora.

## Métricas

Se juzga con tests y leyendo los documentos; la app no mide nada en uso.

- Los rangos que cubren todo IPv4 o todo IPv6, enteros o partidos en dos, se rechazan con http y con https, y el mensaje no contiene el valor configurado (`tests/test_settings.py`).
- Los valores de `.env.example` y los de `deploy/README.md` arrancan.
- Con dos líneas `X-Forwarded-For`, la primera falsa y la última agregada por el proxy, la dirección contada es siempre la real (`tests/accounts/test_client_address.py`).
- El valor documentado para Render sigue distinguiendo a dos visitantes (`tests/deploy/test_render_trusted_proxies.py`).

**Planned in GH-1901 (not yet in the code)**: los tests de la cookie a través del Tunnel en las cuatro formas, de la dirección cambiada del Tunnel, de las Sessions de casa que se conservan, de la documentación de la API apagada y de la configuración del Tunnel en `README.md` y `scripts/serve.sh`.

## Fuera de alcance

- Los límites del Login brake.
- Cualquier pantalla o texto dentro de la app.
- La configuración de la instalación publicada en marcha.
