# GH-2497, part 3: the pressed Customers row on the phone

## Command

    npm --prefix web run e2e -- customerRowPress.spec.ts

It rebuilds the front (`vite build`) before each run.

## Base (spec in place, `app.css` unchanged, stylesheet of `4f1533dc0`)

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
forced with `CSS.forcePseudoState` while it is down, because no Chromium tried sets it for a held
injected touch. So this run proves the styles of a pressed row, not that a finger starts the
press, and nothing here shows what iOS does. The owner accepted the forced state, and checks what a
real iPhone shows after the change lands.

The spec does check how the real touch ends: the row's link must hear `touchcancel` and nothing
else. With `touchCancel` changed to `touchEnd` for one run, `light at 390 px` failed with
"the touch ends cancelled, with no lift and no click to open the row", receiving `touchend`,
`click`.

## Browser builds tried for a press from the held touch

Playwright 1.63.0, on Linux. The full Chromium builds need a short `TMPDIR`: with a long one they
abort at startup with "Socket path too long". `$SHORT` is such a directory. Each run held one
touch (a `touchStart`, or the long `synthesizeTapGesture`) and read `matches(':active')` about every
100 ms; `0` is not pressed.

| Build | How | Readings |
|---|---|---|
| Headless shell 153.0.8010.12 | Playwright, emulated touch; and `hasTouch` + `isMobile` | 0 in 20 of 20, both |
| Chromium 153.0.8010.12, new headless | the same two | 0 in 20 of 20, both |
| Google Chrome 157.0.8103.38, new headless | the same two | 0 in 20 of 20, both |
| Chromium 153.0.8010.12, headed under `xvfb-run` | the same two | 0 in 20 of 20, both |
| Chrome 157 and headed Chromium 153 | `synthesizeTapGesture` of 1200 ms; `setEmitTouchEventsForMouse` (`mobile`), `setTouchEmulationEnabled` or a `timestamp`, then `touchStart` | 0 in 14 of 14, all |
| The three binaries above, without Playwright | the script below | 0 in 20 of 20, all |

No run fired `contextmenu`, so the long press did not start either. A touch that ends at once (a
tap) did set `:active`, briefly, on the headless shell.

The script without Playwright, run as `TMPDIR=$SHORT node raw.mjs <browser binary>` (Node 24):

```js
import { spawn } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
const [bin] = process.argv.slice(2)
const chrome = spawn(bin, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${mkdtempSync(process.env.TMPDIR + '/p')}`, '--no-sandbox', '--no-first-run', 'about:blank'])
const port = await new Promise((ok) => chrome.stderr.on('data', (d) => { const m = /127\.0\.0\.1:(\d+)/.exec(d); if (m) ok(m[1]) }))
const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl)
await new Promise((ok) => (ws.onopen = ok))
let id = 0
const waiting = new Map()
ws.onmessage = (m) => { const d = JSON.parse(m.data); waiting.get(d.id)?.(d) }
const send = (method, params = {}) => new Promise((ok) => { waiting.set(++id, ok); ws.send(JSON.stringify({ id, method, params })) })
const js = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result.result.value
await js(`document.write('<style>a{display:block;height:80px}a:active{color:red}</style><a href="#x" id=a>row</a>'); window.log=[]; for (const t of ['touchstart','contextmenu','click']) addEventListener(t,()=>log.push(t),true)`)
await new Promise((ok) => setTimeout(ok, 800))
await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 30, y: 30 }] })
const seen = []
for (let i = 0; i < 20; i++) { seen.push(await js(`+document.getElementById('a').matches(':active')`)); await new Promise((ok) => setTimeout(ok, 100)) }
console.log('raw CDP', bin.split('/').pop(), seen.join(''), await js('log.join(" ")'))
chrome.kill('SIGKILL'); process.exit(0)
```

Its output:

```
raw CDP google-chrome 00000000000000000000 touchstart
raw CDP chrome 00000000000000000000 touchstart
raw CDP chrome-headless-shell 00000000000000000000 touchstart
```

## What the captures show

Taken by a throwaway spec, not committed, with a finger held on the debtor's row and `:active`
forced on both rows at once, confirmed before and after each capture. The data is invented.

- [pressed-390-light.png](pressed-390-light.png): both rows have a white rounded fill that runs
  past the avatar on the left and past the amount or the chevron on the right.
- [pressed-390-dark.png](pressed-390-dark.png): the same, with the dark theme's surface colour.

At 320 and 430 px, in both themes, looked at and not committed: the same rounded fill on both
rows, with air on both sides and nothing cut at the screen's edges. At 320 px the debtor's name
is shortened with an ellipsis, inside the fill.

## The `Clientes` design comparison

`scripts/design/compare.sh --only Clientes` gives the sample app 120 s, which it outlasted on this
machine (load average about 40). The same script with a 450 s wait captured the screen. The
built screen at rest draws its rows with no fill and no shadow, as before; its differences from the
prototype (language, data, no buttons on the closed row) are not from this change.
