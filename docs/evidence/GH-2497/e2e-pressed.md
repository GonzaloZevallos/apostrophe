# GH-2497, part 3: the pressed Customers row on the phone

## Command

    npm --prefix web run e2e -- customerRowPress.spec.ts

It rebuilds the front (`vite build`) before each run.

## Base (spec in place, `app.css` unchanged, head `4f1533dc0`)

6 failed, each at "the rounded corners": expected `16px`, received `0px`.

- `a pressed Customers row is a soft rounded fill, light at 320 px`
- `a pressed Customers row is a soft rounded fill, light at 390 px`
- `a pressed Customers row is a soft rounded fill, light at 430 px`
- `a pressed Customers row is a soft rounded fill, dark at 320 px`
- `a pressed Customers row is a soft rounded fill, dark at 390 px`
- `a pressed Customers row is a soft rounded fill, dark at 430 px`

## With the fix

`6 passed (1.5m)`: the same six tests.

## How the press is made

The finger is real (DevTools protocol, held still, ended with `touchCancel`), but `:active` is
forced with `CSS.forcePseudoState` while it is down. In the e2e Chromium (headless shell) a held
injected touch never sets `:active`: the first run of the spec, which polled for it, timed out
after 17 s in all six cases, and a probe on a bare page read `matches(':active')` false in 20 of
20 samples over 2 s of holding, with no `contextmenu` either. A touch that ends at once (a tap)
does set it, briefly. So this run proves the styles of a pressed row, not that a finger starts
the press, and nothing here shows what iOS does.

## What the captures show

Taken by a throwaway spec, not committed, with a finger held on the debtor's row and `:active`
forced on both rows at once, confirmed before and after each capture. The data is invented.

- [pressed-390-light.png](pressed-390-light.png): both rows have a white rounded fill that runs
  past the avatar on the left and past the amount or the chevron on the right.
- [pressed-390-dark.png](pressed-390-dark.png): the same, with the dark theme's surface colour.

At 320 and 430 px, in both themes, looked at and not committed: the same rounded fill on both
rows, with air on both sides and nothing cut at the screen's edges. At 320 px the debtor's name
is shortened with an ellipsis, inside the fill.
