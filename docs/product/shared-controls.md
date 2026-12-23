# Controles compartidos

## Jobs

- Cuando abro un formulario o un detalle en una Sheet, quiero encontrar "Close" siempre en el mismo lugar, para salir sin buscarlo.
- Cuando leo una Sheet o un formulario de Settings, quiero que el título y el contenido empiecen en la misma línea, para recorrerlo de un vistazo.
- Cuando cambio algo en un formulario desde el celular, quiero tener su botón principal siempre abajo, al alcance del pulgar, para guardar sin buscarlo ni bajar hasta el final.

## Encabezado de una Sheet

- "Close" está siempre en el extremo derecho, sea cual sea el largo del título: su borde derecho coincide con el borde derecho del contenido de abajo.
- El título empieza en la misma línea vertical que el contenido de abajo. Esto vale también para los formularios de Settings.
- Un título largo pasa a otra línea o se corta, según la pantalla, y nunca empuja "Close" fuera de la pantalla, ni siquiera a 320 px de ancho.
- "Close" conserva un área táctil de 44 px como mínimo y al menos 8 px entre lo que se ve de él y cualquier borde, divisor u otro control.
- Las reglas valen en el teléfono y en la computadora, donde el mismo formulario conserva su propio marco.
- Se cumplen en el encabezado compartido, nunca con un ajuste propio de una pantalla.
- Si un dibujo muestra otra cosa, gana este texto.

## Botón principal de un formulario

- En el teléfono (menos de 900 px), el botón principal de un formulario está fijo abajo de la pantalla, sea el formulario corto o largo. Vale para los formularios en una Sheet y para los de Settings que se guardan con un botón principal: hoy Business, Prices, Currency and decimals, Catalog message e Integrations ("Test it").
- El botón nunca tapa contenido: al final del scroll se ven enteros el último campo y todo lo que la pantalla muestra después del formulario, como "Go to the catalog" en Integrations o el idioma en Business.
- Un toast nunca tapa el botón: se ubica arriba de él.
- El botón respeta el área segura de abajo y conserva al menos 8 px entre lo que se ve de él y cualquier borde u otro control.
- Con el teclado abierto, el campo con foco queda a la vista y el botón se puede alcanzar, aunque haya que scrollear (ADR-0028).
- Los errores del formulario y el Offline notice se muestran junto al botón, arriba de él. Un error que pertenece a un campo y se muestra al lado de ese campo sigue ahí.
- Una pantalla que guarda con cada toque y no tiene botón principal no recibe uno, como Appearance. Tampoco lo recibe un control que guarda solo dentro de un formulario, como el idioma en Business.
- Las únicas excepciones son las que nombra [navigation.md](navigation.md), "Disposición en el celular (GH-319)", "Excepción conocida": Change password, el editor de Expense categories y la ventana superpuesta vieja de Customer nuevo de New sale.
- Los pasos del Onboarding todavía no están alcanzados por esta regla y tienen su propio issue. Un formulario de Settings que también es un paso del Onboarding, como Catalog message e Integrations, conserva ahí el botón donde está hoy.
- En la computadora nada cambia: el botón queda en su lugar dentro del formulario.
- La regla se cumple en un control compartido, nunca con un ajuste propio de una pantalla.
- Si un dibujo muestra otra cosa, gana este texto.

## Métricas

Botón principal de un formulario, parte 1 de GH-1830. Se miden en Settings → Business, la primera pantalla de Settings que lo cumple; Prices, Currency and decimals, Catalog message e Integrations se suman en las partes siguientes.

- **Siempre a la vista**: en el teléfono y con el teclado cerrado, Save está dentro del viewport al abrir y al final del scroll en el 100 % de los casos, con el formulario corto (un idioma) y con el largo (dos idiomas en un viewport bajo), según `web/e2e/settings.spec.ts`.
- **Nada tapado**: contenido que al final del scroll queda debajo del botón: 0; toasts "Saved" que se superponen con él: 0, según el mismo spec.
- **Con el teclado abierto**: el campo con foco se ve, el botón deja de estar fijo y un toque en Save guarda exactamente una vez, según el mismo spec.
- **El error, donde se lo busca**: el rechazo del nombre queda junto a su campo y se trae a la vista en el teléfono, y el error genérico y el Offline notice se ven arriba de Save, cada uno una sola vez, según `BusinessGroup.test.tsx`.
- **La computadora no cambia**: cambios en el orden de campo, errores, Save y Offline notice a 900 px o más: 0, según `BusinessGroup.test.tsx`.
- **Ningún espacio de más**: espacio reservado para el botón con el teclado abierto, al salir de la pantalla o al cruzar a 900 px: 0.
- **Mobile check**: la lista de infractores de `touch-action` pierde solo la entrada de Save de ConfiguracionNegocio, y ninguna lista crece.
