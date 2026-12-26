import { waitFor } from '@testing-library/react'
import { Component, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { keys } from '../api/keys'
import { queryClient } from '../queryClient'
import { installErrorHooks, rootErrorOptions } from './hooks'

const fetched = vi.fn<typeof fetch>()
let remove: () => void = () => undefined
let root: Root | undefined

beforeEach(() => {
  fetched.mockReset().mockResolvedValue(new Response(null, { status: 204 }))
  vi.stubGlobal('fetch', fetched)
  // Outside `act`, which would keep an uncaught error to itself instead of letting it reach `window`.
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', false)
  queryClient.setQueryData(keys.me(), { email: 'ana@x.com' })
  remove = installErrorHooks(window)
})

afterEach(() => {
  root?.unmount()
  root = undefined
  remove()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  queryClient.clear()
})

const kinds = () => fetched.mock.calls.map(([, init]) => (JSON.parse(String(init?.body)) as { kind: string }).kind)

/** An error with no frames, so none of this file's addresses makes it look foreign. */
function frameless<E extends Error>(error: E): E {
  error.stack = ''
  return error
}

/** Fires `type` at `window` as the browser would, with `detail` on the event. */
function fire(type: 'error' | 'unhandledrejection', detail: object): Event {
  const event = Object.assign(new Event(type, { cancelable: true }), detail)
  window.dispatchEvent(event)
  return event
}

describe('installErrorHooks', () => {
  it('reports the error of an error event and the reason of a rejection, preventing neither', () => {
    const thrown = fire('error', { error: frameless(new RangeError()) })
    const rejected = fire('unhandledrejection', { reason: frameless(new TypeError()) })

    expect(kinds()).toEqual(['RangeError', 'TypeError'])
    expect([thrown.defaultPrevented, rejected.defaultPrevented]).toEqual([false, false])
  })

  it('sends one report for one error object seen by two hooks', () => {
    const error = frameless(new Error())

    fire('error', { error })
    fire('unhandledrejection', { reason: error })
    rootErrorOptions.onCaughtError?.(error, {})

    expect(kinds()).toEqual(['Error'])
  })

  it.each([null, undefined])('sends nothing for an error event whose error is %s', (error) => {
    fire('error', { error, message: 'Script error.' })

    expect(fetched).not.toHaveBeenCalled()
  })

  it.each([undefined, null])('reports a rejection with the reason %s as OtherThrown', (reason) => {
    fire('unhandledrejection', { reason })

    expect(kinds()).toEqual(['OtherThrown'])
  })

  it('stops listening when asked to', () => {
    remove()
    // With no `error` listener at all, the runner takes the fired event for a failure of its own.
    const other = () => undefined
    window.addEventListener('error', other)

    fire('error', { error: frameless(new Error()) })
    fire('unhandledrejection', { reason: frameless(new Error()) })

    window.removeEventListener('error', other)
    expect(fetched).not.toHaveBeenCalled()
  })
})

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? <p>failed</p> : this.props.children
  }
}

describe('the root options', () => {
  function Broken(): ReactNode {
    throw frameless(new TypeError())
  }

  function draw(element: ReactNode): HTMLElement {
    // React and jsdom log what these tests throw on purpose.
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const container = document.createElement('div')
    root = createRoot(container, rootErrorOptions)
    root.render(element)
    return container
  }

  it('leaves an uncaught render error to React, whose default reaches the window hook: one report', async () => {
    expect(Object.keys(rootErrorOptions)).toEqual(['onCaughtError'])

    draw(<Broken />)

    await waitFor(() => expect(kinds()).toEqual(['TypeError']))
  })

  it('reports an error a boundary caught, once, and logs nothing of its own', async () => {
    const container = draw(
      <Boundary>
        <Broken />
      </Boundary>,
    )

    await waitFor(() => expect(container).toHaveTextContent('failed'))
    expect(kinds()).toEqual(['TypeError'])
    expect(console.error).not.toHaveBeenCalled()
  })
})
