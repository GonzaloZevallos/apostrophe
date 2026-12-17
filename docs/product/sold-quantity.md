## Jobs

**Cuando** abro Home para ver cómo va hoy, esta semana o este mes, **quiero** ver cuánto vendí en la Unit en que se vende cada Product (1,5 kg · 3 u), **para** juzgar mi volumen de un vistazo sin convertir Units ni leer una cifra que las mezcla. (Parte 3 de GH-1616, Units #390/#1377: afina el job del Panel, results.md, y aplica Assume nothing y la regla del glosario de Unit: las cantidades de Units distintas nunca se suman. Antes, Home leía `quantity_sold` y siempre lo escribía en gramos con `formatGrams`, así que un Business con Products en kg, u o l veía una cifra en gramos equivocada, y las cantidades reales solo se veían en Products/Stock y en Sales.)

**Cuando** miro Home o Analysis para un día, una semana o un mes en que vendí Products que se miden en Units distintas, **quiero** que cada cantidad que vendí venga en su propia Unit y nunca sumada entre Units, **para** leer cuánto moví de verdad sin un total inventado. (Parte 1 de GH-1590: el job de la API que da `quantity_sold_by_unit` y `product_units`; se define en results.md, "La Unit en las cifras de cantidad".)

# Cantidad vendida

Cuánto vendió un Business en un período, escrito por Unit: cada cantidad en su propia Unit y con su abreviatura, nunca sumada con la de otra Unit. Lo vendido son las Sale lines del período que no son Gifts; lo regalado sigue siendo el Gift cost en plata (results.md) y nunca entra acá.

Las cifras salen del servidor: el `quantity_sold_by_unit` de cada período y `product_units` de la lectura del Panel (results.md, "La Unit en las cifras de cantidad"), que la capa de API lee como el valor `Sold` de cada período. La pantalla nunca suma, ordena, filtra ni supone una Unit.

## Comportamiento

### Home: el subtítulo de ventas (Today, Week y Month)

- El subtítulo de ventas del Panel escribe la cantidad vendida con `SoldQuantity`, a partir del `Sold` del período, sin sufijo. Ya no usa `formatGrams` ni lee `quantity_sold`.
- **Un Business en gramos** ve exactamente el mismo texto que antes, byte a byte: "12 · average $ 11.000 · 3,5 g" y, en un período sin ventas, "0 · 0 g".
- **Un Business con varias Units** ve cada cantidad en su propia Unit, separadas por " · ": "1,5 kg · 3 u". Nunca se suman dos Units.
- **Orden**: las Units salen en el orden en que las manda el servidor; la pantalla nunca las ordena.
- **Período sin ventas** (`quantity_sold_by_unit` vacío): un cero por cada Unit de `product_units`, tal como lo manda el servidor y en su orden ("0 · 0 kg · 0 u"). La pantalla nunca saca una Unit ni supone otra.
- **Sin ninguna Unit** (`product_units` vacío, un Business sin Products): solo la cantidad de ventas, "0", sin parte de cantidad. Nunca "0 g" ni otra Unit inventada.
- **En el teléfono**: cada cantidad es un elemento propio con la clase de la cifra a la que reemplaza más nowrap, y el separador es texto común. Un subtítulo largo corta entre cantidades, nunca dentro de una; nada se recorta ni se oculta, y nunca se deja afuera una Unit para que entre. El texto de un Business en gramos sigue en una línea. Ningún dibujo aprobado muestra un Business con varias Units; si la Design capture muestra que el subtítulo dibujado en gramos difiere, es un hallazgo para el dueño.
- **Ilegible**: una lista `Sold`, un `product_units`, una Unit o una cantidad de fila que no se pueden leer hacen fallar toda la lectura del Panel con un Error común que no lleva datos. Home muestra su error genérico (`common:genericError`), nunca una cifra a medias ni el Offline notice; solo un NetworkError muestra "You're offline". Ninguna pantalla atrapa ese Error para mostrar una cifra parcial.

### La prueba de bloqueo `soldScreens`

- `web/src/architecture/soldScreens.ts` guarda la regla, con la API del compilador de TypeScript. Sobre cada archivo de la única lista de `soldScreens.real.test.ts`, que empieza en `screens/inicio/PeriodFigures.tsx`, falla ante:
  - un import que nombre `formatGrams`;
  - el identificador `quantity_sold_by_unit` o `product_units`;
  - una palabra, separada por espacios, igual a la abreviatura de una Unit tomada de `UNIT_TEXT[*].abbr()`, dentro de un string literal, el texto de un template o texto JSX.
- No lee comentarios, paths de import ni tipos literales.
- Una pantalla de la lista escribe la cantidad vendida solo mediante `soldText` / `SoldQuantity`.
- `soldScreens.test.ts` prueba la regla sobre fuentes inventadas.

### Lo que no cambia

- Las cifras de plata del Panel, You gave away incluido, y el resto de Home.
- `web/src/api/pendingReaders.ts` y `soldReaders.ts` no importan `./analysis` ni `./panel`, y ningún módulo de pantalla los importa.
- Los tipos de vista de `web/src/api/panel.ts` ya no tienen `quantity_sold` ni el `quantity_gifted` de Today; la respuesta del servidor no cambia.

## Métricas

1. **Nada cambia en gramos**: el textContent del subtítulo de un Business en gramos es exactamente "12 · average $ 11.000 · 3,5 g" y "0 · 0 g" (pruebas de `Inicio.test.tsx` e `InicioPanel.test.tsx`).
2. **Cada Unit en la suya**: con `panelMixed`, el subtítulo dice "1,5 kg · 3 u", sin ninguna suma entre Units.
3. **Ceros honestos**: el período sin ventas da un cero por Unit con una, varias y ninguna Unit, siguiendo `product_units` tal cual; sin Units, solo "0".
4. **Nunca una cifra a medias**: cada caso ilegible, derivado de una variante chequeada con una sola mutación nombrada, muestra el error genérico y nunca "You're offline".
5. **Una línea por cifra en el teléfono**: cada cantidad lleva la clase de su cifra más nowrap; el proyecto e2e `mobile` pasa y el fixture en gramos no agrega ningún infractor al Mobile check.
6. **La regla se sostiene**: `soldScreens.real.test.ts` pasa sobre cada archivo de su lista, y `soldScreens.test.ts` falla en cada infracción inventada.
