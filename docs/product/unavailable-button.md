## Jobs

- Cuando el botón principal de una pantalla todavía no se puede usar, quiero notarlo de un vistazo y poder leer lo que dice, para saber si tengo que esperar o corregir algo sin tocar a ciegas.

## Qué es

Cómo se ve el botón principal mientras no se puede usar. El botón principal es el botón verde que termina una pantalla o un formulario, como Collect, Save o Sign in.

Que haya un solo aspecto para toda la app es decisión del dueño (GH-2213, Design 1: A).

Esta definición no cambia cuándo un botón no está disponible, qué dice ni qué hace: eso lo define cada capacidad.

## Reglas

- **Un solo aspecto:** el mismo botón, en verde pálido con texto verde de la paleta, en claro y en oscuro (GH-2226, Decision 1, Design 1: A). Si lleva ícono, el ícono toma el mismo verde que las palabras. Nunca un gris plano.
- **Dónde vale:** en toda la app, en el teléfono y en la computadora, en claro y en oscuro, tanto para `disabled` como para `aria-disabled`.
- **Se lee:** las palabras tienen un contraste de 4,5:1 o más, en claro y en oscuro.
- **Se nota:** se distingue de un botón disponible con solo mirarlo.
- **No se mueve:** conserva su tamaño y su lugar cuando cambian sus palabras.
- **Qué lo decide:** si el botón está deshabilitado (`disabled` o `aria-disabled`), no si está guardando.
  - Uno que se deshabilita mientras su pedido está en curso toma este aspecto en ese momento.
  - Uno que guarda sin deshabilitarse, como "Saving…" en Collect, sigue en verde pleno.
- **Si no se puede cumplir todo:** cuando el contraste y la diferencia a la vista no se pueden lograr juntos, decide el dueño. No se abandona ninguno de los dos.
- **Un solo lugar:** la regla se cumple en el botón compartido o en su estilo compartido, nunca con un ajuste propio de una pantalla ([shared-controls.md](shared-controls.md)).
- **Qué no cambia:** los botones secundarios, de texto, de solo ícono, destructivos y críticos se ven como siempre. Los secundarios, destructivos y críticos se siguen atenuando al 60 % mientras no se pueden usar.

## Métricas

1. **Legible:** contraste de las palabras medido sobre el resultado, con la opacidad incluida: 4,5:1 o más, en claro y en oscuro.
2. **Un solo aspecto:** pantallas con un estilo propio para un botón principal no disponible: 0.
3. **Se nota:** casos en que el botón tiene el mismo relleno disponible y no disponible, en claro o en oscuro: 0.

La 1 y la 3 se miden en `web/e2e/unavailableButton.spec.ts`, en el teléfono, en claro y en oscuro, sobre el botón que envía dos formularios, incompletos y completos: el de Stock withdrawal, que usa `disabled`, y el de Expense, que usa solo `aria-disabled`. Los demás botones principales toman el aspecto del mismo estilo compartido y no se miden uno por uno.

`web/src/components/sharedControls.css.test.ts` comprueba que ese estilo compartido fija solo el relleno, el color de las palabras y la opacidad, para `disabled` y para `aria-disabled`, y que las demás variantes conservan su atenuación.
