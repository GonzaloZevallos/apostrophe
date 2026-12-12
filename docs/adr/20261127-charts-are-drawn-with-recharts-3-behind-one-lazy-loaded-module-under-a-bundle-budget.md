---
status: accepted
date: 2026-12-09
summary: "Los gráficos se dibujan con Recharts 3 detrás de un solo módulo cargado en diferido (ChartsImpl.tsx, único import() en load.ts) y bajo un presupuesto de bytes gzip que web/scripts/bundleBudget.ts calcula sobre el manifest de Vite; sin texto SVG, sin Tooltip, Legend ni Label, con accessibilityLayer={false} y cada segmento con trazo del token de fondo"
---

# Los gráficos se dibujan con Recharts 3 detrás de un solo módulo cargado en diferido y bajo un presupuesto de bundle

GH-1234. Este ADR deja asentado qué librería dibuja los gráficos, qué reglas de dibujo rigen, y cómo se mide
y se limita su costo en bytes.

## Decisión

1. **Recharts 3** (`recharts` en `web/package.json`) dibuja los gráficos. Alternativas descartadas: dibujar el
   SVG a mano (más código propio para mantener la geometría y la accesibilidad), y las otras librerías de
   gráficos (más pesadas o con texto y tooltips propios que las reglas de abajo prohíben).
2. **Un solo módulo**: solo `web/src/components/charts/ChartsImpl.tsx` importa `recharts` de forma estática, y
   `web/src/components/charts/load.ts` tiene el único `import()` de ese módulo.
3. **Reglas de dibujo** (`ChartsImpl.tsx` y `ChartsImpl.test.tsx`):
   - Sin `<text>` dentro del SVG y sin Tooltip, Legend ni Label de Recharts; toda palabra y cifra es HTML.
   - `accessibilityLayer={false}`, porque el botón superpuesto es la única parada de foco.
   - Cada segmento lleva trazo con el token `--fondo-grafico`.
   - Regla 3:1: los rellenos `--grafico1` a `--grafico5` llegan a 3:1 contra `--fondo-grafico` en los dos
     temas (`docs/product/design-system/README.md`, "Series de los gráficos"; la hace cumplir
     `web/src/styles/chartTokens.test.ts:30`).
4. **El spike** (`web/e2e/chartsSpike.spec.ts`) entra por `collect()` y los tres colectores:
   `GEOMETRY_COLLECTOR` (`e2e/mobile/collect.ts`), `COLOUR_COLLECTOR` (`collectColour.ts`) y `SHIFT_COLLECTOR`
   (`collectLoading.ts`). El harness (`web/e2e/charts-spike/`) lo type-checkea `tsc -b` por
   `tsconfig.spike.json`; se construye en un directorio temporal y nunca entra en `dist`.
5. **El presupuesto** vive solo en `web/scripts/bundleBudget.ts`, que es el único archivo que lee el manifest
   de Vite y suma bytes (`checkBundle`). `web/scripts/bundle-budget.mjs` es la línea de comandos y corre al
   final de `npm run build`; `build.manifest: true` está en `web/vite.config.ts`.
   - **La suma** es el conjunto de imports (tree-shaken) de `ChartsImpl` y todo chunk alcanzable por
     `imports` y `dynamicImports`, los chunks compartidos completos y cada uno una vez, sin los chunks del
     grafo estático del entry. Alcanzar `load.ts` se observa como un chunk que nombra `ChartsImpl.tsx` en
     sus `imports` o `dynamicImports`.
   - **Grafo del entry**: falla si el cierre de imports estáticos de algún chunk `isEntry` incluye el chunk
     `charts-vendor` (recharts, `d3-*`, `@reduxjs/toolkit`), y falla si no hay chunk de entrada.
   - **El techo** es `CHARTS_CHUNK_GZIP_CEILING_BYTES`: lo medido + 10 %, con tope de 120 kB gzip; si lo
     medido ya supera 120 kB, lo medido + 10 %, por la razón "lazy, phone-only, outside the initial load".
     `ceilingFor` lo calcula y un test lo mantiene igual a la constante.
   - **Medido en el spike**: 111 099 bytes gzip (`CHARTS_SPIKE_MEASURED_GZIP_BYTES`), techo 120 000 (lo
     medido + 10 % pasa el tope, así que rige el tope). La primera medición, 100 968 con techo 111 065, era una
     cota inferior solo de barra; la parte que agregó la línea desnuda (GH-1260) volvió a medir, y la línea
     sumó unos 10 kB al chunk `charts-vendor`. El gráfico de tira, si añade código de Recharts, vuelve a medir.
   - **Las cinco reglas**, con la prueba de `web/scripts/bundleBudget.test.ts`: sin alcanzar pasa; alcanzado
     y dentro pasa; alcanzado y excedido falla; alcanzado sin chunk falla; cada módulo prohibido en el grafo
     del entry falla.
   - La primera build real con el gráfico conectado es la confirmación. El techo solo se mueve bajo la misma
     regla y con una razón escrita.
6. **Una sustitución** de Recharts se justifica solo por un check de accesibilidad o de Mobile que falle.

## Comprobaciones hechas

- Build de la app antes y después de agregar el grupo `charts-vendor` con `build.manifest: true`: las claves,
  `file`, `imports` y `dynamicImports` de las 70 entradas son idénticas (la app aún no conecta el gráfico).
- El grupo lleva `includeDependenciesRecursively: false`. Con el valor por defecto rolldown mete React y
  React DOM en `charts-vendor` y el entry lo importa entero. Con `false`, toda dependencia de Recharts que
  quede fuera del patrón cae en el chunk de `ChartsImpl` y los dos chunks se importan entre sí (chunks
  circulares: el gráfico no se dibuja). Por eso `CHARTS_VENDOR_TEST` lista también las dependencias propias
  de Recharts (React excluido). `use-sync-external-store` entra solo por sus archivos `with-selector`: su
  `shim` lo usa también `react-i18next` (el entry), y dentro de `charts-vendor` haría que el entry importe
  Recharts. El entry del harness usa el `shim` como el de la app (`EntryStoreUser` en `harness.tsx`), así
  que el `shim` queda en el chunk del entry en las dos builds. Esa equivalencia entre harness y app la
  confirma la primera build con el gráfico conectado; ningún test la cubre todavía.
- Resultado del spike con ese ajuste: las ocho pruebas de `chartsSpike.spec.ts` pasan (las dos celdas
  Mobile, claro y oscuro, el presupuesto `within` y un solo chunk `charts-vendor`), sin importaciones
  circulares. La build de la app con el grupo es idéntica a la de antes (70 entradas: `file`, `imports` y
  `dynamicImports` iguales).
- `dist/.vite/manifest.json` lo sirve `SpaStatic` a quien llegue a la instalación, con o sin sesión; contiene
  nombres de chunks y rutas de fuentes del front, sin datos ni secretos.
