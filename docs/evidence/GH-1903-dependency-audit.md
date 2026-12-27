# GH-1903: auditoría de dependencias

Fecha de la auditoría: 2026-12-24. Commit auditado: `40252c7a54a562b138b54994dc8b4407c0951dd1`, el último que
toca un lock o un manifest. Commit base: `8ff336ff6ca0aa8ed3a3913a435818656b95bbe4`.

## Resultado

No queda ningún aviso en lo que llega al navegador ni en la API. En las herramientas del front quedan dos
avisos moderados (una sola causa, `semver`), que tienen arreglo pero no solo de lock. Ningún aviso quedó sin
versión corregida, así que no hay `docs/dependency-advisories.md`. No hay overrides ni restricciones
permanentes.

## Comandos y salida final

`npm --prefix web audit --omit=dev` (salida 0):

```
found 0 vulnerabilities
```

`npm --prefix web audit --audit-level=high` (salida 0):

```
# npm audit report

semver  7.0.0 - 7.8.5
Severity: moderate
node-semver has Regular Expression Denial of Service (ReDoS) in range parsing - https://github.com/advisories/GHSA-rfgr-cjwv-66j6
fix available via `npm audit fix --force`
Will install dependency-cruiser@18.9.1, which is outside the stated dependency range
node_modules/semver
  dependency-cruiser  8.3.0-beta-1 - 10.1.1 || 17.3.1 - 18.7.1 || 18.8.0-beta-1 - 18.8.0-beta-2
  Depends on vulnerable versions of semver
  node_modules/dependency-cruiser

2 moderate severity vulnerabilities

To address all issues, run:
  npm audit fix --force
```

`uv export --frozen --extra dev --no-emit-project -o "$TMPDIR/req.txt"` y
`uvx --python 3.13 pip-audit -r "$TMPDIR/req.txt" --disable-pip` (salida 0, sin paquetes salteados):

```
No known vulnerabilities found
```

En la base, los mismos comandos salieron con 1: `npm audit --omit=dev` daba 2 avisos altos, `npm audit` daba 8
(2 moderados, 5 altos, 1 crítico) y `pip-audit` daba 2 en un paquete.

## Inventario

"Directa" es declarada en el manifest. "Se distribuye" es lo que cubre `--omit=dev` en el front y todo lo que
no es del extra `dev` en la API.

| Paquete | Avisos (severidad) | Directa | Se distribuye | Antes | Primera corregida | Cómo se movió |
|---|---|---|---|---|---|---|
| `react-router` | GHSA-2rq8-3rm6-2w8f, GHSA-qhgm-jj2j-75wj (altas) | sí | sí | 8.4.0 | 8.5.1 | piso `^8.5.1` |
| `es-toolkit` | GHSA-mc5p-3gj7-h877 (alta) | no | sí | 1.53.0 | 1.53.1 | override temporal, ya retirado |
| `opentelemetry-api` | CVE-2026-114603 / GHSA-xcq7-p3pf-p88h, CVE-2026-126360 | no (la trae `fastapi`) | sí | 1.45.0 | 1.45.2 | `uv lock --upgrade-package` |
| `vite` | GHSA-p4f5-76q4-ffq7 (crítica); GHSA-587h-7wmj-h5pm (alta); GHSA-698v-4r3x-3vcv, GHSA-r825-w8mm-5pxw, GHSA-rq7h-c2jc-7f22, GHSA-vfpm-58rq-9qcg (moderadas); GHSA-9jrq-w75r-8gcw (baja) | sí | no | 8.3.2 | 8.3.7 | piso `^8.3.7` |
| `undici` | GHSA-xjj6-f33q-929c, GHSA-4w7w-5xrc-9h26, GHSA-2m5v-pch6-74hx, GHSA-qrxm-fqhp-jwvm (altas); GHSA-4qv8-2p9j-2685, GHSA-f72v-6w45-q472, GHSA-9fm3-97px-rjf6, GHSA-55wc-3pg8-jfw6 (moderadas) | no | no | 8.11.2 | 8.12.2 | override temporal, ya retirado |
| `parse5` | GHSA-wp8c-jm64-5g84 (alta) | no | no | 8.0.1 | 8.1.1 | override temporal, ya retirado |
| `dompurify` | GHSA-hrxw-jjj6-2g2j (alta), GHSA-qm7q-q8h9-jg8q (moderada) | no | no | 3.4.17 | 3.5.0 | override temporal, ya retirado |
| `semver` | GHSA-rfgr-cjwv-66j6 (moderada) | no | no | 7.8.5 | 7.8.6 | no se movió |
| `dependency-cruiser` | el de `semver` (moderada) | sí | no | 18.7.0 | 18.9.1 | no se movió |

`semver` queda porque `dependency-cruiser@18.7.0` la pide exacta (`7.8.5`) y está fijada sin rango en
`web/package.json`. Arreglarlo exige cambiar el manifest, y la regla para avisos moderados de herramientas es
moverlos solo si alcanza con el lock.

Cambios de versión que pidió el resolvedor, todos en la versión más baja que aceptan los rangos nuevos:

| Paquete | Antes → después | Lo pide |
|---|---|---|
| `entities` | 8.1.0 → 9.0.0 | `parse5@8.1.1` (`^9.0.0`) |
| `rolldown` y sus `@rolldown/binding-*` | 1.2.12 → 1.2.18 | `vite@8.3.7` (`~1.2.18`) |
| `@oxc-project/types` | 0.152.0 → 0.156.0 | `rolldown@1.2.18` (exacta) |
| `postcss` | 8.5.28 → 8.5.32 | `vite@8.3.7` (`^8.5.32`) |
| `nanoid` | 3.3.19 → 3.3.20 | `postcss@8.5.32` (`^3.3.20`) |

Además, `@types/react-dom` pasa de `dev` a `devOptional` en el lock (misma versión): `react-router@8.5.1` lo
declara como peer opcional.

## Capturas de pantalla

Se exportó el commit base con `git archive` a una carpeta temporal, con su propio `.venv` y `npm ci`.
Playwright no se movió. Se corrió `scripts/design/screen-images.sh --out <dir>` en la base y después en el head,
en la misma máquina y sin `--apply`, y luego
`node scripts/design/screenImagesRun.mjs compare --a <base>/capture-1 --b <head>/capture-1 --out <index.json>`:

```
rows differing between two captures: 0 of 70
```

El registro selecciona 71 filas: N = 70 más 1 no comparada. No hubo filas inestables. Las dos corridas
salieron con 1 por la misma fila, que falla igual en base y en head (hallazgo ajeno a esta tarea):

```
VariedadArchivada: lo construido no se pudo capturar: shot: the page changed while it was shot (built)
```

## Documentación generada

No se comparó: no se movió ninguna de las herramientas que la alimentan (`@redocly/cli`, `mermaid`,
`dependency-cruiser`, `pylint`, `paracelsus`, `fastapi`, `starlette`, `pydantic`).

## Build

`npm --prefix web run build` salió con 0 en el head, con el presupuesto del bundle sin cambios. En base y en
head imprime `bundle budget: unreached: no chunk reaches the charts chunk, nothing to sum`.
