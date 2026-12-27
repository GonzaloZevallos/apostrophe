# Sistema de diseño · apostrophe

> **Language.** The app's language is English (`docs/product/product-language.md`). This contract and the screens in `pantallas/` are written in Spanish: `pantallas/` is the reference for structure, hierarchy and components, not for the words, which live in `web/src/copy/`.

Contrato de diseño para el frontend. Estos archivos son la fuente de verdad del
color, los formatos, los tipos del dominio y las reglas de precio. El diseño
visual completo (celular y compu) ya no vive en un lienzo aparte: el HTML
estático en [`pantallas/`](pantallas/) es la referencia. Abrí cualquiera en el
navegador; [`Componentes.dc.html`](pantallas/Componentes.dc.html) es donde se
define el chrome compartido (barra, riel, encabezados, confirmaciones) y de
donde toda otra pantalla lo copia tal cual.

| Archivo | Qué es |
| --- | --- |
| `tokens.ts` | Paleta clara y oscura, escala tipográfica, espacios, radios, medidas. |
| `tokens.css` | Los mismos valores como variables CSS. Sin atributo en `<html>` el tema resuelto es el de luz (paleta Yerba); `data-tema="oscuro"` lo pasa a oscuro. El atributo lleva el tema ya resuelto: `web/src/theme.ts` lo pone según la elección guardada o, en Automático, según el teléfono (en vivo y al volver a la app). Un Oscuro viejo sigue abriendo oscuro; un Claro viejo, que no guardaba nada, ahora sigue al teléfono. Otra pestaña toma el cambio al cargar. Un cuadro claro en un teléfono oscuro sin elección guardada es un costo aceptado. Las cuatro zonas seguras (`--inset-arriba`, `--inset-abajo`, `--inset-izquierda`, `--inset-derecha`) salen de `env(safe-area-inset-*)`, valen 0 donde no hay muesca y no tienen valor en `tokens.ts`. |
| `formato.ts` | Plata, gramos, fechas, semana y teléfonos. Las reglas del enunciado. |
| `dominio.ts` | Tipos del dominio: negocio, variedades, precios, clientes, ventas, stock, gastos. |
| `precios.ts` | Motor de precios, totales, validación de venta e imputación de cobros. |
| `componentes.ts` | Props de cada componente del sistema. |

## Comparar con lo construido

Los dibujos del rediseño en `pantallas/` son el objetivo de la épica #494; `docs/design/redesign/README.md` los indexa; se copiaron de la rama `design/redesign-2026-10-29` en `25f6cb18`; `fuente/telefono/X.dc.html` y `fuente/compu/X.dc.html` son `pantallas/X.dc.html`. Qué garantiza: [drawing-as-guide.md](../drawing-as-guide.md).

Los dibujos de Categorías en `pantallas/` se copiaron de la rama `design/categorias-2026-11-04` en `8c1bdb7c`; `docs/design/categorias/README.md` los indexa; `fuente/telefono/X.dc.html` y `fuente/compu/X.dc.html` son `pantallas/X.dc.html`.

Las pantallas mandan: lo construido tiene que verse igual a ojo (misma estructura,
jerarquía, tipografía, colores, espaciado y componentes). Para mirarlo lado a lado:

```sh
scripts/design/sample-app.sh --dir /tmp/muestra      # deja /tmp/muestra/sample.json
node scripts/design/comparisons.mjs --facts /tmp/muestra/sample.json --out /tmp/comparaciones
```

`sample-app.sh` sirve hasta que lo cortás; `sample.json` aparece recién cuando terminó de
cargar los datos, así que quien lo corre en segundo plano espera ese archivo. Es lo que el
sistema agéntico pide declarar en el bloque `design` del stack (ADR-0040 de
agentic-system, `docs/adr/` de ese repo).

La app de muestra es la app construida sobre una base descartable con un negocio como el
del diseño ("La Huerta"), cargado por la API y nunca por el front. Cada comparación es una
PNG con el diseño a la izquierda y lo construido a la derecha, del mismo ancho; si un
estado no se alcanza o la página desborda, lo dice arriba. Qué ruta y qué pasos llevan a
cada pantalla está en `scripts/design/screens.json`: quien rehace una pantalla mantiene su
entrada al día. Las cifras de La Huerta que usan las pantallas (saldos, stock, días
restantes, las cifras del panel) están todas en
[`muestra.md`](muestra.md), la única fuente: ninguna pantalla inventa un número propio. Lo genera
`scripts/design/capture_muestra.py` a una fecha fija y un test compara cada pantalla con él
(ADR-0035).

## Dirección de diseño

Minimalista y fino, paleta **Yerba**: fondo verdoso muy claro, tinta verde-negra y
un solo verde usado con cuentagotas.

- **La jerarquía la hace el tamaño, no el peso.** Rótulo de 14 en gris sobre
  cifra de 54. Nada de versalitas con tracking.
