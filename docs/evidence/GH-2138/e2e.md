# GH-2138: the e2e specs run with the fix

Commit of both runs: `47963522dc48cf4ef7bc24b9e76cfc2499950e2b`. Both commands run from `web/`.

## The five specs

- Command: `npm run e2e -- homeDateLine.spec.ts offlineBanner.spec.ts productsHeader.spec.ts customersTitleRow.spec.ts mobile.spec.ts`

Lines as printed for `homeDateLine`, `offlineBanner`, `productsHeader`, `customersTitleRow` and the phone cells; the other `mobile.spec.ts` lines, all passed, are left out.

```
  ✓   3 [secure-origin] › e2e/customersTitleRow.spec.ts:79:5 › the Customers title row on a phone › at 246 px the "+" and the avatar share one line and nothing passes the screen (1.2s)
  ✓   2 [secure-origin] › e2e/offlineBanner.spec.ts:43:3 › on a computer at 900x800 the offline notice sits above the title, inside the column, and the rail stays tappable (8.6s)
  ✓   5 [secure-origin] › e2e/customersTitleRow.spec.ts:79:5 › the Customers title row on a phone › at 320 px the "+" and the avatar share one line and nothing passes the screen (713ms)
  ✓   7 [secure-origin] › e2e/customersTitleRow.spec.ts:79:5 › the Customers title row on a phone › at 375 px the "+" and the avatar share one line and nothing passes the screen (868ms)
  ✓   8 [secure-origin] › e2e/customersTitleRow.spec.ts:79:5 › the Customers title row on a phone › at 899 px the "+" and the avatar share one line and nothing passes the screen (721ms)
  ✓   9 [secure-origin] › e2e/customersTitleRow.spec.ts:93:5 › the Customers title row on a phone › at 320 px the title is not cut (994ms)
  ✓  10 [secure-origin] › e2e/customersTitleRow.spec.ts:93:5 › the Customers title row on a phone › at 375 px the title is not cut (621ms)
  ✓   6 [secure-origin] › e2e/offlineBanner.spec.ts:43:3 › on a computer at 1280x900 the offline notice sits above the title, inside the column, and the rail stays tappable (8.1s)
  ✓  11 [secure-origin] › e2e/offlineBanner.spec.ts:90:1 › with no Shell on a computer the offline notice is a row above the sign-in column, outside the toasts (794ms)
  ✓   4 [secure-origin] › e2e/productsHeader.spec.ts:152:1 › the row check rejects a clipped title, a gap under 8 px, a small action, a wrapped row and an avatar short of the edge (17ms)
  ✓  12 [secure-origin] › e2e/productsHeader.spec.ts:220:5 › the Products phone title row › at 320 px, text at 100 %, in light: one row, neutral round New product (1.2s)
  ✓  13 [secure-origin] › e2e/productsHeader.spec.ts:220:5 › the Products phone title row › at 246 px, text at 100 %, in light: one row, neutral round New product (893ms)
  ✓  14 [secure-origin] › e2e/productsHeader.spec.ts:220:5 › the Products phone title row › at 320 px, text at 130 %, in light: one row, neutral round New product (1.1s)
  ✓  15 [secure-origin] › e2e/productsHeader.spec.ts:220:5 › the Products phone title row › at 320 px, text at 100 %, in dark: one row, neutral round New product (1.2s)
  ✓  16 [secure-origin] › e2e/productsHeader.spec.ts:220:5 › the Products phone title row › at 246 px, text at 100 %, in dark: one row, neutral round New product (2.8s)
  ✓  17 [secure-origin] › e2e/productsHeader.spec.ts:220:5 › the Products phone title row › at 320 px, text at 130 %, in dark: one row, neutral round New product (2.9s)
  ✓  19 [mobile] › e2e/homeDateLine.spec.ts:84:5 › the date line at 320 px on /analysis, claro (2.2s)
  ✓  18 [mobile] › e2e/homeDateLine.spec.ts:84:5 › the date line at 320 px on /, claro (2.3s)
  ✓  20 [mobile] › e2e/homeDateLine.spec.ts:84:5 › the date line at 320 px on /, oscuro (2.3s)
  ✓  21 [mobile] › e2e/homeDateLine.spec.ts:84:5 › the date line at 320 px on /analysis, oscuro (1.9s)
  ✘  22 [mobile] › e2e/mobile.spec.ts:46:5 › phone standard at 320x568, claro (10.0m)
  ✘  23 [mobile] › e2e/mobile.spec.ts:46:5 › phone standard at 320x568, oscuro (10.0m)
  ✘  24 [mobile] › e2e/mobile.spec.ts:46:5 › phone standard at 375x812, claro (10.0m)
  ✘  26 [mobile] › e2e/mobile.spec.ts:46:5 › phone standard at 430x932, claro (10.0m)
  ✘  27 [mobile] › e2e/mobile.spec.ts:46:5 › phone standard at 430x932, oscuro (10.0m)
  ✘  25 [mobile] › e2e/mobile.spec.ts:46:5 › phone standard at 375x812, oscuro (10.0m)
  ✓  28 [mobile] › e2e/mobile.spec.ts:46:5 › phone standard at 246x437, claro (9.1m)
  ✓  29 [mobile] › e2e/mobile.spec.ts:46:5 › phone standard at 246x437, oscuro (9.2m)
  6 failed
  68 passed (31.8m)
```

The six failed cells each ended on this line:

```
    Test timeout of 600000ms exceeded.
```

## The six failed cells, rerun alone

- Command: `npm run e2e -- mobile.spec.ts --workers=2 -g "phone standard at (320x568|375x812|430x932)"`

```
✓ 660 modules transformed.
✓ built in 7.53s
  ✓  1 [mobile-setup] › e2e/mobile.setup.ts:11:1 › seed the mobile server (16.4s)
  ✓  2 [mobile] › e2e/mobile.spec.ts:46:5 › phone standard at 320x568, claro (7.7m)
  ✓  3 [mobile] › e2e/mobile.spec.ts:46:5 › phone standard at 320x568, oscuro (7.8m)
  ✓  4 [mobile] › e2e/mobile.spec.ts:46:5 › phone standard at 375x812, claro (7.3m)
  ✓  5 [mobile] › e2e/mobile.spec.ts:46:5 › phone standard at 375x812, oscuro (7.3m)
  ✓  6 [mobile] › e2e/mobile.spec.ts:46:5 › phone standard at 430x932, claro (7.0m)
  ✓  7 [mobile] › e2e/mobile.spec.ts:46:5 › phone standard at 430x932, oscuro (7.0m)
  7 passed (22.5m)
```
