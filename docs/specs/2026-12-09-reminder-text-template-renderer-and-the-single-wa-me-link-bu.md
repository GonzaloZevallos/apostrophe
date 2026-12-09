---
status: draft
---
## Goal
Add the pure front-end modules behind the debt reminder: the reminder text in the Copy module, a renderer that builds the message from the server's figures, and the only builder of a wa.me link. Each comes with unit tests. They serve a seller who wants to send a customer who still owes a ready-to-send message with their Balance and the Sales still owing. No screen uses these modules yet.

## Acceptance criteria
- `web/src/copy/customers.ts` holds these keys, following the module's scheme:
  - "Remind {name}";
  - the debtor age: "Today" for 0 days, "1 day ago" for 1 day, "{n} days ago" for any other number;
  - "Hi {customerName}, this is {businessName}. Your balance is {balance}.";
  - "Sales with an amount still to pay:";
  - "Sale #{number} · {date} · {remainder}";
  - "Thank you.";
  - "Reminder copied";
  - "The reminder could not be prepared. Try again."
- None of these texts has a currency literal, fixed decimals, a Payment method, a Product word or a link.
- `renderReminder` takes a customer name, a Balance, the `still_owing` lines as `GET /api/payments/debtors?with_lines=true` sends them (`sale_number`, `date`, `remaining`) or null, a business name and the Money format. It returns the message in this order: header, the "Sales with an amount still to pay:" line, one line per Sale still owing, then "Thank you."
- Money goes through the existing Money format helper and dates through the existing dd/mm formatter. The function computes no figure.
- Names are inserted exactly as stored, with no escaping. Lines keep their given order, with no cap.
- `renderReminder` returns null when the lines are null or an empty list.
- `whatsappLink(phone, text)` keeps only the digits of the phone and returns `https://wa.me/<digits>?text=<encodeURIComponent(text)>`. It returns null when no digits are left.
- No other module builds a wa.me URL. Neither module writes the phone or the text to console, storage or error reports.
- Both modules are listed in `web/scripts/docs/front-exclude.json`.
- Unit tests with hand-written expected texts cover:
  - a Money format with its own symbol and 2 decimals;
  - several lines in order;
  - a Business name with *, & and #, and a Customer name with *;
  - null lines give null;
  - an empty list gives null;
  - link text with &, #, ?, +, newlines and · round-trips through `decodeURIComponent`;
  - a phone with spaces and dashes gives digits only;
  - a blank or digit-less phone gives null.

## Out of scope
- Screens, the reminder button, debtor rows and the debtor age display.
- The fallback when there is no phone, and the "Reminder copied" behaviour.
- Any guard on who is a debtor.
- A year in the date.
- The screen word of the Reminder glossary entry, which the wiring part completes.

## Decisions
- An empty list of lines returns null, the same as null lines.
  - Reason: a Customer with a Balance above $0 always has at least one Sale still owing, so an empty list means the data disagree. A header with nothing under it would be a partial message.
- `renderReminder` has no guard on the Balance and does not decide who is a debtor.
  - Reason: only debtor rows with a Balance above $0 offer a reminder, and the debtor-rows part enforces that. The text only writes the figures it is given.
- `whatsappLink` returns null for a phone with no digits.
  - Reason: a wa.me link with no recipient makes the seller look for the customer by hand, so the message would not be ready to send.
- Dates stay dd/mm, with no year.
  - Reason: the Sale number already tells sales apart, and a format with the year would be a new rule for the whole app.
- The glossary gets the term Reminder now, marked as not yet shown on any screen.
  - Reason: the capability file `docs/product/reminder.md` needs a glossary concept to be named after. The wiring part adds the screen word.

## Risks
- The `still_owing` shape from the debtors endpoint (another part of GH-832) may differ from `sale_number`, `date`, `remaining`. The renderer must follow the endpoint as it is, not invent the shape.
- An error thrown from either module could carry the phone or the text into an error report.

## Screens
none

## Slices
### reminder-render-and-link
#### Acceptance criteria
- The reminder copy keys are in `web/src/copy/customers.ts`, with no currency literal, fixed decimals, Payment method, Product word or link.
- `renderReminder` builds the message from the given figures through the existing Money format and dd/mm helpers. It inserts names unescaped, keeps line order with no cap, and returns null for null or empty lines.
- `whatsappLink` is the only wa.me builder. It keeps digits only, encodes the text with `encodeURIComponent` and returns null when no digits are left.
- Neither module writes the phone or the text to console, storage or error reports.
- Both modules are listed in `web/scripts/docs/front-exclude.json`.
- The unit tests listed in the Spec pass with hand-written expected texts.
#### Risks
- debtors-lines-shape
- personal-data-in-errors