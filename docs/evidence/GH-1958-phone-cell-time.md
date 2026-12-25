# GH-1958: en qué se va el tiempo de una celda del control de teléfono

Fecha: 2026-12-24.

## Resultado

No se cambió ninguna espera, y **no** porque se haya demostrado que no conviene. En claro, con la
máquina menos cargada, la espera cubierta es el 10,09% de la celda: el corte temprano (menos del
10%) no se cumple. Los pasos 3 y 4 (el cambio y las corridas de comparación) quedaron sin hacer:
la máquina no ofreció las condiciones y se agotó el límite de turnos.

El tema oscuro no se midió en una máquina tranquila y no se saca ninguna conclusión sobre él. Por
decisión humana (GH-1958) la tarea se cierra solo con la medición, sin cambiar esperas: lo que se
podría recortar ronda el 10% de una celda y no justifica medir más.

## Máquina y comandos

Linux 7.0, 16 núcleos, compartida con otros trabajos (carga 3,5 a 27). Playwright fijado a dos
núcleos, un worker, contra `web/dist` del mismo árbol. Desde `web/`:

```
# claro, 432 s
PROBE_OUT=<archivo> taskset -c 0,1 npx playwright test --project=mobile --workers=1 \
  --timeout=1800000 -g "phone standard at 375x812, claro"
# oscuro, 565 s
PROBE_OUT=<archivo> taskset -c 0,1 npx playwright test --project=mobile --workers=1 \
  --timeout=1800000 -g "phone standard at 375x812, oscuro"
# claro cortada a 600 s
PROBE_OUT=<archivo> taskset -c 0,1 npx playwright test --project=mobile --workers=1 \
  -g "phone standard at 375x812, claro"
# claro sin traza (sin resultado)
PROBE_OUT=<archivo> taskset -c 0,1 npx playwright test --project=mobile --workers=1 \
  --timeout=1800000 --trace off -g "phone standard at 375x812, claro"
```

`--timeout=1800000` es solo para medir; el valor del archivo de configuración no cambió.
`PROBE_OUT` lo lee una sonda temporal que no se commitea. El parche de la sonda y los registros
crudos quedaron fuera del repositorio, en `.agentic/kept/GH-1958/` (`phone-cell-time-*`).

`performance.now()` avanza en la página aun con `setFixedTime`.

## Tiempo por celda

| Celda | Carga | Duración | Resultado | Violaciones | Cubierto |
|---|---|---|---|---|---|
| claro | 3,5 a 9,7 (media 5,9) | 432,0 s | pasó | 319 | 43,6 s = 10,09% |
| oscuro | 22 a 27 | 565 s | pasó | 321 | 43,6 s = 7,7% |
| claro | 14 a 27 | cortada a 600 s | timeout | 319 | 43,6 s = 7,2% |

Las dos filas cargadas no sirven para decidir: la carga alarga la celda y achica el porcentaje.
En la claro cortada, el timeout llegó durante el último tap pendiente (la lista de pasos termina en
`CobroDesdeClientes pending`; `Entrar pending` terminó después del corte).

No hay "después": no se cambió ninguna espera. La máquina nunca estuvo libre del todo: durante la
celda claro de 432 s hubo en promedio 1,5 procesos pesados de otros trabajos.

## Reparto de la celda claro de 432 s (segundos)

| Parte | s |
|---|---|
| Abrir la pantalla | 113,8 |
| `settle` | 142,7 |
| `quiet` (246) | 100,7 |
| Pasos del registro | 38,5 |
| Colectores (`raw-control` 11,5) | 18,9 |
| Huella de la sonda | 2,6 |
| Chrome | 1,9 |
| Esperas con la API retenida | 1,3 |
| Total de los 193 `test.step` | 424,7 |

Pantallas más lentas: OnboardingVariedad 5,7 s, OnboardingListoTexto130 5,7 s, OnboardingListo
5,6 s, OnboardingPrecio 5,6 s, OnboardingVariedadTexto130 5,6 s,
ConfiguracionMediosPagoArchivados (estado) 3,9 s, Productos 3,4 s, EntradaStockSinEntradas 3,3 s,
VariedadArchivada 3,3 s, NuevaVenta 3,1 s.

## Tope de 8 s de `quiet`

Ninguna página lo alcanzó; en la celda claro de 432 s la espera más larga duró 495 ms.

## Ahorro máximo posible

El cambio permitido es que `quiet`, en una visita sin pasos, cuente la quietud ya transcurrida:
109 recolecciones, 43,6 s. Apenas supera el 10% en claro, y para conservarlo el ahorro real tiene
que llegar al 10% en los dos temas y superar la diferencia entre dos corridas sin cambios.

Las 137 recolecciones después de un paso no se tocan; en 6 había un `fetch` en vuelo al empezar
`quiet`.

## Costo de la traza

No se midió. Hubo tres intentos con el último comando de arriba. Dos se cortaron porque la carga
volvió (18:51, carga 11,9 con 10 procesos pesados; 18:59, carga 9,4 con 3). El tercero arrancó a
las 19:21:01 y no terminó: su registro llega a las 19:25:03 y no tiene resultado. Por la misma
decisión humana no se hacen más corridas.

## Lecturas de carga

Entre las 17:03 y las 18:03 nunca hubo 90 s seguidos con carga menor que 5 y ningún proceso ajeno
pesado. Las lecturas de esa hora no se guardaron: `phone-cell-time-aborted.log` solo anota que
la espera de 3615 s terminó a las 18:03:49 sin arrancar. Las lecturas guardadas empiezan a las
18:04:12, en `.agentic/kept/GH-1958/phone-cell-time-waiting.log`; en los cinco tramos de diez
minutos desde las 18:00 el promedio fue 8,9, 7,5, 10,6, 5,0 y 6,1.

Falta además una segunda corrida por tema: no se sabe qué huellas son inestables.