- **Líneas finas antes que tarjetas.** Sin sombras, sin bordes en los paneles.
- **Un solo color de acento**, y sólo para acción, enlace y ganancia.
- Rótulos en minúscula, escritos como frases ("Vendiste esta semana").
- El idioma de la app es el inglés (`docs/product/product-language.md`): "Save", "Owes you", "Choose". Las pantallas de `pantallas/` están dibujadas en castellano y son la referencia de estructura, no de palabras.

## Tipografía: Geist

La tipografía es Geist, en pesos 400, 500, 600 y 700, empaquetada con la app (`@fontsource/geist`, importada sólo en `web/src/main.tsx`): la app no pide ninguna tipografía fuera de la instalación. `--fuente` es `'Geist', system-ui, -apple-system, sans-serif` y es igual en `tokens.css`, `tokens.ts` y `web/src/styles/tokens.css`. La copia de `tokens.css` de esta carpeta conserva su `@import` de Google, ahora para Geist; es documentación y la app nunca la carga. Los dibujos de `pantallas/` siguen pidiendo Plus Jakarta Sans: las capturas de diseño responden ese pedido con los archivos de Geist alojados (`scripts/design/fonts.mjs`, ADR-0042), así que el dibujo y la app se ven en la misma tipografía.

### Cifras tabulares

Una cifra que el ojo recorre en columna, en una fila o en un total lleva dígitos tabulares: una sola regla de `web/src/styles/app.css` pone `font-variant-numeric: tabular-nums` en las clases de cifra (`cifra-xl`, `cifra-l`, `cifra-m`, `cifra-s`, `cifra-n`) y nunca en `html`, `body` ni `:root`. Cubre dinero, cantidades en gramos, porcentajes mostrados como cifra y días restantes. No cubre fechas ni horas, teléfonos, un conteo dentro de una frase ("3 clientes", "y 3 g sin costo") ni texto libre. El chequeo móvil lo verifica en la página renderizada con la regla `tabular-figures`: un elemento visible cuyo texto entero es una cifra y cuyo `font-variant-numeric` calculado no incluye `tabular-nums` falla. Esa regla no tiene archivo de infractores: se arregla poniendo la cifra en su clase, nunca se anota.

## Accesibilidad — no se negocia

1. Ningún estado se cuenta sólo por color: una señal, flecha o palabra en cada
   ganancia, pérdida, deuda o estado; las series de un gráfico se rotulan
   directamente. `--positivo` y `--negativo` nunca van solos.
2. La palabra, la señal o la flecha vienen del formato y de la API, no del color.
3. Donde hay varios estados juntos, además cambia la forma. En la lista de
   stock: cuadrado = agotada, círculo lleno = baja, círculo vacío = ok.
4. "Agotada" no es rojo: es el chip invertido, que se separa por luminosidad.
5. Texto sobre fondo, mínimo 4,5:1.

### Texto sobre fondo: la tabla

La regla 5 se mide acá. `tests/test_design_contrast.py` lee esta tabla, calcula la
relación de contraste (luminancia relativa WCAG 2.x) con los valores de
`web/src/styles/tokens.css` y falla si alguna fila cae bajo 4,5:1 o si el número
impreso no es el calculado. Si cambiás un color, cambiá la fila.

- **superficie**: lista cerrada de las únicas superficies sobre las que se dibuja
  texto general. No lleva ratio.
- **general**: un token de texto que puede ir sobre cualquier superficie. Lleva una
  fila por cada superficie y todas llegan a 4,5:1, en los dos temas.
- **par**: un token de texto que sólo se dibuja sobre su fondo. Lleva una sola fila.
  Una regla de `app.css` que lo usa declara también ese fondo. La única excepción es
  `.bar-inferior__item`, la etiqueta de la barra inferior, con `--nav-inactivo`. Un
  texto que se dibuja sobre el fondo de su contenedor toma su color de la regla que
  declara ese fondo.
- **ícono**: no es texto y no se mide. Sólo puede ser el `color` de los selectores de
  la última columna. `--tenue` es sólo de íconos.

