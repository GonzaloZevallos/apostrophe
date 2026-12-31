import { render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { flipViewport, stubViewport } from '../test-viewport'
import SaveFailureSlot, { type SaveFailure } from './SaveFailureSlot'

const MESSAGES: SaveFailure[] = [
  { key: 'offline', kind: 'offline' },
  { key: 'notSaved', kind: 'refusal', words: 'Not saved.' },
  { key: 'alreadySaved', kind: 'refusal', words: 'Already saved.' },
]

/** The words of each sizer: a sizer is a hidden child of the slot, and its words are only in `data-sizer`. */
function sizedWords(slot: HTMLElement): string[][] {
  return [...slot.children]
    .filter((child) => child.getAttribute('aria-hidden') === 'true')
    .map((sizer) => [...sizer.querySelectorAll<HTMLElement>('[data-sizer]')].map((leaf) => leaf.dataset.sizer ?? ''))
}

function draw(messages: readonly SaveFailure[], current: string | null) {
  const view = render(<SaveFailureSlot messages={messages} current={current} />)
  const slot = () => view.container.firstElementChild as HTMLElement
  return {
    slot,
    show: (next: string | null) => view.rerender(<SaveFailureSlot messages={messages} current={next} />),
  }
}

test('empty, it holds a sizer for every message and shows no text and no role', () => {
  const { slot } = draw(MESSAGES, null)

  expect(sizedWords(slot())).toEqual([
    ["You're offline", 'apostrophe needs a connection.'],
    ['Not saved.'],
    ['Already saved.'],
  ])
  expect(slot().textContent).toBe('')
  expect(slot().querySelectorAll('[role], [id], [aria-live]')).toHaveLength(0)
  expect(slot()).not.toHaveAttribute('role')
  expect(slot()).not.toHaveAttribute('aria-live')
})

test('a fourth message gets its sizer and can be the one shown', () => {
  const four: SaveFailure[] = [...MESSAGES, { key: 'other', kind: 'refusal', words: 'Another failure.' }]
  const { slot } = draw(four, 'other')

  expect(sizedWords(slot())).toHaveLength(4)
  expect(sizedWords(slot()).at(-1)).toEqual(['Another failure.'])
  expect(screen.getByRole('alert')).toHaveTextContent('Another failure.')
})

test.each([
  ['offline', 'status', "You're offline"],
  ['notSaved', 'alert', 'Not saved.'],
  ['alreadySaved', 'alert', 'Already saved.'],
])('current %s shows that message alone, with its own role, beside the sizers', (current, role, words) => {
  const { slot } = draw(MESSAGES, current)

  expect(screen.getByRole(role)).toHaveTextContent(words)
  expect([...screen.queryAllByRole('status'), ...screen.queryAllByRole('alert')]).toHaveLength(1)
  expect(sizedWords(slot())).toHaveLength(3)
  expect([...slot().children].filter((child) => child.textContent !== '')).toHaveLength(1)
})

test('another failure is a new alert, and none is left when the current one goes', () => {
  const { slot, show } = draw(MESSAGES, 'notSaved')
  const first = screen.getByRole('alert')

  show('alreadySaved')
  expect(screen.getByRole('alert')).toHaveTextContent('Already saved.')
  expect(first).not.toBeInTheDocument()

  show(null)
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(slot().textContent).toBe('')
  expect(sizedWords(slot())).toHaveLength(3)
})

test('two refusals shown in two slots do not share an id', () => {
  render(
    <>
      <SaveFailureSlot messages={MESSAGES} current="notSaved" />
      <SaveFailureSlot messages={MESSAGES} current="notSaved" />
    </>,
  )
  const [first, second] = screen.getAllByRole('alert')
  expect(first?.id).toBeTruthy()
  expect(first?.id).not.toBe(second?.id)
})

const HEIGHT = '--save-failure-height'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

/** The slot as a phone sheet holds it: inside `.sheet__body`, with its box `height()` px tall. */
function drawInSheet(height: () => number) {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    () => ({ height: height() }) as DOMRect,
  )
  const sheet = (held: boolean) => (
    <div className="sheet__body" data-testid="body">
      <div>{held && <SaveFailureSlot messages={MESSAGES} current={null} />}</div>
    </div>
  )
  const view = render(sheet(true))
  const body = screen.getByTestId('body')
  return { published: () => body.style.getPropertyValue(HEIGHT), unmountSlot: () => view.rerender(sheet(false)) }
}

test('on a phone it publishes its height on the nearest sheet body, rounded up, and removes it on unmount', () => {
  const { published, unmountSlot } = drawInSheet(() => 40.2)
  expect(published()).toBe('41px')

  unmountSlot()
  expect(published()).toBe('')
})

test('where the browser has a ResizeObserver, a taller slot republishes its height', () => {
  let resized: () => void = () => undefined
  const disconnect = vi.fn()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resized = callback
      }
      observe(): void {}
      disconnect = disconnect
    },
  )
  let height = 20
  const { published, unmountSlot } = drawInSheet(() => height)

  height = 56
  resized()
  expect(published()).toBe('56px')

  unmountSlot()
  expect(disconnect).toHaveBeenCalled()
})

test('it publishes nothing on a computer, and removes the height when the layout becomes one', () => {
  stubViewport('phone')
  const { published } = drawInSheet(() => 40)
  expect(published()).toBe('40px')

  flipViewport('computer')
  expect(published()).toBe('')
})
