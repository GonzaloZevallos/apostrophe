# GH-2138: the guard that nothing shared moves

## Red run, before the fix

- Command: `npm --prefix web run e2e -- nothingSharedMoves.spec.ts`
- Commit: `16cd3305b10bdf56f36dc307f608e016d332f65f`

Failure lines as printed: 180 in all, 90 at each width.

### State data

```
    320 px, state data, avatar top: home vs customers differ by 4.00 px
    320 px, state data, title or date vertical centre: home vs customers differ by 4.00 px
    320 px, state data, row height: home vs customers differ by 8.00 px
    320 px, state data, avatar top: home vs varieties differ by 4.00 px
    320 px, state data, title or date vertical centre: home vs varieties differ by 4.00 px
    320 px, state data, row height: home vs varieties differ by 8.00 px
    320 px, state data, avatar top: sales vs customers differ by 4.00 px
    320 px, state data, title or date vertical centre: sales vs customers differ by 4.00 px
    320 px, state data, row height: sales vs customers differ by 8.00 px
    320 px, state data, avatar top: sales vs varieties differ by 4.00 px
    320 px, state data, title or date vertical centre: sales vs varieties differ by 4.00 px
    320 px, state data, row height: sales vs varieties differ by 8.00 px
    320 px, state data, avatar top: customers vs analysis differ by 4.00 px
    320 px, state data, title or date vertical centre: customers vs analysis differ by 4.00 px
    320 px, state data, row height: customers vs analysis differ by 8.00 px
    320 px, state data, avatar top: varieties vs analysis differ by 4.00 px
    320 px, state data, title or date vertical centre: varieties vs analysis differ by 4.00 px
    320 px, state data, row height: varieties vs analysis differ by 8.00 px
    390 px, state data, avatar top: home vs customers differ by 4.00 px
    390 px, state data, title or date vertical centre: home vs customers differ by 4.00 px
    390 px, state data, row height: home vs customers differ by 8.00 px
    390 px, state data, avatar top: home vs varieties differ by 4.00 px
    390 px, state data, title or date vertical centre: home vs varieties differ by 4.00 px
    390 px, state data, row height: home vs varieties differ by 8.00 px
    390 px, state data, avatar top: sales vs customers differ by 4.00 px
    390 px, state data, title or date vertical centre: sales vs customers differ by 4.00 px
    390 px, state data, row height: sales vs customers differ by 8.00 px
    390 px, state data, avatar top: sales vs varieties differ by 4.00 px
    390 px, state data, title or date vertical centre: sales vs varieties differ by 4.00 px
    390 px, state data, row height: sales vs varieties differ by 8.00 px
    390 px, state data, avatar top: customers vs analysis differ by 4.00 px
    390 px, state data, title or date vertical centre: customers vs analysis differ by 4.00 px
    390 px, state data, row height: customers vs analysis differ by 8.00 px
    390 px, state data, avatar top: varieties vs analysis differ by 4.00 px
    390 px, state data, title or date vertical centre: varieties vs analysis differ by 4.00 px
    390 px, state data, row height: varieties vs analysis differ by 8.00 px
```

### States loading, error, empty and offline

```
    Error: 320 px, state loading, avatar top: home vs customers differ by 4.00 px
    320 px, state loading, title or date vertical centre: home vs customers differ by 4.00 px
    Error: 390 px, state loading, avatar top: home vs customers differ by 4.00 px
    390 px, state loading, title or date vertical centre: home vs customers differ by 4.00 px
    320 px, state error, avatar top: home vs customers differ by 4.00 px
    320 px, state error, title or date vertical centre: home vs customers differ by 4.00 px
    390 px, state error, avatar top: home vs customers differ by 4.00 px
    390 px, state error, title or date vertical centre: home vs customers differ by 4.00 px
    320 px, state empty, avatar top: home vs customers differ by 4.00 px
    320 px, state empty, title or date vertical centre: home vs customers differ by 4.00 px
    390 px, state empty, avatar top: home vs customers differ by 4.00 px
    390 px, state empty, title or date vertical centre: home vs customers differ by 4.00 px
    320 px, state offline, avatar top: home vs customers differ by 4.00 px
    320 px, state offline, title or date vertical centre: home vs customers differ by 4.00 px
    390 px, state offline, avatar top: home vs customers differ by 4.00 px
    390 px, state offline, title or date vertical centre: home vs customers differ by 4.00 px
```

32 more lines of each of these four states left out.

### Run summary

```
  2 failed
    [secure-origin] › e2e/nothingSharedMoves.spec.ts:225:5 › nothing shared moves on a phone › at 320 px every tab and state keeps the shared elements in place 
    [secure-origin] › e2e/nothingSharedMoves.spec.ts:225:5 › nothing shared moves on a phone › at 390 px every tab and state keeps the shared elements in place 
  3 passed (3.4m)
```