<!-- contraste:inicio -->
| Token | Tipo | Fondo | Claro | Oscuro | Selectores |
|---|---|---|---|---|---|
| `--papel` | superficie | — | — | — | |
| `--superficie` | superficie | — | — | — | |
| `--deuda-fondo` | superficie | — | — | — | |
| `--acento-suave` | superficie | — | — | — | |
| `--tinta` | general | `--papel` | 15,59 | 15,80 |  |
| `--tinta` | general | `--superficie` | 16,75 | 13,98 |  |
| `--tinta` | general | `--deuda-fondo` | 14,99 | 13,41 |  |
| `--tinta` | general | `--acento-suave` | 14,35 | 10,47 |  |
| `--tinta2` | general | `--papel` | 5,79 | 7,67 |  |
| `--tinta2` | general | `--superficie` | 6,23 | 6,79 |  |
| `--tinta2` | general | `--deuda-fondo` | 5,57 | 6,51 |  |
| `--tinta2` | general | `--acento-suave` | 5,33 | 5,08 |  |
| `--acento` | general | `--papel` | 6,01 | 8,76 |  |
| `--acento` | general | `--superficie` | 6,46 | 7,75 |  |
| `--acento` | general | `--deuda-fondo` | 5,78 | 7,43 |  |
| `--acento` | general | `--acento-suave` | 5,53 | 5,81 |  |
| `--deuda` | general | `--papel` | 4,98 | 8,80 |  |
| `--deuda` | general | `--superficie` | 5,35 | 7,79 |  |
| `--deuda` | general | `--deuda-fondo` | 4,79 | 7,47 |  |
| `--deuda` | general | `--acento-suave` | 4,58 | 5,83 |  |
| `--deuda2` | general | `--papel` | 5,48 | 6,94 |  |
| `--deuda2` | general | `--superficie` | 5,89 | 6,14 |  |
| `--deuda2` | general | `--deuda-fondo` | 5,27 | 5,89 |  |
| `--deuda2` | general | `--acento-suave` | 5,05 | 4,60 |  |
| `--critico` | general | `--papel` | 12,28 | 10,66 |  |
| `--critico` | general | `--superficie` | 13,20 | 9,44 |  |
| `--critico` | general | `--deuda-fondo` | 11,81 | 9,05 |  |
| `--critico` | general | `--acento-suave` | 11,30 | 7,07 |  |
| `--positivo` | general | `--papel` | 4,98 | 10,13 |  |
| `--positivo` | general | `--superficie` | 5,35 | 8,96 |  |
| `--positivo` | general | `--deuda-fondo` | 4,79 | 8,59 |  |
| `--positivo` | general | `--acento-suave` | 4,58 | 6,71 |  |
| `--negativo` | general | `--papel` | 5,16 | 6,85 |  |
| `--negativo` | general | `--superficie` | 5,55 | 6,06 |  |
| `--negativo` | general | `--deuda-fondo` | 4,96 | 5,81 |  |
| `--negativo` | general | `--acento-suave` | 4,75 | 4,54 |  |
| `--boton-texto` | par | `--boton` | 6,46 | 8,76 |  |
| `--critico-texto` | par | `--critico` | 12,28 | 10,66 |  |
| `--nav-inactivo` | par | `--papel` | 5,79 | 7,67 | `.bar-inferior__item` |
| `--acento-calido-texto` | par | `--acento-calido` | 7,58 | 7,58 |  |
| `--tenue` | ícono | — | — | — | `.mas__item-flecha`, `.fila-venta > svg`, `.lista-clientes__fila > svg` |
| `--acento-oscuro` | ícono | — | — | — | |
| `--serie1` | ícono | — | — | — | |
| `--serie2` | ícono | — | — | — | |
| `--serie3` | ícono | — | — | — | |
| `--serie4` | ícono | — | — | — | |
| `--serie5` | ícono | — | — | — | |
| `--gasto1` | ícono | — | — | — | |
| `--gasto2` | ícono | — | — | — | |
| `--gasto3` | ícono | — | — | — | |
| `--gasto-otros` | ícono | — | — | — | |
| `--grafico1` | ícono | — | — | — | |
| `--grafico2` | ícono | — | — | — | |
| `--grafico3` | ícono | — | — | — | |
| `--grafico4` | ícono | — | — | — | |
| `--grafico5` | ícono | — | — | — | |
| `--linea` | ícono | — | — | — | |
| `--deuda-linea` | ícono | — | — | — | |
| `--deuda-reciente` | ícono | — | — | — | |
<!-- contraste:fin -->

### La paleta Yerba

Verde yerba sobre papel verdoso en claro; verde claro sobre un fondo casi negro en oscuro.
El tema lo fija `data-tema` en `<html>` y sigue al teléfono mientras no haya una elección
guardada (la regla del tema vive en `DESIGN_STANDARDS.md`). Los valores de cada tema están en
`tokens.css` y `tokens.ts`; los de la dueña son los de su pedido, escritos en minúscula.

**Derivados** (la dueña no dio valor; cada uno es un tinte o una sombra de sus tonos, y
cada fila de arriba que los usa lo hace en los dos temas): `--tenue`, `--deuda-fondo`,
`--deuda2`, `--deuda-linea`, `--critico` y `--critico-texto`. En claro `--deuda-fondo` es
`#fbf1e3` (tinte del ámbar), `--deuda2` `#8a5a1f`, `--deuda-linea` `#ecdcc3`, `--critico`
`#26332b` (sombra de la tinta) con `--critico-texto` `#f6f7f5`, y `--tenue` `#818e87`. En
oscuro: `#2b2110`, `#c9944a`, `#3d2e17`, `#f0bb68` con `#0e1411`, y `#66756c`. "Agotada" se
resuelve invirtiendo, no con un color nuevo.

