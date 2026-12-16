## Jobs

**Cuando** un cliente se lleva varios Products en una sola Sale y juntos llegan al **Bulk minimum**, **quiero** que cada línea cuyo Product tiene un Bulk price lo tome por su cuenta, **para** cobrar el precio por volumen que el cliente se ganó sin sacarlo de memoria ni partir la Sale. (Parte 1 de GH-1329, por la decisión del dueño del 2026-12-08: el Bulk minimum lo alcanza la venta entera, no cada línea. La regla está en docs/adr/20261208-the-bulk-minimum-is-reached-by-the-whole-sale.md).

**Cuando** registro una Sale que mezcla Products medidos en distintas **Unit**s, **quiero** que el Bulk price de cada línea dependa solo de la cantidad de la Unit de esa línea en la Sale, **para** que una cantidad en una Unit nunca habilite ni bloquee el Bulk price de una línea en otra, y no tener que corregir nunca el precio a mano. (Parte 1 de GH-1393, por la decisión del dueño del 2026-12-08: las Units nunca cuentan para el Bulk minimum de otra. Afina la historia del Brief "el total calculado con los precios de ese día, para no cotizar nunca de memoria". Esta parte solo prepara el servidor: tiene que entrar antes de que pueda existir una segunda Unit, #1347, y hoy ninguna vendedora la está esperando).

**Cuando** cambio cómo se cotiza el Bulk price, **quiero** que la regla de la Bulk basis por Unit quede fijada en la matriz compartida de cotización, en los dos arneses de tests y en los docs, **para** que la vista previa de New sale y el servidor no puedan volver a separarse sin que falle un test. (Parte 4 de GH-1566, la mitad del front de GH-1393. Protege el job anterior: lo que la vendedora ve en la vista previa es lo que el servidor registra. Sirve a la restricción del Brief de que cada capacidad tenga tests rápidos y autocontenidos. Nada visible cambia).

# Bulk basis

La cantidad de una Sale contra la que se compara el Bulk minimum de cada línea. La cotización completa de una Sale está en sales.md ("Cotización"); este archivo define solo cómo se arma la suma y cómo la usa cada línea.

Antes de la parte 1 de GH-1329, el Bulk minimum se medía por línea. Antes de la parte 1 de GH-1393, la Bulk basis era una sola suma de toda la Sale, sin mirar la Unit de cada línea. Hoy da lo mismo, porque todo Product está en gram y ninguna pantalla deja elegir una Unit. Pero en cuanto #1347 permita una segunda Unit, gramos y unidades se sumarían en una sola cifra, y una vendedora podría ganar o perder un Bulk price por otro Product de otra Unit. El único arreglo sería tipear un Special price en cada línea.

## Comportamiento

- **Una suma por Unit.**
  - La Bulk basis de una Sale es una cantidad por Unit (`QuantityByUnit`), nunca una sola suma entre Units distintas.
  - La calcula `bulk_basis` en `app/sales/domain/pricing.py`. `Sale.record` la llama una sola vez por venta, sobre las líneas tal como llegan y antes de cotizar.
- **Qué líneas cuentan.**
  - Cuentan las líneas que no son Gift, no tienen Special price, cuyo Product tiene un Current price con Bulk price en la fecha de la Sale y cuya cantidad está por encima de 0.
  - Dentro de una Unit, las líneas del mismo Product suman juntas, y también suma una línea cotizada por su Customer type.
- **Exacta.** La suma va en centésimos exactos, nunca se redondea y nunca convierte entre Units: gram y kilogram quedan separados.
- **Cómo la usa cada línea.**
  - Cada línea se compara con el Bulk minimum de su propio Product, usando la suma de su propia Unit (`basis.of(unit)`). Una Unit sin líneas que cuenten, o cuyas líneas suman 0, da 0.
  - Cada línea toma el Bulk price de su propio Product. El total de la línea y su Special price siguen usando la cantidad de la propia línea.
- **La Unit de una línea.**
  - Es la Unit del Product cuya cotización (`VarietyPricing`) dio el precio de la línea, y `LineRequest` la lleva como dato obligatorio.
  - El Spreadsheet import vende por gramo (`SPREADSHEET_UNIT`).
- **Nunca rechaza.** No lee las Pricing settings y nunca rechaza nada. `price_line` sigue siendo el único lugar que rechaza, y el orden de los rechazos no cambia.
- **Se calcula una sola vez.** Se calcula al registrar y nunca se vuelve a calcular: una Sale registrada conserva su Pricing rule y su precio, y no hay migración.
- **Nunca sube un precio.** La cantidad de una línea que cuenta es parte de la suma de su Unit, así que una línea que llegaba sola al mínimo sigue llegando.
- **Ejemplos**, con List price $14.000, Bulk price $13.000 y un mínimo de 10 (1000 centésimos) en A, B y G, con A y B en gram y G en unit:
  - 5 g de A + 5 u de G: las dos líneas a lista.
  - 5 g de A + 5 g de B + 5 u de G: A y B a Bulk price, G a lista.
  - 10 u de G + 5 g de A: G a Bulk price, A a lista.

## La vista previa de New sale

- **Misma regla que el servidor.** Desde la parte 1 de la mitad del front de GH-1393, la vista previa (`bulkBasis` en `web/`) también suma por Unit. Devuelve un `ReadonlyMap<Unit, number>` con claves que salen solo del resultado no nulo de `productUnitOf` (`isUnit`, `Object.hasOwn`), y toda lectura pasa por `basisOf`, que da 0 para una Unit nula o que falta. Nada supone gram.
- **Una línea sin Unit válida** (o sin Product) nunca toma el Bulk price, no suma a ninguna Unit y nunca hace fallar `priceLines` ni `rowPrices`. El rechazo `lineProductGone` de la línea del borrador no cambia.
- **El paso de una fila.** El paso extra de `rowPrices` (`LINE_STEP_HUNDREDTHS`) suma solo a la Unit del propio Product, y solo cuando la cotización tiene Bulk price y la Unit es válida.
- **Fijada en la matriz.** Desde la parte 4 de GH-1566, la clave `preview` de `web/src/sales/pricing-matrix.json` fija los casos de líneas sin Unit:
  - una línea sin Unit que llega a su mínimo queda a lista;
  - una línea sin Unit no suma nada a la de una línea en gram;
  - un Gift y un Special price sin Unit conservan su precio.
- **Quién cotiza esos casos.** Solo vitest los cotiza, con `priceLines`. pytest solo chequea su forma: cada línea con `unit` null y cada caso con un motivo no vacío. Python nunca cotiza `preview`.
- **#1450 ya salió.** El chequeo del Bulk minimum y del Low-stock threshold contra una Unit nueva está entregado (quantity.md).

## Métricas

1. **Las Units nunca se suman entre sí.** Las líneas de Units distintas nunca cuentan para el Bulk minimum de otra. Los tres ejemplos de arriba dan exactamente esas Pricing rules y esos precios, en el dominio y por `POST /api/sales`.
2. **Una sola Unit, igual que antes.** Toda Sale en una sola Unit (hoy, todas) se cotiza exactamente como antes: la misma Pricing rule, el mismo precio y el mismo total en cada línea. Todos los casos existentes de la matriz de cotización pasan sin cambios.
3. **Nada visible cambia.** No se agrega ningún texto, control ni ruta.
4. **La vista previa no se separa del servidor.**
   - Los tres casos de `preview` pasan en vitest con la Pricing rule y el precio que declara cada uno.
   - pytest rechaza las cuatro formas mal armadas: una línea con Unit, un motivo vacío, uno en blanco y uno que falta.
   - Ningún doc describe la Bulk basis como una suma de Units distintas ni dice que la vista previa sigue pendiente.
