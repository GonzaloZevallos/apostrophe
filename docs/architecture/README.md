# Arquitectura

Las páginas que explican cómo está armado apostrophe, escritas a mano y en español. Cada una enlaza los archivos del repositorio en los que se apoya; los diagramas generados desde el código están en [generated/README.md](generated/README.md).

- [Contexto](contexto.md): quién usa el producto y con qué sistemas externos habla, como vista C4 de contexto.
- [Contenedores](contenedores.md): el backend, el front, la base de datos y los trabajos en segundo plano.
- [Componentes](componentes.md): los hexágonos y sus puertos, con los diagramas de clases generados.
- [Modelo de datos](modelo-de-datos.md): el diagrama entidad-relación generado y cómo se aíslan los Businesses.
- [Flujos clave](flujos-clave.md): iniciar sesión, una venta con pago en el acto, un movimiento de stock, abrir un Business nuevo, una falla inesperada de la API, la copia diaria con su revisión y anular una venta.
- [Decisiones](decisiones.md): el índice de los ADR de [docs/adr/](../adr/); mientras no se regenere, el de las Save keys está en [su ADR](../adr/20261219-una-save-key-la-toma-solo-una-sale-registrada-y-su-unicidad-es-la-garantia-de-una-sola-sale.md), el de las cabeceras de protección del navegador, en [su ADR](../adr/20261224-browser-protection-headers-and-writes-only-from-the-app-s-own-pages.md), el de la Sealed copy, en [su ADR](../adr/20261224-a-sealed-copy-is-one-age-file-holding-a-tar-of-the-database-and-its-row-counts.md), y el de Semgrep y sus reglas, en [su ADR](../adr/20261225-semgrep-with-rules-fetched-at-a-pinned-commit.md).

Los caminos generados (`generated/`, `../api/` y `decisiones.md`, que sale del `summary:` de cada ADR) no se editan a mano. El driver `merge=regen` evita la mayoría de los conflictos entre ramas: al fusionar master en una rama gana la copia de master, y al fusionar una rama en master, en local, gana la de la rama y `regen` escribe encima en master. Un archivo generado borrado en un lado y editado en el otro sigue en conflicto y se resuelve regenerándolo. Después de una fusión se corre `generate` y se confirma. Ver la [ADR](../adr/20261112-generated-docs-and-the-adr-index-are-built-on-master.md).

Volver a [Cómo funciona](../README.md).
