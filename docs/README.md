# Cómo funciona

Punto de entrada de la documentación técnica de apostrophe, en español. Desde aquí se llega a cada página en dos clics. Los nombres del código, de los diagramas y de [CONTEXT.md](../CONTEXT.md) van en inglés, como en el repositorio.

## Qué hace el producto

Cada capacidad tiene su página en [docs/product/](product/):

- [Accounts](product/accounts.md)
- [API documentation](product/api-documentation.md)
- [Análisis](product/analysis.md)
- [Disposición de Analysis](product/analysis-layout.md)
- [Back arrow](product/back-arrow.md)
- [Brand](product/brand.md)
- [Bulk step rows](product/bulk-step-rows.md)
- [Bulk steps](product/bulk-steps.md)
- [Catalog](product/catalog.md)
- [El texto de un solo Product](product/product-catalog-text.md)
- [Catalog language](product/catalog-language.md)
- [Collect button](product/collect-button.md)
- [Collect without a total](product/collect-total.md)
- [Confirmation](product/confirmation.md)
- [Costo y márgenes](product/cost-and-margins.md)
- [Clientes](product/customers.md)
- [Customer types](product/customer-types.md)
- [Copia diaria](product/daily-copy.md)
- [Sealed copy](product/sealed-copy.md)
- [Restore drill](product/restore-drill.md)
- [Decisiones del dueño](product/decisiones-del-dueño.md)
- [Design capture](product/design-capture.md)
- [Design direction](product/design-direction.md)
- [Drawing as guide](product/drawing-as-guide.md)
- [Edited message](product/edited-message.md)
- [Error records](product/error-records.md)
- [Expenses](product/expenses.md)
- [Floating result](product/floating-result.md)
- [Gate](product/gate.md)
- [Icon and text rule](product/icon-and-text-rule.md)
- [Import](product/import.md)
- [Iniciales](product/initials.md)
- [Language](product/language.md)
- [Dinero](product/money.md)
- [Mobile check](product/mobile-check.md)
- [Navigation](product/navigation.md)
- [Offline notice](product/offline-notice.md)
- [Owes it](product/owes-it.md)
- [Onboarding](product/onboarding.md)
- [Pagos](product/payments.md)
- [Payment methods](product/payment-methods.md)
- [Payment reveal](product/payment-reveal.md)
- [Payment state](product/payment-state.md)
- [Phone first](product/phone-first.md)
- [Pinned catalog](product/pinned-catalog.md)
- [Pricing settings](product/pricing-settings.md)
- [Product language](product/product-language.md)
- [Unit de un Product](product/product-unit.md)
- [Product photo](product/product-photo.md)
- [Products search](product/products-search.md)
- [Product description](product/product-description.md)
- [Cantidad](product/quantity.md)
- [Quantity field](product/quantity-field.md)
- [Reminder](product/reminder.md)
- [Results](product/results.md)
- [Sale bill](product/sale-bill.md)
- [Detalle de una Sale](product/sale-detail.md)
- [New sale register](product/new-sale-register.md)
- [Sale in progress](product/sale-in-progress.md)
- [Sale lines](product/sale-lines.md)
- [Screen images](product/screen-images.md)
- [Save key](product/save-key.md)
- [Ventas](product/sales.md)
- [Sales view](product/sales-view.md)
- [Selector](product/selector.md)
- [Customer search](product/customer-search.md)
- [Same-name notice](product/same-name-notice.md)
- [Re-pricing note](product/re-pricing-note.md)
- [Settings](product/settings.md)
- [Controles compartidos](product/shared-controls.md)
- [Shipping charged](product/shipping-charged.md)
- [Sliding row](product/sliding-row.md)
- [Starting place](product/starting-place.md)
- [Stock](product/stock.md)
- [Stored language](product/stored-language.md)
- [Elección de tema y paleta](product/theme-choice.md)
- [Tunnel](product/tunnel.md)
- [Undo](product/undo.md)
- [Varieties](product/varieties.md)
- [Void effect](product/void-effect.md)

El contrato de diseño del front está en [el sistema de diseño](product/design-system/).

## Cómo está armado

- [Arquitectura](architecture/README.md): contexto, contenedores, componentes, modelo de datos y flujos clave.
- [Decisiones](architecture/decisiones.md): el índice de los ADR de [docs/adr/](adr/).
- Los documentos generados (`docs/api/`, `docs/architecture/generated/` y `decisiones.md`, que sale del `summary:` de cada ADR) no se editan a mano. Git los fusiona con el driver `merge=regen`: al fusionar master en una rama gana la copia de master, y al fusionar una rama en master, en local, gana la de la rama y `regen` escribe encima en master. Un archivo generado borrado en un lado y editado en el otro sigue en conflicto y se resuelve regenerándolo. Después de una fusión se corre `generate` y se confirma. Ver la [ADR](adr/20261112-generated-docs-and-the-adr-index-are-built-on-master.md).
- [Referencia de la API](api/index.html): el documento OpenAPI exportado de la app, como página estática.

## Cómo se corre

- [Development](development.md): levantarlo en la máquina, correr los controles y cambiar el esquema (en inglés).
- [Deploy](../deploy/README.md): Render, Turso, UptimeRobot y las copias cifradas de la base (hoy no hay ninguna copia programada).
- La presentación del proyecto está en el [README](../README.md), en inglés y en [español](../README.es.md).
