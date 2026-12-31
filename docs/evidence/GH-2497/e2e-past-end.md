# Una fila deslizada más allá de su final: `slidingRowEdge.spec.ts`

El estiramiento está **simulado**, porque el motor (Chromium) no puede estirar un contenedor con scroll: en la fila abierta se apaga el snap, se agrega un hijo vacío de 40 px y se desliza 40 px más. **No se vio en un iPhone real.**

## Comando

```
npm --prefix web run e2e -- e2e/slidingRowEdge.spec.ts
```

El script reconstruye el front en cada corrida.

## Sobre la base (`SlidingRow.css` de 194708346, con el spec nuevo)

Fallan los seis. En todos, los guards de la simulación y los controles de geometría y de fila cerrada pasan; los únicos errores son los de color, en los tres estados, y el color leído es el del fondo de la página.

Todos los tests se llaman `the last action's colour reaches the screen edge past the row's end (<tema>, <ancho> px)`.

| Test | Leído después de la acción | Fondo de la página | Relleno esperado: disponible y presionada | Relleno esperado: no disponible |
|---|---|---|---|---|
| (light, 320 px) | rgb(246, 247, 245) | rgb(246, 247, 245) | rgb(30, 107, 71) | rgb(226, 241, 232) |
| (light, 390 px) | rgb(246, 247, 245) | rgb(246, 247, 245) | rgb(30, 107, 71) | rgb(226, 241, 232) |
| (light, 430 px) | rgb(246, 247, 245) | rgb(246, 247, 245) | rgb(30, 107, 71) | rgb(226, 241, 232) |
| (dark, 320 px) | rgb(14, 20, 17) | rgb(14, 20, 17) | rgb(92, 197, 148) | rgb(31, 58, 44) |
| (dark, 390 px) | rgb(14, 20, 17) | rgb(14, 20, 17) | rgb(92, 197, 148) | rgb(31, 58, 44) |
| (dark, 430 px) | rgb(14, 20, 17) | rgb(14, 20, 17) | rgb(92, 197, 148) | rgb(31, 58, 44) |

El control de geometría (ancho desplazable y punto de reposo) y el de fila cerrada **pasan sobre la base a propósito**: cuidan que el arreglo no los cambie.

## Con el arreglo

`6 passed`.

## Capturas

Tomadas con la misma simulación y el arreglo puesto, a escala 3x, con nombres inventados.

- [`past-end-390-light.png`](past-end-390-light.png) y [`past-end-390-dark.png`](past-end-390-dark.png): «Collect» llega al borde de la pantalla como un solo bloque. El icono y la palabra conservan su tamaño y su lugar dentro del botón.
- A 320 y 430 px, claro y oscuro (no se suben al repo), se ve lo mismo, sin línea entre el botón y la sombra. A 320 px el nombre de la fila aparece cortado con puntos suspensivos.
- También se miraron la acción no disponible y la presionada en los tres anchos y los dos temas. La no disponible es un bloque `--acento-suave` sin costura. En la presionada el anillo `--papel` queda dentro del botón y, pasado el botón, sigue el mismo relleno a toda la altura.
- En los píxeles de las capturas 3x, el relleno ocupa las mismas filas dentro del botón que en la franja que sigue: no hay una línea de subpíxel.

## Texto para el PR

On the phone, the last action of a sliding row now carries its own colour to the screen edge when the row is pulled past its end. The stretch in the browser test and in the captures is **staged**, because Chromium cannot stretch a scroller, and the result has **not been seen on a real iPhone**. Captures at 390 px: [light](https://github.com/GonzaloZevallos/apostrophe/blob/4b376ce0f887060f41a24ad5b382379ef3ee7a04/docs/evidence/GH-2497/past-end-390-light.png?raw=true) and [dark](https://github.com/GonzaloZevallos/apostrophe/blob/4b376ce0f887060f41a24ad5b382379ef3ee7a04/docs/evidence/GH-2497/past-end-390-dark.png?raw=true).