`--deuda-reciente` no entra en esa lista: en claro `#8dbba1` es el valor de la dueña, y en
oscuro `#3d7a5c` es un verde elegido en el matiz de `--acento` (`#5cc594`) para llegar a 3:1
sobre `--superficie` y sobre `--deuda-fondo`.

**Tokens nuevos.** `--positivo` (`#1e7a45` claro, `#6bd39a` oscuro) y `--negativo`
(`#c0352b`, `#f07a6e`) son texto general en la tabla; ninguna regla de `app.css` los usa
mientras ninguna pantalla muestre una ganancia. `--acento-oscuro` (`#14532f`) no es texto y
aún no lo usa ninguna regla. Tampoco `--deuda-reciente` (`#8dbba1` claro, `#3d7a5c` oscuro):
ninguna regla de `app.css` lo usa hasta que lo use la tarjeta "Lo que te deben" de Clientes.
`--acento-calido` (`#e3a23b` en los dos temas) es un relleno con
un solo texto, la tinta: `--acento-calido-texto` (token agregado, no es de la dueña; `#15201a` en los dos temas, el valor de la
tinta clara), fila `par` de arriba. No se usa `--tinta` para esto porque en oscuro es
clara, y porque la guarda trata cada token como general o par, nunca los dos.

**Desviaciones de lo pedido por la dueña** (un par bajaba de 4,5:1, se movió sólo ese
token, entero, al valor más cercano que pasa; es la única):

- `--deuda` en claro: `#a85a06` → `#a35706`. Sobre `--acento-suave` medía 4,35 y la
  tabla exige 4,5. Sobre `--papel` pasa de 4,73 a 4,98.

**Bordes decorativos** (`--linea`, `--deuda-linea`). Sólo se usan como `border` o
`background-color` de una línea, nunca como `color` de texto ni de un ícono con significado:
están exentos de los 4,5:1 y por eso llevan fila `ícono` sin selectores, igual que las series.

`--deuda-reciente` es sólo el `background` de un tramo de la barra de lo adeudado, nunca el
`color` de un texto ni el de un ícono con significado; el tramo siempre lleva sus propias
palabras, así que nunca se lee sólo por el color. En claro queda debajo de 3:1 sobre blanco
(2,15:1) por elección de la dueña, igual que `--serie2` y `--serie5`.

| Relleno | Fondo | Claro | Relación | Oscuro | Relación |
|---|---|---|---|---|---|
| `--deuda-reciente` | `--superficie` | `#8dbba1` | 2,15 | `#3d7a5c` | 3,25 |
| `--deuda-reciente` | `--deuda-fondo` | `#8dbba1` | 1,93 | `#3d7a5c` | 3,12 |

Ningún otro valor de la dueña se movió. `--deuda-fondo` en claro no es de la dueña: se
aclaró de `#f6e8d4` a `#fbf1e3` para que `--deuda`, `--positivo` y `--negativo` lleguen a
4,5:1 encima.

**Series de gráfico** (`--serie1` a `--serie5`). Son marcas, no texto: cada una va
rotulada directamente, pegada a su marca, y apunta a 3:1 contra la `--superficie` de su
tema. No llevan fila de contraste de texto (filas `ícono`, sin selectores). Claro: los
cinco de la dueña. Oscuro: variantes más claras de los mismos cinco tonos, elegidas acá.

| Serie | Claro | Relación | Oscuro | Relación |
|---|---|---|---|---|
| `--serie1` | `#1e6b47` | 6,46 | `#5cc594` | 7,75 |
| `--serie2` | `#e3a23b` | 2,21 | `#f0b95a` | 9,26 |
| `--serie3` | `#4c7fd0` | 4,00 | `#7fa8e8` | 6,81 |
| `--serie4` | `#b8457a` | 5,04 | `#e07aa8` | 5,91 |
| `--serie5` | `#b9c2bc` | 1,83 | `#7f8c85` | 4,71 |

En claro `--serie2` y `--serie5` quedan bajo 3:1 sobre `--superficie` porque son los valores
de la dueña; no se movieron porque nunca se leen por el color solo: la etiqueta directa
dice cuál es cuál.

**Series de Gastos** (`--gasto1` a `--gasto-otros`). Son marcas, no texto: van siempre
rotuladas directamente y apuntan a 3:1 contra la `--superficie` de su tema. Los dos temas
llevan los rellenos dibujados en `Gastos.dc.html` y `GastosOscuro.dc.html`. `--gasto2` en
claro (`#a85a06`) es un relleno de gráfico, no texto, así que el cambio a 4,5:1 que llevó
`--deuda` a `#a35706` no le aplica. Filas `ícono`, sin selectores.

| Serie | Claro | Relación | Oscuro | Relación |
|---|---|---|---|---|
| `--gasto1` | `#1e6b47` | 6,46 | `#5cc594` | 7,75 |
| `--gasto2` | `#a85a06` | 5,08 | `#e8a54b` | 7,79 |
| `--gasto3` | `#1c6fa8` | 5,40 | `#5aa9e6` | 6,48 |
| `--gasto-otros` | `#7e8c84` | 3,52 | `#7e8c84` | 4,69 |

