# GH-2599: el deslizamiento completo de la fila que debe, con dedo real

El caso nuevo es `web/e2e/slidingRowFull.spec.ts`, sobre la fila de un deudor en Clientes, en el
teléfono. El toque es real (`Input.dispatchTouchEvent` de DevTools) y los datos son sembrados e
inventados.

## La corrida

Sobre el commit `bb3855937`, del que también salen las capturas:

`npm --prefix web run e2e -- slidingRowFull slidingRowEdge slidingRowLook customerRowPress clientesCobrar leaveWithBack cobroHoja tapBudget insets phoneChrome`

89 casos pasan y ninguno falla: `slidingRowFull` 15, `slidingRowEdge` 6, `slidingRowLook` 6,
`customerRowPress` 6, `clientesCobrar` 3, `leaveWithBack` 1, `cobroHoja` 39, `tapBudget` 7,
`insets` 2 y `phoneChrome` 4.

`npm --prefix web run e2e -- slidingRowFull --repeat-each=3`: 45 de 45 pasan.

Sin la opción `fullSlide` en la fila (quitada a mano solo para probarlo, y restaurada), fallan el
caso que abre Registrar cobro desde la fila cerrada y el del dedo quieto sobre el punto. No hizo
falta cambiar `SlidingRow`.

Al integrar, el caso nuevo ganó comprobaciones más estrictas (Collect en el borde y la fila tras
el caso de Atrás) y ahora espera a que la fila se mueva antes de medirla. El código de la app no
cambió desde `bb3855937`, así que las capturas siguen valiendo.

## Las capturas

- `half-way-{320,390}-{light,dark}.png`: dedo apoyado, fila a la mitad, Collect en el borde.
- `past-point-{320,390}-{light,dark}.png`: apenas pasado el punto, Collect junto al contenido.
- `end-{320,390}-{light,dark}.png`: la fila llevada hasta donde llega el dedo.
- `pressed-390-{light,dark}.png`: la fila abierta y quieta, con Collect presionado.

## Límites

- Solo Chromium. No se probó Safari ni un teléfono.
- El `:active` de las capturas `pressed` está forzado con DevTools.
- El caso de Atrás es un dedo que baja sobre la franja izquierda de una fila abierta y arrastra a
  la derecha: comprueba que la fila no se mueve con el dedo apoyado, que no aparece la señal y que
  no se abre nada. Al levantar el dedo la fila se cierra, como con cualquier toque fuera de la
  acción. Chromium no tiene el gesto del sistema, así que no prueba que el teléfono vuelva atrás.

## Lo que solo puede mostrar un iPhone real

- El enganche (snap) de la fila al soltar.
- La inercia de la fila, también en un deslizamiento corto y rápido.
- El estirón de la fila más allá de su final.
- Cómo se siente bajo el dedo el cambio de lugar de Collect al cruzar el punto.
