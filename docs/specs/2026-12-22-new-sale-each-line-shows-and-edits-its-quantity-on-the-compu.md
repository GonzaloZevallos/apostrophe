---
status: draft
---
## Goal

A seller registering an order on the computer sees each line's quantity and total on the line itself, and corrects the quantity there, without opening the line's detail. On the phone, a line also shows its total when its quantity is not 1. The Customer popup is seen whole when the sale is empty.

## Acceptance criteria

- On the computer, each line of the sale shows the Product's name, a Quantity field in the Product's Unit, the price per unit and the line total.
- All four are readable at the panel's narrowest width, and a long name wraps without being cut.
- Typing a quantity, or using − / +, updates the line total and the sale total.
- With 5 units of a Product that reach its Bulk minimum, the line shows the Bulk price and the total at that price.
- A quantity the phone refuses is refused on the computer with the same sentence, under the line, after leaving the field; the line then shows No price and no total.
- − is disabled when the next step would reach 0 or less, and the line stays in the sale; Remove line in the detail removes it.
- A line without a price shows No price and no total, and its quantity can only be decreased.
- While prices load, the line shows the loading mark and no old figure.
- A line whose Product is gone shows No price and the existing sentence under the line once the reads are ready, and the loading mark before that.
- A Gift line shows "gift" and a total of $0, with no price per unit, and stays a Gift when its quantity changes.
- A line with a Special price shows "special" and the typed total, with no price per unit, and that total does not change with the quantity.
- Clicking the Product's name opens the line's detail; using the Quantity field does not.
- Adding from the table a Product already in the sale raises the quantity shown on its line.
- The line row computes no money: price and total come from the host's one `pricing`.
- On the phone, a line whose quantity is not 1 also shows its total, and a line whose quantity is 1 ("1,00" included) looks as it does today.
- On the computer with an empty sale, the open Customer popup is not clipped, and the focused Customer field does not cover its label.
- The sale total and Collect stay in view and the page does not scroll at 1280x600.
- Testing Library tests on the register cover the quantity shown, typed and moved with − / +, the disabled −, removal from the detail, a refusal, a Gift, a Special price and the total for 5 units at the Bulk price.
- One e2e at 1280x600 covers three lines with different quantities and the Customer popup open on an empty sale.
- `docs/product/new-sale-register.md` no longer states the GH-868 departure.

## Out of scope

- Removing a line with −.
- Marking a Gift or setting a Special price on the line; both stay in the line's detail.
- Changes to the Pricing rules, the refusals, Collect or the line's detail.
- Counting how often the field or the detail is used.
- Restyling the panel or the Products table.

## Decisions

- − at the smallest step is disabled and does not remove the line. The request says it "removes the line as on the phone", but the phone does not do that today; approving this Spec confirms the phone's current behaviour. If the owner wants − to remove the line, he must say whether on the computer only or on the phone too.
  - Reason: the request asks for the same behaviour as the phone, and there a line is removed only with Remove line, so a repeated click never loses a line.
- Gift and Special price lines on the computer show their mark and their total, without a price per unit.
  - Reason: neither total comes from a price per unit, so showing one would mislead.
- On the phone, "not 1" is judged on the quantity as read, not on the typed text.
  - Reason: "1" and "1,00" are the same quantity.
- The existing price cell on the phone does not change; only the total is added.
  - Reason: the owner asked only for the total there.
- The price per unit and the line total must be told apart at a glance, and the design stage decides how.
  - Reason: two amounts side by side can be read one for the other.
- Success is judged by the tests, the e2e and the owner registering a real order of several lines; no usage count is built.
  - Reason: a count would add work that does not help the seller.
- If the task does not fit, the phone's line total is cut first, and the cut is stated.
  - Reason: the owner set that order in the request.

## Risks

- The line row is shared by the phone and the computer, so a change for one can alter the other.
- The panel is narrow: name, field, price and total may not fit on one row.
- Showing the Customer popup whole touches the panel's scroll area, which also keeps the total and Collect in view.
- The computer layout is already live, so sellers see any defect as soon as it ships.
- The approved computer drawing shows the quantity as text, not as an editable field, so the result differs from it.

## Screens

The screens come from the design stage: the New sale line on the computer, the line's total on the phone, and the Customer popup open on an empty sale.

## Slices

### register-line-quantity-and-total

#### Acceptance criteria

- On the computer, each line shows and edits its quantity and shows its price per unit and total, with the phone's refusals and limits.
- Gift, Special price, no price, loading and gone Product each show on the line as this Spec states.
- On the phone, a line whose quantity is not 1 also shows its total.
- On the computer with an empty sale, the Customer popup is seen whole and its field does not cover its label.
- The register tests and the e2e at 1280x600 pass.

#### Risks

- none