**Series de los gráficos** (`--grafico1` a `--grafico5`). Son los rellenos del gráfico de
barra apilada: marcas, nunca texto, siempre con su rótulo en HTML al lado, y llegan a 3:1
contra `--fondo-grafico` en los dos temas. Filas `ícono`, sin selectores.

| Serie | Claro | Relación | Oscuro | Relación |
|---|---|---|---|---|
| `--grafico1` | `#1e6b47` | 6,46 | `#5cc594` | 7,75 |
| `--grafico2` | `#a85a06` | 5,08 | `#f0b95a` | 9,26 |
| `--grafico3` | `#4c7fd0` | 4,00 | `#7fa8e8` | 6,81 |
| `--grafico4` | `#b8457a` | 5,04 | `#e07aa8` | 5,91 |
| `--grafico5` | `#7e8c84` | 3,52 | `#7f8c85` | 4,71 |

`--fondo-grafico` es el fondo opaco de ChartBox, igual a `--superficie` en cada tema; no
lleva fila de contraste porque ninguna hoja de estilos escribe texto encima.

### El logo

La marca es un apóstrofo blanco sobre un cuadrado redondeado verde (`#1e6b47`), igual en
claro y en oscuro. Tiene una sola fuente: `web/public/icons/mark.svg`. Ningún archivo de
`web/src` copia su dibujo; la app la dibuja con un `<img>` de ese archivo. El favicon es ese
SVG (con `icon-192.png` de respaldo) y los PNG (`icon-192`, `icon-512`, `icon-maskable-512` y
`apple-touch-icon`) los genera `scripts/design/icons.mjs` desde él, sin conexión y sin editarlo
(`npm --prefix web run icons`). El renderizador anota en `web/public/icons/icons.json` el
SHA-256 del SVG y el tamaño de cada ícono; `web/src/design/icons.test.ts` falla si el SVG
cambia y los PNG no se generaron de nuevo. El maskable y el de Apple son a sangre y opacos,
con el apóstrofo dentro del 80 % central.

### El wordmark

El wordmark es "apostrophe" en minúscula, en Geist 600, con el ’ (U+2019) en `--acento`
(`#1e6b47` en claro, `#5cc594` en oscuro). Lo dibuja `BrandMark`
(`web/src/components/BrandMark.tsx`) junto con la marca de `mark.svg`. La marca con el
wordmark va arriba en Entrar, en las dos pantallas de invitación, en el primer paso del
Onboarding y sobre "+ Nueva venta" en el riel de la compu. La marca sola va en línea al
comienzo del encabezado de Inicio en el celular, y solo cuando el nombre del negocio entra
entero a su lado: si no entran los dos, la marca pasa a una segunda línea recortada, así el
encabezado no crece ni el nombre pierde un carácter. En ningún otro lugar. No es un control
(tocarla no hace nada) y su nombre accesible es "apostrophe" en todo negocio, tema e idioma,
el de prueba incluido.

## En el celular

Qué significa "se siente como una app" por debajo de los 900 px del punto de corte de la
compu (los diseños de compu quedan fuera; la "Visual bar" de `DESIGN_STANDARDS.md` vale para
los dos). La app llega al celular como esta misma web, así
que lo que la web hace en el celular es la app final. Son los mismos ocho requisitos, con
las mismas etiquetas, que la subsección "Phone" de `CODING_STANDARDS.md` §10: los dos textos
son una sola regla.

Cada parte es **chequeada** (`web/e2e/mobile.spec.ts` falla, con la `Rule` que se nombra, de
`web/src/mobile-standard/violation.ts`) o **de revisión** (la hace cumplir quien revisa).
Donde `docs/product/accounts.md` (el shell instalado), ADR-0027, ADR-0028, ADR-0029 o
ADR-0048 ya decidieron un punto, acá se cita y no se repite. El documento de producto de un
área puede registrar una excepción deliberada (para una regla de la Visual bar solo la da el
dueño, con su fecha); sin una, esta regla manda sobre el issue del área.

1. **Chrome.**
   - Chequeado: la barra inferior con su +, y el encabezado, están dentro de la pantalla al
     cargar y después de scrollear hasta la mitad (`chrome-at-load`, `chrome-mid-scroll`).
     Qué tipo lleva qué chrome: una raíz de pestaña, una ficha o un detalle tiene la barra
     con su +; un formulario o una pantalla de ingreso no tiene ninguno; el encabezado está
     donde la pantalla lo tenga. Una hoja o confirmación se juzga por la pantalla que tiene debajo, y el chrome
     tapado (dentro de `[inert]` o `[aria-hidden="true"]`, o debajo de un diálogo modal
     abierto) pasa; el chrome prohibido que está presente y sin tapar se informa.
   - Revisión: la barra y el encabezado son fijos; el contenido tiene relleno para que nada
     quede detrás. Las zonas seguras y `dvh` son las del shell instalado (accounts.md): las
     variables `--inset-*`, y nunca `100vh`.
