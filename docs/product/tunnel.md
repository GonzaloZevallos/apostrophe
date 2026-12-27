# Tunnel

Cómo una instalación queda detrás de un proxy sin que se debilite el **Login brake** ni la cookie de la **Session**, y en particular detrás de un **Tunnel**: un programa (`cloudflared`) que corre en la misma computadora que la app y le da una dirección pública https sin abrir ningún puerto.

Sirve a dos personas: al **Operator**, que aplica la configuración, y a quien vende, que entra desde el teléfono. Ninguna pantalla ni texto de la app cambia. Los límites del Login brake y la duración de la Session se definen en [accounts.md](accounts.md); cuándo la cookie de la Session es `Secure` se define acá; la instalación publicada, en [deploy/README.md](../../deploy/README.md).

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
6. Con el Tunnel configurado como dice `README.md`, quien vende inicia sesión, sigue adentro y cierra sesión tanto por el Tunnel como desde la red de casa, y nadie edita una configuración para pasar de una entrada a la otra. Iniciar sesión una vez en cada dirección está bien.
   - Vale para las cuatro formas de recibir una Session: iniciar sesión, aceptar una **Invitation**, completar un **Reset link** y hacer un **Password change**.
   - Sigue valiendo cuando un Tunnel rápido se reinició y la dirección pública configurada quedó vieja.
7. A través del Tunnel la cookie de la Session es `Secure`. Con una dirección pública https, solo un dispositivo de la red de casa puede recibirla sin `Secure`, y nada de lo que un visitante que no es de confianza ponga en la solicitud cambia cuál recibe.
8. Una instalación sin Tunnel se comporta como antes, la publicada sigue `Secure`, y las Sessions de casa ya abiertas siguen sirviendo.
9. A través del Tunnel, el bloqueo por dirección cae solo sobre la dirección real que falló.

**Planned in GH-1901 (not yet in the code)**:

- La documentación de la API está apagada por defecto.

## Comportamiento

### Proxies de confianza

- `APOSTROPHE_TRUSTED_PROXIES` lista las direcciones o los rangos de los proxies a los que se les creen las cabeceras `X-Forwarded-For` y `X-Forwarded-Proto`. Se fija en la configuración y nunca se adivina.
- Vacío es lo correcto en la red de casa sin proxy. Con una dirección pública https es obligatorio.
- Un valor correcto nombra solo la dirección o los rangos propios del proxy:

| Instalación | Valor |
|---|---|
| Un proxy en la misma computadora (`cloudflared`) | `127.0.0.1/32` |
| La instalación publicada en Render | `10.0.0.0/8,172.16.0.0/12,192.168.0.0/16` |

- El valor de la misma computadora nunca se usa en la instalación publicada.
- En una instalación de casa nunca se lista el rango de la red de casa: cualquier dispositivo de esa red podría hacerse pasar por otra dirección. La app no rechaza ese valor; lo advierten `.env.example` y `README.md`.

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

### Cuándo la cookie de la Session es `Secure`

La regla es una sola (`secure_cookie`) y vale para las cuatro formas de recibir una Session y para cerrar sesión. Mira la conexión directa:

- **La conexión viene de un proxy de confianza**: es `Secure` si el último valor de `X-Forwarded-Proto` es `https`, o si la dirección pública es https. Por eso sigue `Secure` a través del Tunnel aunque la dirección pública haya quedado vieja o siga en http.
- **La conexión no viene de un proxy de confianza**: es `Secure` si la dirección pública es https, y ninguna cabecera cambia eso.
  - **Única excepción, la red de casa**: no es `Secure` cuando hay proxies de confianza, todos son de la misma computadora (loopback), y la conexión viene de `10.0.0.0/8`, `172.16.0.0/12` o `192.168.0.0/16`. En ese caso la solicitud no pasó por el Tunnel, así que llegó por http, y el navegador descartaría una cookie `Secure`.
- Los tres rangos son fijos, no una configuración.
- Una conexión desde la propia computadora por `localhost` nunca pierde `Secure` con una dirección pública https. Para usar la app en esa computadora se abre por su dirección de red, no por `localhost`.
- Un dispositivo de casa que llega desde una dirección fuera de esos rangos, por ejemplo por IPv6, conserva `Secure` y no puede iniciar sesión por http.
- Con una dirección pública http y sin Tunnel, la cookie no es `Secure`, como siempre.

### Dos entradas a la vez

- La casa, por http, y el Tunnel, por https, funcionan al mismo tiempo. Quien vende no elige nada: ve las mismas pantallas y los mismos mensajes.
- Cada dirección tiene su propia Session: se inicia sesión una vez en cada una, y se cierra sesión por las dos.
- Las Sessions de casa abiertas antes de configurar el Tunnel siguen sirviendo.
- El bloqueo por dirección del Login brake cuenta la dirección real de cada visitante. Quienes comparten una misma dirección real de internet comparten su límite, y el bloqueo por email rige igual por las dos entradas.

### El Tunnel

