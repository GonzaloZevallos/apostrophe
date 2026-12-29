## Jobs

**Cuando** un cliente me pregunta por un pedido, o necesito chequear a una persona o un producto mientras trabajo, **quiero** tipear unas letras de lo que me acuerdo (un nombre, un número de teléfono, un Sale number, el nombre de un producto) e ir directo a eso, **para poder** contestar sin tener que averiguar primero en qué pantalla está. (Parte 1 de la búsqueda global de la computadora, GH-1059: la sirve `GET /api/search`. La parte 2 construye la caja visible "Search sales, customers or products · Ctrl K" y Ctrl K.)

**Cuando** necesito llegar a un Customer o a un Product y me acuerdo solo de una parte del nombre, o de un dígito de su teléfono, **quiero** tipear unas letras y ver quién y qué coincide, con lo que debe cada Customer y el Stock que le queda a cada Product, **para poder** llegar en un paso y juzgarlo de un vistazo sin recorrer una lista. (GH-1103, parte 2, GH-1160: `GET /api/search` con los grupos Customers y Products.)

**Cuando** un cliente o yo nos referimos a una Sale pasada por su número o por quién la compró, **quiero** tipear unas letras y ver las Sales que coinciden, **para poder** abrir la correcta sin recorrer la lista de Sales ni pasar por la cuenta del Customer. (Parte 3 de GH-1059: el grupo Sales de `GET /api/search`.)

# Búsqueda global

La **Global search** es una sola búsqueda sobre las **Sales**, los **Customers** y los **Products** de un **Business**. Devuelve hasta 5 resultados por grupo, con lo necesario para reconocer cada fila sin abrirla y para saber dónde se abre. Solo ve el Business de la **Session** (ADR-0004). Solo lee: no cambia nada y no agrega ninguna regla sobre quién cuenta como Customer ni qué cuenta como Product.

Hoy quien vende busca a las personas con la búsqueda de Customers y abre Products para buscar un producto. Para llegar a una Sale tiene dos caminos: recorrer la lista de Sales por fecha o abrir la cuenta de su Customer. La cuenta sirve solo si sabe quién compró, nunca si tiene el Sale number. Y el Sale number es justamente lo que un Customer puede citar del **Sale bill** ("por la #12"). El dolor es buscar entre pantallas. Ya hay un dibujo de la caja en el encabezado de las pantallas de computadora (`InicioCompu`, `ClientesCompu`, `GastosCompu`, `StockCompu` y las demás). La API responde igual la llame la pantalla que la llame: la caja es de la computadora, pero el job es de quien vende, no del dispositivo. El celular conserva sus pantallas sin tocar.

El Balance va en el resultado solo para reconocer a la persona correcta. No es una lista de deudas: esa sigue siendo la vista "Owed to you" de Customers y Home (customers.md, payments.md). El grupo Sales no lleva Balances.

## Estado de entrega

- **Entregado (GH-1160, parte 2 de GH-1103):** la ruta `GET /api/search` con los grupos Customers y Products, tal como se describen abajo.
- **Entregado (parte 3 de GH-1059):** el grupo Sales, tal como se describe abajo. Reemplaza a `EmptySaleSearch`.
- **Pendiente:** el cliente del front `search(q)` y cualquier pantalla.

Criterios de éxito:

