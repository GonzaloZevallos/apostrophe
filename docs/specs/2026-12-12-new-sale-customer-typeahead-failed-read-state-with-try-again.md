---
status: draft
---
## Goal

Darle al Customer typeahead de New sale (`web/src/screens/ventas/CustomerTypeahead.tsx`, creado por #1432) las dos guardas que le faltan, para que quien vende pueda elegir al Customer correcto aunque la lista no cargue o vuelva de otra ventana o app.

- **Lectura fallida sin datos:** muestra el aviso que ya existe, \"Customers did not load.\", con \"Try again\". Try again lee una sola vez y deja el foco en el campo.
- **Foco de ventana:** salir de la ventana y volver no suma lecturas.

Sin estas guardas, el typeahead sería un paso atrás respecto de la Customer search Sheet cuando #1404 lo monte.

## Acceptance criteria

- Una primera lectura fallida, sin datos, muestra \"Customers did not load.\" y \"Try again\", tomados de `SALES_TEXT.customerSearch`, sin ninguna clave nueva en el Copy module.
- Un toque en Try again suma exactamente una lectura y deja el foco en el campo del typeahead.
- Mientras corre la lectura de Try again, el estado de carga del typeahead reemplaza al aviso y lo tipeado se conserva. Un éxito muestra filas o coincidencias, y una segunda falla vuelve a mostrar el mismo aviso.
- Una relectura fallida sobre filas ya cargadas conserva las filas, sin aviso y sin progressbar.
- Salir de la ventana (`document.hasFocus` en falso al perder el foco) y volver al campo suma 0 lecturas.
- Mover el foco a otro lugar dentro de la app y volver al campo sigue leyendo.
- La decisión de qué se muestra (filas, carga o falla) sale solo de `searchView`, sin una regla de estado nueva en el componente.
- El aviso reusa `AvisoAmbar` y el `Boton` de variante link, sin ningún elemento visual nuevo.
- `CustomerTypeahead.tsx` sigue en `web/scripts/docs/front-exclude.json` y ningún módulo lo importa.
- `CustomerTypeahead.test.tsx` cubre la primera lectura fallida con Try again, la relectura fallida sobre filas y el ida y vuelta de la ventana.

## Out of scope

- Montar el typeahead en una ruta o en el registro de New sale: es de la parte #1404.
- Cualquier texto nuevo o un cambio en el aviso de falla.
- Cambios en la Customer search Sheet.
- Design capture y verificación en el teléfono, porque el componente no está montado.

## Decisions

- Mientras corre la lectura de Try again, el estado de carga reemplaza al aviso y lo tipeado se conserva.
  - Reason: es lo que ya hace la Sheet (GH-1013), y así se cumple que el reintento nunca termina en un campo en blanco ni en una carga que no termina.
- Poner el foco y releer en Try again suman, entre los dos, exactamente una lectura.
  - Reason: el éxito se mide como una sola lectura nueva, y el foco que pone Try again no debe disparar una segunda lectura por la guarda de foco.
- Una falla se muestra solo cuando no hay nada para elegir.
  - Reason: es la única situación en que quien vende puede o necesita actuar. Sobre filas cargadas, todavía puede elegir.
- El componente sigue sin montar y en `front-exclude.json`.
  - Reason: D-62e6dc23 lo permite, y la parte que lo monta (#1404) quita la entrada.

## Risks

- Que el foco que pone Try again dispare una lectura extra por la guarda de foco y rompa el \"exactamente una lectura\".
- Que el componente pase el límite de 400 líneas escritas a mano, el motivo por el que esta parte se separó de #1432.
- Esta parte depende de #1432: no se puede construir hasta que el componente exista.

## Screens

El aviso de falla del typeahead es un estado visible, pero el componente no está montado y reusa el aviso aprobado sin dibujo el 2026-12-08 (GH-1013). Las pantallas, si hacen falta, salen de la etapa de diseño.

## Slices

### typeahead-failed-read-and-focus-guard

#### Acceptance criteria

- Una primera lectura fallida sin datos muestra \"Customers did not load.\" y \"Try again\" de `SALES_TEXT.customerSearch`.
- Try again suma exactamente una lectura, deja el foco en el campo y, mientras corre, muestra el estado de carga conservando lo tipeado.
- Una relectura fallida sobre filas cargadas conserva las filas, sin aviso y sin progressbar.
- Salir de la ventana y volver suma 0 lecturas, y un cambio de foco dentro de la app sigue leyendo.
- `CustomerTypeahead.tsx` sigue en `front-exclude.json` y no se agrega ninguna clave al Copy module.

#### Risks

- double-read-on-retry-focus
- hand-written-line-cap
