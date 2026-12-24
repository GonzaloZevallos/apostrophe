# GH-1958: en qué se va el tiempo de una celda del control de teléfono

Fecha: 2026-12-24.

## Resultado

No se cambió ninguna espera. Cada celda se midió una vez sobre el código sin cambios. La espera
que el único cambio permitido podía ahorrar quedó por debajo del 10% de la celda en los dos temas.

Esa conclusión es débil: la máquina estaba muy cargada (ver "Límites de la medición").

## Máquina y comandos

Linux 7.0, 16 núcleos, compartida con otros trabajos (carga 14 a 27). Playwright fijado a dos
núcleos, un worker, contra `web/dist` del mismo árbol. Desde `web/`:

```
PROBE_OUT=<archivo> taskset -c 0,1 npx playwright test --project=mobile --workers=1 \
  -g "phone standard at 375x812, claro"
PROBE_OUT=<archivo> taskset -c 0,1 npx playwright test --project=mobile --workers=1 \
  --timeout=1800000 -g "phone standard at 375x812, oscuro"
```

`--timeout=1800000` es solo para medir; el valor del archivo de configuración no cambió.
`PROBE_OUT` lo lee una sonda temporal que no se commitea. El parche de la sonda y los registros
crudos quedaron fuera del repositorio, en `.agentic/kept/GH-1958/` (`phone-cell-time-*`).

`performance.now()` avanza en la página aun con `setFixedTime`.

## Tiempo por celda

| Celda | Duración | Resultado | Violaciones |
|---|---|---|---|
| 375x812 oscuro | 565 s | pasó | 321 |
| 375x812 claro | 600 s (cortada) | timeout en el control final de Inicio, con los 193 `test.step` ya hechos (603 s) | 319 |

No hay "después": no se cambió ninguna espera.

## Reparto (segundos)

| Parte | oscuro | claro |
|---|---|---|
| Abrir la pantalla (256 veces) | 186,7 | 209,3 |
| `settle` (581) | 157,7 | 163,8 |
| `quiet` (246) | 103,3 | 104,3 |
| Pasos del registro (327) | 53,9 | 59,7 |
| Colectores (740) | 36,7 | 44,5 |
| Huella de la sonda (310) | 5,4 | 6,8 |
| Chrome (184) | 3,7 | 4,1 |
| Esperas con la API retenida (74) | 1,3 | 1,3 |
| Total de los 193 `test.step` | 556,5 | 602,6 |

Entre los colectores, `raw-control` es el más caro (22,2 s y 27,2 s). Las retenciones que
agotan los 300 ms porque la pantalla no pide nada son 4 y suman 1,2 s.

Pantallas más lentas (oscuro): OnboardingVariedad 7,3 s, OnboardingListoTexto130 7,2 s,
OnboardingListo 7,0 s, OnboardingVariedadTexto130 6,9 s, OnboardingPrecio 6,8 s (en las cinco,
entre 3,0 y 3,5 s son los pasos), VariedadArchivada 5,2 s, EstadosConfirmar 4,8 s,
EstadosSinConexion 4,7 s, Productos 4,7 s, EstadosGone 4,5 s.

## Tope de 8 s de `quiet`

Ninguna página lo alcanzó. Las 246 esperas de cada celda terminaron por la ventana quieta; la
más larga duró 606 ms.

## Ahorro máximo posible

El único cambio permitido era que `quiet`, en una visita que no corrió ningún paso, contara la
quietud ya transcurrida. Son 109 recolecciones y la quietud previa cubre 43,6 s en cada tema:

- oscuro: 43,6 de 565 s, 7,7%;
- claro: 43,6 de 603 s, 7,2%.

Las recolecciones después de un paso (137) no se tocan. En 5 de ellas había un `fetch` en
vuelo al empezar `quiet`, así que ahí la espera cumple una función.

## Límites de la medición

- La máquina no estaba libre. La espera cubierta casi no depende de la carga (es `QUIET_MS`
  por cada recolección), pero la duración de la celda sí. Con una celda de menos de 436 s, los
  43,6 s superan el 10%. En CI, con 324 a 330 s por celda, serían alrededor del 13% si la
  cantidad cubierta fuera la misma. Para decidir el cambio hay que repetir la medición en una
  máquina libre, con las corridas de comparación.
- Una sola corrida por tema: no se sabe qué huellas son inestables.
- No se midió el costo de la traza (`--trace off`).