2. **Toque.**
   - Chequeado: todo botón, enlace e input visible mide al menos 44x44 px CSS, el control de
     fecha nativo incluido, y una acción de texto lleva relleno, no sólo la altura de su
     línea (`touch-target`); la única excepción es un enlace dentro de un texto corrido.
     `user-select: none` y `touch-action: manipulation` en botones, pestañas y barra
     (`user-select`, `touch-action`).
   - Revisión: **Nothing overlaps, is cut or touches an edge** ("Visual bar"); nada depende del hover; todo botón y fila tiene estado
     `:active` y no hay resaltado de toque por defecto (los dos, del shell instalado,
     accounts.md).
3. **Campos.**
   - Chequeado: tamaño de letra de al menos 16 px en todo input, select y fecha
     (`input-font`); un valor de `autocomplete` en todo input visible: `username` en el mail
     del ingreso, `organization` en el nombre del negocio, `current-password`,
     `new-password`, y `off` en el nombre y el teléfono de un cliente (`autocomplete`);
     `inputmode="decimal"` en gramos y en dinero cuando el Money format tiene decimales,
     `inputmode="numeric"` en dinero cuando tiene 0 decimales (`inputmode`);
     `type="email"` y `type="tel"` (`input-type`).
   - Revisión: `enterkeyhint`, salvo en las líneas de Nueva venta, que ya prueban las
     pruebas de sales.md. El teclado se pide sólo por resultado: el campo con foco queda a la
     vista y el botón de guardar se alcanza scrolleando. El meta viewport es el del shell
     instalado; nadie lo cambia fuera de #77 (ADR-0028).
4. **Formularios y hojas** (revisión en su conjunto; sus controles caen bajo las reglas
   chequeadas de toque, campos y legibilidad).
   - Una hoja con campos o con una lista ocupa toda la pantalla en el celular, con "Cerrar"
     arriba; su acción principal queda fija abajo, al alcance del pulgar, mientras el
     teclado está cerrado (fijarla sobre el teclado lo decide cada pantalla, como Nueva
     venta, ADR-0028).
   - Un formulario de Settings que se guarda con un botón principal lo tiene fijo abajo
     mientras el teclado está cerrado, sea el formulario corto o largo, con `PinnedActions`.
     Sus errores y el Offline notice van arriba del botón. El botón nunca tapa contenido y los
     toasts se ubican arriba de él. Una pantalla que guarda con cada toque no lleva botón. Las
     únicas excepciones son las de `docs/product/navigation.md`, "Excepción conocida". Los
     pasos del Onboarding todavía no lo tienen; eso no es una excepción a **Pinned main button**.
   - Fuera de una `Sheet`, esa fila es fija y se mide; no es sticky. Una fila sticky se suelta
     donde termina el formulario, y después del formulario puede haber contenido; al ser fija
     no ocupa lugar, así que se mide su alto para reservarlo abajo. ADR-0062 cubre sólo la
     `Sheet`.
   - Una hoja es una entrada del historial: el "atrás" del sistema y Escape la cierran, y el
     scroll de fondo está bloqueado (ADR-0027).
   - Una confirmación ("Antes de borrar", "¿Descartás la venta?") es un diálogo corto con dos
     botones de al menos 44 px, no una hoja. Escape y el "atrás" del sistema la descartan
     como su "No".
   - Una pantalla de entrada (Entrar, NegocioNuevo, Invitacion, Reset) es una pantalla, no
     una hoja: mantiene su columna centrada y todas las demás reglas le valen completas.
5. **Disposición.**
   - Chequeado: ningún scroll horizontal de la página a 320 px ni al 130 % (246 px CSS)
     (`h-scroll`); un nombre largo se corta con puntos suspensivos (`name-overflow`); una
     cifra nunca se parte en dos renglones y el "$" nunca queda solo en un renglón
     (`figure-split`), probado con el dato de la revisión: un nombre de 60 caracteres y
     cifras de nueve dígitos.
   - Revisión: listas, no tablas, en el celular.
6. **Gestos.**
   - Chequeado: `overscroll-behavior: none` en `html` y `body` (`overscroll`).
   - Revisión: el "atrás" del sistema sigue el historial (ADR-0027); las regiones con scroll
     usan `contain` (accounts.md).
