---
status: draft
---
## Goal

Que el Bulk minimum lo alcance la Sale entera y no cada línea, según la decisión del dueño del 2026-12-08. Es para la vendedora que registra en el teléfono un pedido con varios Products. Las cantidades de las líneas que pueden recibir un Bulk price se suman (la Bulk basis), y cada línea toma el Bulk price de su propio Product cuando esa suma llega al Bulk minimum de su Product. El dominio, la vista previa web y New sale con ruta usan la misma suma en un solo diff, así que la vista previa y lo registrado nunca discrepan.

## Acceptance criteria

- Una Sale de 5 A + 5 B (List 14000, Bulk 13000, mínimo 10 en cada uno) muestra 13000 en las dos líneas y un total de 130000 en New sale, y la Sale guardada coincide.
- La Bulk basis suma las cantidades de las líneas que no son Gift, no tienen Special price, tienen un Bulk price en la fecha de la Sale y una cantidad por encima de 0.
- En la Bulk basis, las líneas del mismo Product suman juntas y una línea cotizada por su Customer type suma.
- La suma es exacta en centésimos y nunca se redondea: 4,99 + 5,01 llega a un mínimo de 10.
- Cada línea se compara con el Bulk minimum de su propio Product y toma el Bulk price de su propio Product; su total y su Special price siguen usando su propia cantidad.
- La precedencia no cambia: Gift, después Special price, después el menor entre Customer type, Bulk y lista. Un empate tipo–Bulk se guarda como el tipo, y con Bulk price apagado cada línea toma lista o el precio de su tipo.
- La nueva regla nunca sube un precio. Con Bulk price apagado, o sin Bulk price ese día, cada línea se cotiza como antes.
- Una línea sin precio ese día y con Special price se cotiza "special" y suma 0. Sin precio y sin Special price, el registro se rechaza con NoPriceThatDay; en la vista previa esa línea queda sin precio y las demás se siguen cotizando.
- En la vista previa, una línea a medio tipear, con un Special price inválido o un Gift con monto queda sin precio, suma 0 y no cambia a las otras líneas.
- `Sale.record` calcula `bulk_basis` una sola vez, sobre las líneas tal como llegan y antes de cotizar. `price_line` recibe `bulk_basis` como argumento obligatorio, sigue siendo el único lugar que rechaza, y el orden de los errores no cambia.
- `bulkBasis` es la única suma del front y usa el mismo filtro que el dominio. `priceLines` devuelve `{ id, pricing | null }[]` en el orden de entrada, y `priceSale` es un envoltorio fino que la llama.
- New sale cotiza con una sola llamada a `priceLines` por dibujo, y solo cuando los Products cargaron con éxito, las llaves respondieron y no hay una nueva cotización en curso. Un cambio de fecha con las dos consultas retenidas nunca muestra un List price antes de que respondan.
- Los tests de componente de New sale muestran:
  - agregar la segunda línea pasa las dos a Bulk;
  - sacarla devuelve la otra a lista;
  - las líneas Gift y Special price no suman ni cambian;
  - una tercera línea a medio tipear deja a las otras en Bulk.
- La matriz compartida `web/src/sales/pricing-matrix.json` cumple todo esto:
  - los casos por línea llevan una base explícita igual a su cantidad;
  - una sección `sales` corre por `Sale.record` en pytest y por `priceLines`/`priceSale` en vitest, con todos los casos del pedido;
  - los casos solo de vitest cubren líneas a medio tipear y un Special price inválido.
- Un pin del puerto de import muestra que una Sale de planilla de una sola línea en el mínimo, y otra debajo, conservan su regla y su total. No hay migración.
- Una línea que llega a Bulk por la suma muestra la misma insignia "bulk" y el mismo Bulk price por gramo que cualquier línea bulk. No hay control ni texto nuevos, y `newSalePricingGuard` no cambia.
- `CONTEXT.md` (Sale line, Bulk price, Bulk minimum, Bulk basis), `docs/product/sales.md` y el docstring de `price_line` dejan de decir que el mínimo se mide por línea.
- CI: pytest, vitest y e2e en verde. mypy --strict, ruff, tsc y oxlint limpios, sin nada silenciado.

## Out of scope

- `NuevaVentaProductos` y `productRows`, que siguen por línea (`rowPrices` con un paso de línea, `pricedLineOf` con una sola línea): son de la parte 2 de GH-1329.
- Cualquier pista o texto sobre por qué una línea está en Bulk o cuánto falta para el mínimo.
- Cambiar el respaldo NO_RULES cuando falla la consulta de las llaves, o testearlo.
- Volver a cotizar Sales registradas, y cualquier migración.
- Descuentos, controles, configuraciones o textos nuevos.

## Decisions

- Una línea que llega a Bulk solo por la suma se ve igual que cualquier línea bulk, en New sale, en el detalle y en el Sale bill, sin explicación.
  - Reason: la insignia y el precio ya dicen lo que se cobró, y una explicación agrega texto y dibujo sin valor probado.
- La regla "lo registrado no se mueve" vale para toda acción posterior (asignar un Customer, borrar otra Sale o un Payment, cambiar precios o llaves, una Spreadsheet import), no solo para el deploy.
  - Reason: la Pricing rule se guarda con su precio al registrar y nunca se recalcula (ADR-0003).
- Solo cambian New sale con ruta y su vista previa. La lista de productos de New sale queda para la parte 2.
  - Reason: ninguna ruta la monta hoy, así que ninguna vendedora ve una vista previa que discrepe con lo registrado.
- Cuando la consulta de las llaves falla, la vista previa sigue cotizando con las dos llaves apagadas, sin test. Va como hallazgo a su propio issue.
  - Reason: decisión del dueño; arreglarlo es otro trabajo y no bloquea este.
- Se agrega al glosario el término Bulk basis para la suma de la Sale.
  - Reason: el código introduce `bulk_basis`/`bulkBasis`, y la regla necesita un nombre propio para no confundirse con el total de la Sale.

## Risks

Si el filtro de `bulk_basis` (dominio) y el de `bulkBasis` (front) divergen, la vista previa y lo registrado discrepan sin avisar. La sección `sales` de la matriz compartida es el control.
El e2e puede dar un falso positivo o un flake si afirma la vista previa antes de que se vaya `aria-busy`.
Si algún doc de producto que no es `sales.md` repite la regla por línea, queda desactualizado.

## Screens

none

## Slices

### whole-sale-bulk-minimum

#### Acceptance criteria

- El dominio (`bulk_basis`, `price_line` con `bulk_basis` obligatorio, `Sale.record`) y el front (`bulkBasis`, `priceLines`, `priceSale`, New sale) aplican la Bulk basis de la Sale entera con el mismo filtro.
- La sección `sales` de `pricing-matrix.json` pasa en pytest y en vitest con todos los casos del pedido.
- Los tests de componente de New sale, el pin del puerto de import y el e2e de 5A+5B pasan.
- `CONTEXT.md`, `docs/product/sales.md` y el docstring de `price_line` reflejan la regla de la Sale entera.
- pytest, vitest y e2e en verde. mypy --strict, ruff, tsc y oxlint limpios.

#### Risks

- preview-domain-filter-divergence
- e2e-asserts-before-aria-busy-clears
- stale-per-line-wording-in-other-docs