1. **La encuentra con un fragmento.** La fila correcta aparece en su grupo, en un solo pedido, sin importar mayúsculas ni acentos ("jose" encuentra a "José"), con cualquiera de estas consultas:
   - una parte del nombre o un dígito del teléfono de un Customer;
   - una parte del nombre de un Product;
   - un Sale number.

   Una Sale se encuentra por su número exacto ("12" encuentra la #12, nunca la #112) y por el nombre de su Customer. Una **Sale without a customer** se encuentra solo por su número.
2. **Se reconoce sin abrirla.**
   - Una Sale muestra su Sale number, su fecha, el nombre de su Customer (o ninguno) y su propio total registrado.
   - Un Customer muestra su nombre y su Balance.
   - Un Product muestra su Stock de hoy.
3. **Segura y barata.**
   - La respuesta lleva solo datos del Business de la Session y nunca revela que existe otro. Eso vale también cuando el otro Business tiene un Customer o un Product con el mismo nombre y los mismos dígitos de teléfono, o una Sale con el mismo Sale number.
   - Un Archived product nunca aparece.
   - Una consulta faltante, vacía, demasiado corta o demasiado larga responde tres grupos vacíos, nunca un error, y no busca.
4. **Corta.**
   - Como máximo 5 resultados por grupo.
   - En Customers y Products van primero los nombres que empiezan con la consulta.
   - En Sales van primero las más recientes. Se eligen entre todos los Customers que coinciden, aunque sean más de 500.
5. **Las cifras coinciden con el resto de la app.**
   - El Balance de un Customer es el que muestra Customers.
   - El Stock de un Product es el que da `/api/stock`, también alrededor de la medianoche de Argentina.
   - El total de una Sale es el que muestra la lista de Sales.

## Comportamiento

### La consulta

- **`GET /api/search?q=`** es una ruta protegida. Exige una Session (sin ella responde 401) y está en el barrido de aislamiento y en el test de rutas protegidas.
- `q` se recorta primero. Un `q` que falta, vacío, de un solo carácter o de más de 200 caracteres responde 200 con los tres grupos vacíos, sin llamar a ningún puerto de búsqueda. Un `q` de 200 caracteres se busca. La respuesta vacía tiene la misma forma que una llena, así que una consulta corta nunca parece una falla.
- Un "#" adelante seguido de dígitos se acepta como Sale number. Un "#" solo, una vez sacado, cuenta como vacío. Lo mismo pasa con una consulta que queda vacía una vez plegada.
- Un `q` mandado más de una vez se lee como un solo valor, el último, igual que cualquier otro parámetro repetido de la API: `?q=ab&q=cd` es `?q=cd`.

### La respuesta

- Tiene tres listas, `sales`, `customers` y `products`, con 5 resultados como máximo cada una.
- Cada grupo responde por su cuenta, así que una misma consulta puede traer resultados en varios grupos.
- El dinero viaja en unidades de moneda como decimal (ADR-0058) y es correcto con Money scale 0 y 2. Mostrarlo con el símbolo y los decimales del **Money format** es tarea de la pantalla.

### Coincidencia

- La coincidencia no distingue mayúsculas ni acentos y acepta una parte de una palabra.
- No se escribe ninguna regla nueva. El servidor aplica exactamente las reglas de los matchers que ya existen:
  - el pliegue de `web/src/components/selectorSearch.ts` (`foldForSearch`, `matchesQuery`), que en el servidor es `app/shared/names.name_matches`;
  - la regla de Customers de `web/src/sales/customerSearch.ts` (`matchCustomers`), que en el servidor es `Customer.matches`. Compara el nombre, o busca los dígitos de la consulta como un tramo contiguo de los dígitos del teléfono. Por eso una consulta de 2 caracteres con un solo dígito ("#5", "1x") encuentra a un Customer por ese dígito. La búsqueda no agrega ninguna regla de teléfono propia.
- Si alguna de esas reglas queda implementada en el front y en el servidor, un solo archivo de casos compartido prueba que los dos lados coinciden.
- Los grupos se ordenan solo con `search_order_key`. No se escribe una segunda regla de pliegue ni de orden.
- **Orden de Customers y Products:** primero los nombres que empiezan con la consulta, después el resto. Cada tanda se ordena por nombre plegado (sin acentos ni mayúsculas) y, ante un empate, por id.
- **Costo:** la coincidencia y el orden de Customers y Products se calculan en Python en cada pedido, porque ese orden no se puede expresar como un ORDER BY de SQL. El costo crece con la cantidad de Customers y Products del Business, y está aceptado.

### Sales

- **Por número.** Una consulta que da un Sale number (solo dígitos, con un "#" adelante o sin él) coincide solo con el **Sale number** exacto: "12" encuentra solo la Sale #12, nunca la #112 ni la #120. Un Sale number es una referencia exacta que quien vende lee de un **Sale bill**, así que las coincidencias cercanas serían solo ruido. Esa consulta no se compara con ningún nombre.
- **Número imposible.** Una consulta de solo dígitos demasiado larga para ser un Sale number (por ejemplo, de 10 dígitos) responde 200 con `sales` vacía. No da error y no pasa a buscar por nombre.
- **Por nombre del Customer.** Cualquier otra consulta se compara solo con el nombre del Customer de la Sale, mediante `name_matches`. Nunca se compara con el **Phone number**: "12" nunca trae una Sale porque el teléfono de su Customer contenga 12. Un Phone number es un dato de contacto opcional, no la forma en que quien vende reconoce a alguien. Por eso esta regla difiere a propósito de la del grupo Customers.
- **Muchos Customers.** Los ids de los Customers del Business cuyo nombre coincide se consultan en tandas de 500 como máximo. Cada tanda filtra por el Business de la Session y trae sus 5 Sales más recientes. Después se juntan las tandas y se eligen las 5 más recientes de todas, así que la Sale más nueva gana aunque su Customer sea el número 501 de la lista.
- **Sin Customer.** Una **Sale without a customer** se encuentra solo por su número. La **Note** no se busca.
- **Orden:** primero la fecha más reciente, después el Sale number más alto, sea cual sea el orden en que el adaptador los devolvió. Se corta a 5 antes de leer cualquier detalle.
- **Cada resultado** lleva `id`, `number` (el Sale number), `date`, `customer` (`id` y `name`, o `null`) y `total`.
- **El `total`** es lo que paga el Customer: las líneas más el **Shipping charged**, esté paga o no la Sale. Un **Gift** cuenta $0 y un **Special price** cuenta su propio monto. Es la misma cifra que muestran la lista de Sales y el Sale bill. Se lee con `SaleViews.views_of(ids)`, con las mismas consultas y el mismo factor de dinero que la lista de Sales, y solo para las 5 elegidas. La búsqueda nunca la vuelve a sumar.
- El **Payment state** y el **Balance** no forman parte del resultado.

### Customers

- Se buscan por nombre o por teléfono, con la regla y el orden de la búsqueda de Customers (customers.md), así las dos búsquedas nunca discrepan.
- **Cada resultado** lleva `id`, `name` y `balance`. El `balance` es el **Balance** con su signo, en unidades de moneda (ADR-0058), leído igual que lo lee Customers. Un **Credit** queda por debajo de cero y nunca se recorta a 0. Un Customer sin movimientos se lee como lo lee Customers.
- El Balance se lee solo para los Customers que se devuelven, después de cortar a 5.
- Una consulta de dígitos también llega a este grupo por la regla del teléfono. Así, "12" puede traer la Sale #12 en Sales y, en Customers, un Customer cuyo teléfono contiene 12.
- Cómo se lee el Balance en pantalla ("Owes you" / "Credit") lo define la parte de pantalla, con las palabras del glosario.

### Products

- Se buscan solo por nombre, con el mismo orden que los Customers.
- Solo se dejan afuera los **Archived products**. Sí se encuentran los **Hidden products**, los Products sin **Current price** y los que tienen Stock en cero o negativo. El Stock siempre se da con su cifra real.
- **Cada resultado** lleva `id`, `name` y el **Stock** de hoy como `quantity` (un decimal), con el mismo nombre y valor que usan las otras respuestas de stock (quantity.md). Es la cifra de `/api/stock` para el mismo día, calculada con el mismo reloj, también justo antes y justo después de la medianoche de Argentina.
- El Stock se lee solo para los Products que se devuelven, después de cortar a 5.
- **Sin unidad.** El resultado no tiene campo de unidad, porque **Assume nothing** prohíbe fijar "g" en el código. La parte que entrega la **Unit** (GH-318) suma la unidad a este resultado junto con las demás cantidades, y la parte de pantalla muestra la etiqueta que exista para entonces.

### Aislamiento

- Se devuelven solo datos del Business de la Session. Cada consulta filtra por el `business_id` de la Session, a través de repositorios construidos para ese Business. Ningún path, query ni body nombra un Business.
- Ningún resultado ni error revela otro Business. Nunca aparecen:
  - un Customer de otro Business con el mismo nombre y los mismos dígitos de teléfono;
  - un Product de otro Business con el mismo nombre;
  - una Sale de otro Business con el mismo Sale number, o de un Customer de nombre parecido.

### Front

- Pendiente: `search(q)` en `web/src/api/`, con su tipo y su query key.
- La parte que la sume no la conecta a ninguna pantalla. Si el control de docs del front lo exige, `search(q)` se excluye con su propio archivo en `web/scripts/docs/front-exclude/`, y la parte que la conecta borra ese archivo (D-62e6dc23).
- Desde dónde se llega a la búsqueda lo dice `navigation.md`, en un párrafo que remite a este archivo.

## Fuera de esta parte

- La caja de búsqueda visible, Ctrl K y cualquier cambio de pantalla.
- El cliente del front `search(q)`.
- Reglas nuevas de coincidencia por teléfono, y buscar Sales por el teléfono de su Customer.
- La etiqueta de unidad de un Product (GH-318).
- Buscar en las Notes.
- El Payment state o el Balance en el resultado de una Sale.
- Una versión de la búsqueda para el celular.

## Métricas

- **Encuentra con un fragmento:** en un solo pedido, los tests de la API encuentran:
  - a un Customer por una parte del nombre (mayúsculas, acentos, parte de una palabra) y por un dígito del teléfono ("#5", "1x");
  - a un Product por una parte del nombre;
  - a una Sale por su número y por el nombre de su Customer.
- **Número exacto:** "12" trae la Sale #12 y nunca la #112. Una Sale without a customer aparece por su número y nunca por otra consulta. Una consulta de 10 dígitos responde 200 con `sales` vacía.
- **La más reciente gana:** con 501 Customers que coinciden, la Sale más nueva, del Customer 501, sale primera. Tres Sales insertadas fuera de orden, dos con la misma fecha, salen por fecha y después por Sale number, ambos de mayor a menor.
- **Aislamiento:** cero resultados de otro Business en el barrido de aislamiento y en los tests con Customers, Products y Sales parecidos, incluido el mismo Sale number. Sin Session, 401.
- **Sin errores por la consulta:** un `q` faltante, vacío, de 1 carácter, "#" o de 201 caracteres responde 200 con tres listas vacías.
- **Cifras coherentes:**
  - el Balance coincide con el de Customers (un Credit queda por debajo de 0, también con 2 decimales);
  - el Stock coincide con `/api/stock` antes y después de la medianoche de Argentina;
  - el total de una Sale coincide con el de la lista de Sales, con Money scale 0 y 2.
- **Corta y ordenada:** como máximo 5 resultados por grupo. En Customers y Products van primero los nombres que empiezan con la consulta; en Sales, las más recientes.