7. **Carga** (chequeada), con la API retenida:
   - el área de contenido tiene la forma de su diseño final y lleva `aria-busy="true"`
     (`blank-while-loading`, `aria-busy`);
   - ninguna frase fija de estado vacío aparece hasta que llega la respuesta
     (`false-empty`), y el estado de carga no tiene ningún dígito ni símbolo de moneda
     (`data-while-loading`);
   - cuando llegan los datos el chrome se mueve 0 px (`chrome-shift`) y el área de contenido
     como mucho `CONTENT_SHIFT_PX` (`content-shift`);
   - un toque en el guardar de Nueva venta, en el de Registrar cobro y en "Entrá" de Entrar
     muestra su estado pendiente al instante (`pending-state`).

   Revisión: una frase fija nueva de vacío o sin actividad va en
   `web/src/screens/emptyStates.ts`; las pantallas la leen de ahí y el chequeo prohíbe
   cada frase de ese archivo mientras cargan los datos. Una copia literal en una pantalla
   rompe su prueba.
8. **Legibilidad** (chequeada).
   - Todo texto tiene al menos 4,5:1 contra su fondo efectivo, en los dos temas, sin la
     relajación para texto grande (`contrast`); un fondo que la cuenta no puede probar se
     informa, nunca se aprueba (`contrast-unprovable`). Ningún texto mide menos de 12 px,
     sin excepción (`text-size`).
   - La etiqueta de un control deshabilitado queda exenta; un motivo escrito al lado, no.
     Los tokens sólo de ícono (las flechas `--tenue`) no se miden.
   - La tabla de contraste de arriba sigue siendo la guarda de los tokens (ADR-0029); lo que
     manda para lo que una persona lee es el chequeo sobre el DOM (ADR-0048).

**Formularios, hojas y rutas nuevos** (revisión): un formulario, hoja, confirmación o
estado compartido de `Estados` nuevo se suma a los estados que recorre el chequeo
(`WalkState`, en `web/src/mobile-standard/states*.ts`) para que lo visite; una ruta nueva
se registra en `scripts/design/screens.json`, y una ruta del front que falte ahí rompe el
chequeo. Un paso que no llega a su pantalla se informa como `unreachable`, nunca se saltea.

**La lista de infractores.** Lo que la app incumple hoy se lista, nunca se saltea:
`web/src/mobile-standard/offenders/<regla>.json`, un archivo por regla, cada entrada una
pantalla, una regla, un elemento y un issue (los números permitidos son `AREA_ISSUES`, en
`web/src/mobile-standard/offenders/index.ts`: una entrada existente conserva su issue de
área, y un hallazgo nuevo cita el seguimiento abierto para él), con `sizes` y `themes` opcionales. En lugar de
`screen`, una entrada puede dar `screens`, una lista no vacía de nombres (nunca los dos), que lista
cada celda para todas ellas. Sólo puede achicarse: la corrida falla ante un
infractor nuevo, ante una entrada cuya celda ya pasa y ante una entrada sin número de issue
válido. Sólo crece por un canje, por las celdas reales de una fila nueva del registro de
pantallas o por las celdas de una pantalla, un tamaño y una regla que se juzgan por primera vez
(las condiciones están en `docs/product/gate.md`). No consulta ninguna red; quien revisa comprueba que el número sea un issue de área
real y abierto. Un issue de área no está terminado mientras sus pantallas sigan en la lista.
Vale sólo para el dato y la fecha fijos (ADR-0048); cambiar cualquiera de los dos es
cambiar las listas, en el mismo diff.

**Se adjunta.** Todo PR de un área (uno cuyo issue esté en `AREA_ISSUES`) adjunta el resultado del
chequeo: el proyecto `mobile` de `npm --prefix web run e2e` y los conteos de infractores
que imprime `scripts/design/compare.sh` (con `COMPARE_MOBILE=1` corre también el chequeo).
El teclado real y la prueba en un celular real siguen siendo a ojo (accounts.md, ADR-0028).

## Íconos y texto

La misma regla que [`docs/product/icon-and-text-rule.md`](../icon-and-text-rule.md),
dicha igual. Decide cómo se rotula cada cosa, nunca qué hace: ninguna acción, ruta,
orden, confirmación ni texto de aviso cambia por ella.

**Qué forma toma cada control.** Las dos listas son cerradas: agregar a una cambia
esta regla, nunca una pantalla suelta.

- **Sólo ícono**: borrar ("Borrar…"), buscar ("Buscar"), cerrar ("Cerrar"), editar
  ("Editar") y compartir ("Compartir") sólo donde no es la acción principal de la
  pantalla.
  - El nombre accesible es la palabra de hoy, exacta, y el blanco mide 44 px como
    mínimo.
  - Estar en la lista permite el ícono solo, no lo exige: la acción principal de una
    pantalla lleva siempre su texto.
  - Cerrar es una sola forma en todo formulario y hoja: el ícono, con el nombre
    "Cerrar". Volver no es cerrar: sigue siendo "‹ <padre>".
  - "Más info" (la "i") es el único ícono solo fuera de esta lista.
- **Sólo texto**: enlaces, las dos respuestas de una confirmación, el envío de un
  formulario u hoja, las opciones entre las que se elige (pestañas de período,
  Efectivo · Transferencia · Debiendo, Claro · Oscuro…) y Deshacer.
