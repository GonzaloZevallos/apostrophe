# GH-2196: the guard that nothing shared moves on a computer

Tab id `varieties` is Products.

## Red run, with the old rail rule restored locally

- Command: `npm --prefix web run e2e -- nothingSharedMoves.spec.ts -g '1280 px the side rail'`
- Commit: `73bfe7ac580fe37c386e0c31251ed58603e29a69`
- Local edit, not committed, in `web/src/shell/chrome.ts`, restored with `git checkout` after the run:
  `railNuevaVenta: kindOf(screen, 'computer') !== 'form',` became
  `railNuevaVenta: kindOf(screen, 'computer') === 'root',`

Products redirects to the open Product, which is a card, so it loses the rail's New sale and every
link below it moves up.

```
  ✘  1 [secure-origin] › e2e/nothingSharedMoves.spec.ts:472:3 › nothing shared moves › at 1280 px the side rail and the page titles stay in place between tabs (13.8s)

    Error: 1280 px, link "New sale": missing on tab varieties
    1280 px, link "Home" top: home vs varieties differ by 76.00 px, expected 0.00 px
    1280 px, link "Sales" top: home vs varieties differ by 76.00 px, expected 0.00 px
    1280 px, link "Customers" top: home vs varieties differ by 76.00 px, expected 0.00 px
    1280 px, link "Products" top: home vs varieties differ by 76.00 px, expected 0.00 px
    1280 px, link "Expenses" top: home vs varieties differ by 76.00 px, expected 0.00 px
    1280 px, link "Analysis" top: home vs varieties differ by 76.00 px, expected 0.00 px
    1280 px, link "Home" top: sales vs varieties differ by 76.00 px, expected 0.00 px
    1280 px, link "Sales" top: sales vs varieties differ by 76.00 px, expected 0.00 px
    1280 px, link "Customers" top: sales vs varieties differ by 76.00 px, expected 0.00 px
    1280 px, link "Products" top: sales vs varieties differ by 76.00 px, expected 0.00 px
    1280 px, link "Expenses" top: sales vs varieties differ by 76.00 px, expected 0.00 px
    1280 px, link "Analysis" top: sales vs varieties differ by 76.00 px, expected 0.00 px
    1280 px, link "Home" top: customers vs varieties differ by 76.00 px, expected 0.00 px
    1280 px, link "Sales" top: customers vs varieties differ by 76.00 px, expected 0.00 px
    1280 px, link "Customers" top: customers vs varieties differ by 76.00 px, expected 0.00 px
    1280 px, link "Products" top: customers vs varieties differ by 76.00 px, expected 0.00 px
    1280 px, link "Expenses" top: customers vs varieties differ by 76.00 px, expected 0.00 px
    1280 px, link "Analysis" top: customers vs varieties differ by 76.00 px, expected 0.00 px
    1280 px, link "Home" top: varieties vs expenses differ by -76.00 px, expected 0.00 px
    1280 px, link "Sales" top: varieties vs expenses differ by -76.00 px, expected 0.00 px
    1280 px, link "Customers" top: varieties vs expenses differ by -76.00 px, expected 0.00 px
    1280 px, link "Products" top: varieties vs expenses differ by -76.00 px, expected 0.00 px
    1280 px, link "Expenses" top: varieties vs expenses differ by -76.00 px, expected 0.00 px
    1280 px, link "Analysis" top: varieties vs expenses differ by -76.00 px, expected 0.00 px
    1280 px, link "Home" top: varieties vs analysis differ by -76.00 px, expected 0.00 px
    1280 px, link "Sales" top: varieties vs analysis differ by -76.00 px, expected 0.00 px
    1280 px, link "Customers" top: varieties vs analysis differ by -76.00 px, expected 0.00 px
    1280 px, link "Products" top: varieties vs analysis differ by -76.00 px, expected 0.00 px
    1280 px, link "Expenses" top: varieties vs analysis differ by -76.00 px, expected 0.00 px
    1280 px, link "Analysis" top: varieties vs analysis differ by -76.00 px, expected 0.00 px

  1 failed
```

## Green run

- Command: `npm --prefix web run e2e -- nothingSharedMoves.spec.ts`
- Commit: `73bfe7ac580fe37c386e0c31251ed58603e29a69`

```
Running 13 tests using 1 worker

  ✓   1 [secure-origin] › e2e/nothingSharedMoves.spec.ts:444:5 › nothing shared moves › at 320 px every tab and state keeps the shared elements in place (24.6s)
  ✓   2 [secure-origin] › e2e/nothingSharedMoves.spec.ts:444:5 › nothing shared moves › at 390 px every tab and state keeps the shared elements in place (23.8s)
  ✓   3 [secure-origin] › e2e/nothingSharedMoves.spec.ts:472:3 › nothing shared moves › at 1280 px the side rail and the page titles stay in place between tabs (13.1s)
  ✓   4 [secure-origin] › e2e/nothingSharedMoves.spec.ts:498:3 › nothing shared moves › a tab whose reads fail is refused as not having reached its data (17.9s)
  ✓   5 [secure-origin] › e2e/nothingSharedMoves.spec.ts:525:3 › nothing shared moves › a computer tab whose reads fail is refused as not having reached its data (1.4s)
  ✓   6 [secure-origin] › e2e/nothingSharedMoves.spec.ts:534:3 › nothing shared moves › a computer tab is refused while the rail hints at a missing price (18.0s)
  ✓   7 [secure-origin] › e2e/nothingSharedMoves.spec.ts:548:1 › the comparison refuses a gap over 0.5 px between tabs or states, and no other (6ms)
  ✓   8 [secure-origin] › e2e/nothingSharedMoves.spec.ts:561:1 › a screen without the shared elements is refused one missing element at a time (17.2s)
  ✓   9 [secure-origin] › e2e/nothingSharedMoves.spec.ts:583:1 › the computer comparison accepts an expected title offset and refuses any other gap (4ms)
  ✓  10 [secure-origin] › e2e/nothingSharedMoves.spec.ts:597:1 › the computer comparison refuses a link one tab lacks, whichever side lacks it (2ms)
  ✓  11 [secure-origin] › e2e/nothingSharedMoves.spec.ts:610:1 › the computer comparison refuses a rail, gear, title or link that every tab lacks (2ms)
  ✓  12 [secure-origin] › e2e/nothingSharedMoves.spec.ts:619:1 › the tables of computer exceptions are refused a key or an offset that excepts nothing (2ms)
  ✓  13 [secure-origin] › e2e/nothingSharedMoves.spec.ts:630:1 › a computer rail is refused a link with no name, a repeated one, another accessible name or a short foot (17.3s)

  13 passed (2.6m)
```

## Title top offsets at 1280 px

Signed, `top(tab) - top(analysis)`. Analysis and Sales are at 0. Every left edge and every rail
measure is equal, so no CSS changed.

| Tab id | Offset | Reason |
| --- | --- | --- |
| `home` | +18 px | the Business name is drawn above the title (permanent) |
| `customers` | +7 px | the 30 px title is centred in the 44 px row it shares with New customer |
| `varieties` | +31 px | the open Product draws its back arrow, 31 px tall, above both panes |
| `expenses` | +1 px | the 42 px title is centred in the 44 px row it shares with the month and Add expense |
