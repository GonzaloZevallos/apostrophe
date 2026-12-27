# GH-1908: por qué la captura de `VariedadArchivada` falla

Medido el 2026-12-26 sobre el commit `960e1c8aeae90f889a4ba3ccf1546c62f7d05e94`, en el contenedor `mcr.microsoft.com/playwright:v1.63.0-noble`, a escala 1 (1 px de dispositivo = 1 px CSS), viewport 390 x 844. Acá no se corrige nada.

## Caso

**Redondeo (`Rounding`).** Sólo difiere una altura, por 0,0000019 px CSS (menos de 1/128), los píxeles son idénticos (excluidos los elementos fijados y la sombra del botón `+`, ver [Comparación de píxeles](#comparación-de-píxeles)) y se leyeron todos los cuadros planeados (2 de 2, `complete`).

## Comando y nota

```
scripts/design/screen-images.sh --out <dir>      # sin --apply
```

Se corrió dos veces y **fallaron las dos (2 de 2)**. La fila imprimió lo mismo en el log y en `index.json` en ambas:

```
VariedadArchivada: lo construido no se pudo capturar: shot: the page changed while it was shot (built); difference (built): first miss at frame 1 at offset 274; frames read 2 of 2, complete; failing: height 1 (largest 0.0000019073486328125); path #1: height 4.125 -> 4.124998092651367 at frame 1
```

En cada corrida fue la única fila con `no se pudo capturar`.

## Qué lectura falló, qué elemento y por cuánto

- **Lectura:** el cuadro 1, con la página desplazada 274 px. La segunda lectura de arriba y el cuadro 0 coincidieron con la primera.
- **Elemento:** `path #1`, el segundo `path` sin clases de la página. Su cadena es `path < svg < span.boton__contenido < button.boton < div.variedad-acciones < div.cuerpo < main.pantalla`: es parte del ícono del botón «Restore».
- **Cuánto:** su altura sin redondear pasa de 4,125 a 4,124998092651367 px CSS. El ancho no cambia. No hubo otras diferencias: ni nodos reemplazados, ni cambios de cantidad, de `top`, de `scrollHeight` o de viewport, ni líneas `not failing today`.
- **Por qué la rechaza:** `snapshotInPage` redondea a 0,01 px y `shiftMiss` compara ese valor exacto. 4,125 cae justo en el borde: se redondea a 4,13, y 4,124998 se redondea a 4,12. Las dos cifras redondeadas se leyeron en la misma sesión (tabla de abajo).

## ¿Lo vería una persona en un teléfono?

No. La diferencia es de unas dos millonésimas de px CSS y los píxeles decodificados del ícono (sus filas y su caja) son iguales, a escala 1 y a escala 2. En el resto de las filas compartidas lo son al excluir los elementos fijados y la sombra del botón `+`.

No se midió en un teléfono real, ni en Safari, ni a escala 3.

## Comparación de píxeles

Los dos cuadros planeados (desplazamientos 0 y 274) no sirven para comparar el ícono: ocupa las filas 238 a 242 de la página (cinco) y a 274 ya quedó fuera de la vista. Por eso se parcheó una **copia del repo** fuera del worktree (nada de la copia se commitea):

```js
// take-shot.mjs, al final de readFrame: en cada lectura, imagen y tamaños sin redondear antes y después
await page.screenshot({ ...SHOT, path: `/out/px-${seq}.png` })
const snapshotAfter = await sizeSnapshot(page, handle)
writeFileSync(`/out/px-${seq}.json`, /* desplazamiento, tamaños y cajas, antes y después */)

// take-shot.mjs, en scrollShot, tras la segunda lectura de arriba: dos lecturas más, en el primer
// desplazamiento con el ícono entero a la vista donde su altura redondeada cambia (175), y en 0

// screenImages.mjs: `--only VariedadArchivada`; comparisons.mjs: escala 2 en la corrida de escala 2
```

La nota de las corridas parcheadas, a escala 1 y a escala 2, fue idéntica a la de arriba. Estas corridas no cuentan entre las dos del punto anterior. Las imágenes se compararon dentro del contenedor, con `pngjs`, por un script que tampoco se commitea.

Tamaños leídos en la misma sesión que cada imagen (ancho x alto sin redondear, y entre paréntesis redondeados), iguales antes y después de sacarla, en los 99 elementos, a escala 1 y a escala 2:

| Desplazamiento | `path #1` |
| --- | --- |
| 0 | 4,125 x 4,125 (4,13 x 4,13) |
| 175 | 4,125 x 4,124996185302734 (4,13 x 4,12) |
| 274 (cuadro 1) | 4,125 x 4,124998092651367 (4,13 x 4,12) |

El par 0 y 175 muestra el mismo cambio redondeado que rechaza la fila (de 4,13 a 4,12), con el ícono entero a la vista en los dos. Sin redondear, el cambio en 175 es de unos 0,0000038 px, el doble que en el cuadro 1, y sigue muy por debajo de 1/128. Resultado, comparando las mismas filas de la página:

| Comparación (0 contra 175) | Escala 1 | Escala 2 |
| --- | --- | --- |
| Filas del ícono, a todo el ancho | 0 píxeles distintos de 1950 | 0 de 7800 |
| Caja del ícono | 0 de 25 | 0 de 90 |
| Todas las filas compartidas, sin las cajas de los elementos fijados | 174 de 232726 | 898 de 931008 |
| Lo mismo, sin además la sombra del botón `+` | 0 de 231318 | 0 de 925440 |

Los 174 píxeles (diferencia máxima 10 de 255) están en las filas 764 a 769 de la página, sobre la barra inferior. Es la sombra del botón `+` (`.bar-inferior__mas`, `box-shadow`), un elemento fijado que pinta fuera de su caja; se la excluyó con un margen de 16 px CSS alrededor del botón. Las filas compartidas entre los desplazamientos 0 y 274 dan lo mismo: 0 píxeles distintos al excluir los elementos fijados y esa sombra.

## La corrida de Screen images del PR #1881

**Fue roja**, y se pudo leer: [corrida 51514560176](https://github.com/GonzaloZevallos/apostrophe/actions/runs/51514560176), intento 1, sobre la cabeza `2f801c5e` del PR, job `capture` con conclusión `failure`. Su log dice:

```
VariedadArchivada: lo construido no se pudo capturar: shot: the page changed while it was shot (built)
```

Esa versión de la captura no nombraba elementos, así que no se puede afirmar que aquella diferencia fuera la misma. No se corrió la captura en `6a199e58` ni en su padre porque la corrida se pudo leer.

## Resultado (GH-2108)

La causa se corrigió en la captura, para todas las pantallas: un ancho o un alto cambió cuando sus valores sin redondear difieren en 1/128 px o más (`resizedBy`, `scripts/design/shot.mjs`), y `snapshotInPage` ya no los redondea. La página del producto archivado no cambió.

### Antes: roja

Commit `eddf71eab` (sin la corrección), 2026-12-26, en el contenedor:

```
scripts/design/screen-images.sh --out <dir>      # sin --apply
```

Salida (estado 1; las otras 70 filas, `ok`):

```
VariedadArchivada: lo construido no se pudo capturar: shot: the page changed while it was shot (built); difference (built): first miss at frame 1 at offset 274; frames read 2 of 2, complete; failing: height 1 (largest 0.0000019073486328125); path #1: height 4.125 -> 4.124998092651367 at frame 1
retries: 0 rows, 0 attempts
```

Es la misma diferencia medida arriba. Los tests y la corrección se escribieron mientras esta corrida seguía andando: el contenedor ya había cargado los módulos sin corregir, como lo muestra la nota.

### En Chromium local

La geometría medida (el ícono de "Restaurar", desplazado, sin tamaños inyectados) sí se reproduce fuera del contenedor: sin la corrección, `takeShot` la rechaza. Es un caso de `web/src/design/take-shot.test.ts`, junto al de una banda que pasa de 4,125 a 4,124998092651367 px.

### Después: verde

Commit `22286927b` (el código final; después sólo cambió documentación), 2026-12-26, en el contenedor:

```
scripts/design/screen-images.sh --out <dir> --twice      # sin --apply
```

Estado 0. Todas las filas `ok` en las dos pasadas, `VariedadArchivada` incluida:

```
VariedadArchivada: ok
retries: 0 rows, 0 attempts
rows differing between two captures: 0 of 71
```