- **Ícono + texto**: todo lo demás. El ícono al lado de una palabra es decorativo
  (`aria-hidden`), así que el nombre accesible sigue siendo la palabra.
  - **Crítica**: "Eliminar variedad" (`tacho`) es ícono + texto en contorno de 2 px,
    sin relleno, con texto e ícono en `--critico` (texto general: filas de la tabla de
    arriba). El relleno `--critico` con `--critico-texto` queda sólo para la respuesta
    de una confirmación. Dibujada en `pantallas/VariedadDetalle.dc.html`.
- **Aviso tocable**: un aviso que el vendedor toca para abrir lo que señala, como
  "Seguí con la configuración" en Inicio. No es una fila de acción ni un control de
  ninguna de las dos listas, y no las cambia.
  - Conserva su tarjeta tal como está diseñada: su fondo, sus esquinas redondeadas y
    su propio relleno, sin el espaciado ni el divisor de una fila.
  - Su frase lleva el significado, y su nombre accesible es su texto visible.
  - Su flecha es la marca decorativa de que abre algo; no lleva otro ícono, y el ícono
    de atención sólo si la lista de avisos de la regla lo nombra.
- La barra, la barra lateral, Más y la lista de Configuración llevan siempre ícono +
  texto, y dos entradas de un mismo menú nunca comparten ícono.

**Largo del texto siempre visible.** Ayuda o aviso: una frase de 80 caracteres como
máximo. Estado vacío: título de 40 como máximo, una línea de 80 y su acción. Los
rechazos en línea apuntan a 80 pero conservan lo que hay que corregir, y nunca van
detrás de "Más info". Las consecuencias que el vendedor no esperaría quedan visibles,
en corto. El largo se mide en la copia en español tal como se ve, con los datos de
`SAMPLES` (`web/src/copy/limits.ts`: los peores casos) y lo comprueba
[`copyLimits.test.ts`](../../../web/src/copy/copyLimits.test.ts).

**Qué va detrás de "Más info".** Sólo el cómo o el porqué, en el lugar, bajo la línea
que explica; nunca una consecuencia, el arreglo de un rechazo ni un estado. Siempre
abre cerrado, no se recuerda y no cuenta como cambio sin guardar.

**La familia.** Trazo de 1,6 y 22 px, siempre, dibujado una vez en
`web/src/components/Icono.tsx`; el ícono no recibe tamaño ni trazo, y ningún trazo
propone el suyo. Nunca emoji como ícono de interfaz. Cada ícono se nombra por su
`NombreIcono` (en [`componentes.ts`](componentes.ts)); `Icono.tsx` y `componentes.ts`
nombran el mismo conjunto, y `tests/test_design_icons.py` falla si difieren o si un
trazo se sale de la regla. Un nombre ya dibujado se reutiliza antes de agregar otro,
y uno nuevo entra sólo cuando una pantalla lo usa.

## Chips o Selector

A set that can hold an option the app did not ship with, today or under a decision already taken, is chosen with the Selector, never chips. Only fixed sets may be chips.

Un ejemplo de cada clase: Expense categories → Selector (el negocio agrega las suyas); Today · Week · Month → chips (la app los trae y no crecen). Los chips toman sus opciones solo de un Fixed set declarado en `web/src/components/fixedSets.ts`, con un motivo. El Selector está dibujado en [`pantallas/Componentes.dc.html`](pantallas/Componentes.dc.html) y definido en [`docs/product/selector.md`](../selector.md).

## Reglas de negocio que viven en el código

- **Precios históricos.** Una venta usa el precio que regía el día de la venta,
  aunque después se cambie. Nunca se edita un precio viejo (`precioVigente`).
- **Orden de las reglas de precio**, siempre una sola y siempre visible:
  `regalo → especial → VIP → por cantidad → lista`.
- **Precio especial**: se carga el total de la línea y se deduce el precio por
  gramo, no al revés.
- **Cobros**: se imputan a la venta impaga más vieja (`imputarCobro`).
- **Las compras de Stock no son gastos**: son entradas de stock. Los gastos son
  insumos, packaging, envíos y otros.
- **La caja puede dar negativa** en un período con una compra grande. Se muestra,
  no se tapa.
- **Multi-negocio**: todo extiende `DelNegocio`. Ninguna consulta cruza negocios.

**Quién manda.** El backend calcula y guarda el precio de cada línea al
registrar la venta (ADR-0003) y es el que imputa los cobros. `precios.ts` sirve
para mostrar el cálculo en vivo antes de guardar; si alguna vez difiere, vale lo
que devuelve el backend.

## Confirmado con el negocio

**El cliente VIP paga el precio "por cantidad" sin llegar al mínimo de gramos.**
Decidido en el grill del 02/10/2026 (issue #3). Está aislado en la función
`precioVip` de `precios.ts`.

## Verificado

Los cinco `.ts` compilan con `tsc --strict`. Las reglas de precio, los formatos
y la imputación de cobros pasan 24 pruebas de comportamiento.
