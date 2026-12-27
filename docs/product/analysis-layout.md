## Jobs

**Cuando** miro Analysis para saber cómo me fue, **quiero** que el largo de cada barra, el lugar de cada marca y el orden de la pantalla digan lo mismo que las cifras, **para** no sacar una conclusión equivocada de números que están bien. (GH-1862: afina el primer job de analysis.md; no cambia ninguna cifra.)

**Cuando** comparo semanas o meses en la computadora, **quiero** ver Sales, Profit y Cash enteros y a la vez, **para** saber si gané plata y cuánta se movió sin desplazarme de costado. (GH-1862: sirve al job de resultados del brief.)

**Cuando** quiero saber qué día de la semana vendo más, **quiero** comparar los siete días por el largo de su barra y su cifra, **para** decidir cuándo preparar más Stock. (GH-1862.)

# Disposición de Analysis

Cómo se ubican y se leen las cifras de Analysis. Qué cifras hay y cómo se calculan está en `docs/product/analysis.md`; la cantidad vendida, en `docs/product/sold-quantity.md`. En la disposición, gana este archivo. El front no calcula ninguna cifra; el largo de una barra es solo dibujo.

## Comportamiento

### Por día de la semana

- **Título**: "By day of the week · since your first record". Puede ocupar dos líneas y nunca se corta con puntos suspensivos.
- **Una sola escala**: las siete barras empiezan en el mismo lugar y sus pistas tienen el mismo ancho, en todos los anchos de pantalla. Ningún texto de una fila cambia el ancho de su pista.
- **Largo proporcional**: el largo va desde cero y es proporcional a las ventas del día. El día con más ventas llena la pista, y uno que vendió el doble que otro tiene una barra el doble de larga. Un día en $0 no tiene barra. Ningún largo mínimo altera la proporción.
- **Cada fila** muestra el día, la barra, el total de ventas y la cantidad de ventas. Si no entran en una línea, los textos bajan de la misma forma en las siete filas.
- **Sin marca de mejor día**: no se muestra "Best day" ni otra marca. El Best weekday se reconoce por la barra más larga y su cifra; dos días empatados tienen barras iguales. `best` puede seguir en la respuesta de la API, con su regla de siempre, y la pantalla no lo usa.

### Tablas de semanas y de meses en la computadora

- **Columnas**: Period · Sales · Average sale · Sold · Profit · Cash.
- **Segunda línea de cada fila**, en este orden: You gave away, Cost of goods sold, Stock shortfall cuando lo hay, cada Withdrawal reason con Stock withdrawals, Expenses y Purchases. Cada cifra lleva su etiqueta y su marca de pendiente. Ninguna cifra se pierde ni aparece dos veces.
- **Siempre a la vista**: desde 900 px, Sales, Profit y Cash se ven enteros, también con cifras de nueve dígitos, y estas tablas nunca se desplazan de costado. Si no hay lugar, la columna lateral baja debajo de la principal antes de que se corte una cifra.
- **Marca de Best week**: "best" va en la celda de Sales, porque la Best week se elige por ventas. No parte la cifra ni la tapa.
- La marca de pendiente del Profit sigue en la celda del Profit y puede ir debajo de la cifra.
- La semana actual conserva su sombreado, en sus dos líneas.
- La tabla de productos conserva sus columnas y su propio contenedor.

### Selector de mes

- Es el primer control del contenido también en la computadora, debajo del h1 "Analysis" y antes de toda cifra. En el teléfono sigue después del encabezado, el segmento y la tarjeta Expenses.
- El orden que Expenses da a su propio selector no llega a Analysis en ningún ancho, y Expenses no cambia.

### Montos

- En todo Analysis, en el teléfono y en la computadora, un monto nunca se parte: el símbolo, el signo menos y el número van en una sola línea. Cuando falta lugar, cede el nombre de al lado, nunca el monto.

### Títulos de sección

- Valen para By product, semanas, meses, día de la semana, desde el First record y los dos desgloses de Expenses, en el teléfono y en la computadora.
- Van al borde izquierdo, con la tinta plena del texto, y más cerca del contenido que nombran que del bloque anterior. Se distinguen de una nota, y los siete se ven iguales. Usan solo los tokens de diseño.
- Las notas y las líneas de estado vacío siguen siendo notas.

### Lo que no cambia

- Ninguna cifra, ningún cálculo y ningún campo de la API.
- Las tarjetas del teléfono: sus cifras, su orden y la marca de Best week.

## Métricas

- **Barras**: en un navegador real, con dos días de ventas conocidas, uno el doble del otro, el largo de sus barras guarda la relación 2 a 1 a 390 px y a 1280 px, con no más de 1 px de diferencia por redondeo; las siete pistas miden lo mismo.
- **Tablas**: a 900, 1024, 1280 y 1440 px, Sales, Profit y Cash de un mes de nueve dígitos están enteros dentro de la ventana y de su contenedor, sin desplazamiento de costado.
- **Nada se pierde**: cada cifra de la tarjeta del teléfono está una sola vez en la fila de la computadora, en una de sus dos líneas.
- **Selector**: es el primer control del contenido en la computadora, en el orden del documento y a la vista.
- **Marcas**: "best" está en la celda de Sales y no en la del Profit; "Best day" no aparece en ningún ancho.
- **Montos**: a 320, 390, 1024, 1280, 1440 y 1920 px, ningún monto de los desgloses de Expenses ocupa más de una línea.
- **A ojo**: la pantalla se mira en marcha en esos seis anchos, en claro y oscuro, y el PR dice qué se miró.

## Fuera de alcance

- Cambiar una cifra, un cálculo o la respuesta de la API.
- La etiqueta que toca el monto del mes (punto 4 de #1804), que se resuelve ahí.
- Darle a la semana actual de la computadora una palabra o una forma.
- Cambiar las tarjetas del teléfono o la tabla de productos.
