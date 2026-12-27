---
status: draft
---
## Goal

Sellers who check Home or Analysis get a summary line with only figures that mean something across everything they sell. The line under the amount sold in Home (Today, Week and Month) keeps the number of sales and the average. The line under "You sold in the month" in Analysis keeps given away and the average margin. Neither shows a quantity sold any more, because that quantity adds up different products and answers no question. This replaces what #1581 shipped on these lines.

## Acceptance criteria

- For a business that sells in one Unit, Home shows only the number of sales and the average in Today, Week and Month, for example "3 sales · average $ 100", on the phone and on the computer.
- For a business that sells in several Units, Home shows the same line, with no quantity and no separator left at the end.
- A Home period without sales reads "0 sales" and nothing else, for both kinds of business.
- The line under "You sold in the month" in Analysis shows no quantity sold and no word "sold", with or without sales in the month, for both kinds of business.
- That Analysis line starts with given away, with no separator before it, and given away, its pending mark and the average margin read as before.
- "By product" in Analysis still shows each Product's sold and given-away quantity in its own Unit.
- The week and month rows of Analysis still show "Sold" as before.
- No response of the API changes.
- The tests of the code that words these lines, the screen tests and the e2e that reads them expect the new text, with made-up figures, and no removed element is put back, visible or hidden.
- The passages of `sold-quantity.md`, `analysis.md` and `results.md` in `docs/product`, and the Sold quantity entry in `CONTEXT.md`, no longer promise a quantity on these two lines.

## Out of scope

- Quantities per category, which come with categories in the reports of #398.
- Removing or changing any field of the API.
- Any change to "By product" or to Sales, whose period total already shows no quantity.
- The "Sold" figure in the week and month rows of Analysis.

## Decisions

- The week and month rows of Analysis keep their "Sold" figure.
  - Reason: the request names the lines to change and these rows are not among them, although they also add up different products; removing them is a follow-up for the owner to choose.
- When the whole cost of the gifts is still unknown, the Analysis line starts with "given away" without an amount, and its "without cost" mark stays on the line below.
  - Reason: this is how the figure already behaves, and an unknown cost is never shown as $ 0.
- Home and Analysis still show their generic error when the server sends a sold quantity that cannot be read, even though these lines no longer show it.
  - Reason: the request changes what is shown, not how the answer is read, and a malformed answer is a defect that should not go unnoticed.

## Risks

- While the week and month rows of Analysis keep "Sold", the seller still sees quantities added up across products there.
- An approved drawing or a screen image may still show the old line; the written definition wins, and the images that show it are regenerated.

## Screens

The screens come from the design stage.

## Slices

### summary-lines-without-quantity

#### Acceptance criteria

- Home shows only the number of sales and the average in Today, Week and Month, and "0 sales" without sales, for a business with one Unit and for one with several.
- The line under "You sold in the month" in Analysis shows given away and the average margin, with no quantity sold and no leftover separator.
- "By product", the week and month rows of Analysis, Sales and every response of the API stay as they were.
- The tests and the e2e that read these lines expect the new text, and no removed element is put back.
- The passages of `docs/product` and `CONTEXT.md` that promised the quantity on these lines are corrected.

#### Risks

- none