- Un Tunnel rápido cambia de dirección en cada reinicio; a un Tunnel con nombre se le fija una sola vez.
- Después de reiniciar un Tunnel rápido se puede iniciar sesión en la dirección nueva sin editar nada: la cookie sigue siendo `Secure` y los límites por visitante siguen intactos.
- Ese reinicio cuesta que quienes venden vuelvan a iniciar sesión y que los links sin abrir con la dirección vieja dejen de abrir. Antes de emitirlos de nuevo, el Operator pone la dirección nueva en `APOSTROPHE_PUBLIC_URL` y reinicia la app; si no, salen con la vieja. Un Tunnel con nombre no tiene ninguno de esos costos.
- Las Invitations y los Reset links nuevos empiezan con la dirección pública que fijó el Operator (`APOSTROPHE_PUBLIC_URL`). Si es la del Tunnel, abrirlos necesita el Tunnel funcionando, incluso en casa.
- Un link ya enviado con la dirección de casa sigue abriendo en casa hasta que se usa, se retira o vence.

### Lo que lee el Operator

- `README.md` tiene una sección del Tunnel con los valores exactos:
  - el comando `cloudflared tunnel --url http://localhost:8000`, `APOSTROPHE_TRUSTED_PROXIES=127.0.0.1/32` y `APOSTROPHE_PUBLIC_URL` con la dirección https del Tunnel;
  - lo que nunca se hace: usar ese valor de proxy en la instalación publicada, o listar la red de casa;
  - qué cuesta reiniciar un Tunnel rápido y qué hacer antes de emitir links nuevos;
  - qué direcciones de casa están cubiertas, y que en la propia computadora se usa su dirección de red;
  - una comprobación a mano: la cookie figura como `Secure` a través del Tunnel, y los inicios de sesión fallidos de una red no bloquean a otra.
- `README.es.md` apunta a esa sección sin copiar los valores. Los comentarios de `scripts/serve.sh` llevan los mismos valores.
- `.env.example` tiene un valor rotulado y comentado para cada caso de la tabla, la advertencia sobre la red de casa y el aviso de que un valor que cubre todas las direcciones frena el arranque.
- Ningún valor rotulado para el Tunnel confía en nada más amplio que la misma computadora.
- `README.md` y `README.es.md` avisan, junto a cómo correr la app en local, que una instalación que confía en todas las direcciones tiene que corregir el valor antes de actualizar.
- `deploy/README.md` dice que un valor así frena el arranque, y da los tres rangos de Render.

### Documentación de la API

**Planned in GH-1901 (not yet in the code)**: apagada por defecto; `/docs`, `/redoc` y `/openapi.json` responden como cualquier dirección desconocida. Una sola configuración explícita la enciende, y entonces el Tunnel también la expone.

## Métricas

Se juzga con tests y leyendo los documentos; la app no mide nada en uso.

- Los rangos que cubren todo IPv4 o todo IPv6, enteros o partidos en dos, se rechazan con http y con https, y el mensaje no contiene el valor configurado (`tests/test_settings.py`).
- Los valores de `.env.example` y los de `deploy/README.md` arrancan.
- Con dos líneas `X-Forwarded-For`, la primera falsa y la última agregada por el proxy, la dirección contada es siempre la real (`tests/accounts/test_client_address.py`).
- El valor documentado para Render sigue distinguiendo a dos visitantes (`tests/deploy/test_render_trusted_proxies.py`) y sigue dando una cookie `Secure`.
- **Dos entradas (criterio 6)**: con el valor de proxy leído de `README.md`, las cuatro formas de recibir una Session dan una cookie `Secure` por el Tunnel y una sin `Secure` desde casa; las dos sirven en la solicitud siguiente y se cierra sesión por las dos. Lo mismo con la dirección pública vieja.
- **Cookie (criterio 7)**:
  - por el Tunnel es `Secure` también con la dirección pública todavía en http;
  - una dirección dentro de cada rango de casa la recibe sin `Secure`; `172.32.0.1` y direcciones de `100.64.0.0/10`, `169.254.0.0/16` y `203.0.113.0/24` la reciben con `Secure`;
  - una conexión desde `127.0.0.1` que no es de confianza la recibe con `Secure`, con cabeceras o sin ellas;
  - las cabeceras falsas de una conexión que no es de confianza no cambian ni el conteo ni `Secure`.
- **Nada más cambia (criterio 8)**: sin Tunnel y con una dirección pública http no cambia nada; una Session de casa abierta antes de configurar el Tunnel sigue sirviendo; los links nuevos empiezan con la dirección pública.
- **Bloqueo por dirección (criterio 9)**: 20 fallos por el Tunnel desde una dirección real bloquean esa dirección y ninguna otra.

**Planned in GH-1901 (not yet in the code)**: los tests de la documentación de la API apagada.

## Fuera de alcance

- Los límites del Login brake.
- Cualquier pantalla o texto dentro de la app.
- La configuración de la instalación en marcha: la aplica el Operator.
- Comprar o configurar un dominio, otros servicios de túnel y descubrir solo la dirección del Tunnel.
- TLS en la red de casa.
