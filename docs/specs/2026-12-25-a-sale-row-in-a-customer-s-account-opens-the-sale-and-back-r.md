---
status: draft
---
## Goal

A seller looking at a Customer's Account can open any Sale in it from its row and go back to the same place on the card. It is for the seller on the phone, often with that Customer asking what they owe, who needs to check or explain a charge without losing their place. The computer gets the same link with no dedicated polish. This is part 2 of 2 of GH-2061: the Sale's page already handles the return, and this part adds the way in.

## Acceptance criteria

- Every Sale row in the Customer card's Account (paid, left owing, nothing to pay) is a link that opens its own Sale in one tap.
- Payment rows are not links, and their delete button is not inside a link.
- The Sale rows of the card drawn behind a Sheet are not links.
- A Sale row's link is named by the row's own text, has no `aria-label`, shows the usual keyboard focus and has a target of at least 44 px.
- Apart from reacting while pressed, a Sale row keeps today's text, colours and layout, with no chevron, link colour or underline, and no more truncation than today at 320 px.
- The link wraps the row's content and not the whole row; `children` are siblings of the link, and a row without `to` renders today's DOM unchanged.
- Opened from the Account, the Sale's back arrow carries the Customer's name once a loaded Sale gives it; before that, or when the Sale is gone, it says `‹ Sales` and still returns to the card.
- A Sale opened from anywhere other than the Account shows `‹ Sales` at every stage.
- One back action returns to the same card with its data, at the same scroll position or the nearest possible, checked by an e2e test at 320 px wide.
- When the Sale opened from the Account no longer exists, the card is read again on return and never shows the old list with that Sale.
- While the Account's first read is pending, its section shows `Loading`; when the read fails, it shows today's failed-read line.
- Voiding from the Sale's page still ends in Sales.
- `customers.md`, `navigation.md` and `sale-detail.md` state this behaviour in Rioplatense Spanish, with the wording the request gives.
- No new copy, no scroll code and no mobile-check offender entry is added, and `ci-ok` is green.

## Out of scope

- Opening Payment rows.
- Any new delete control on Sale rows.
- New copy.
- Any change to how scroll position is restored (ADR-0069).
- Any change to where voiding a Sale ends.
- Dedicated polish for the computer.

## Decisions

- Only a gone Sale makes the Customer's card read again; any other failed read of the Sale leaves the card's data and an already shown name alone.
  - Reason: a dropped connection does not mean the Account changed, and clearing the card would cost the seller the place this task protects.
- The new success criterion in `customers.md` is number 74, or the next free number if 74 is taken.
  - Reason: the last criterion there today is 73, and another task may add one first.
- Where `sale-detail.md` and PM's approved text in commit `a7d7db2fe` state the same rule, the commit's wording is kept and nothing is duplicated.
  - Reason: that text was already approved, and two versions of one rule could drift apart.

## Risks

- The return position could be off if the card is still short when the page goes back. The e2e test covers it by accepting the maximum scroll as the nearest possible position.
- The new link box could shift the row's layout at 320 px. The e2e test checks where the text block and the figures sit.

## Screens

The screens come from the design stage.

## Slices

### open-sale-from-account

#### Acceptance criteria

- Every Sale row in the Customer card's Account opens its own Sale in one tap; Payment rows and the card behind a Sheet have no links to Sales.
- A Sale row looks as it does today apart from reacting while pressed, with a target of at least 44 px.
- One back action returns to the same card at the same scroll position or the nearest possible, checked by an e2e test at 320 px wide.
- `Loading` shows while the Account's first read is pending.
- `customers.md`, `navigation.md` and `sale-detail.md` are updated, and `ci-ok` is green.

#### Risks

- none
