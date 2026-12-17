import { useState } from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import type { QuantityFloor } from '../domain/stepQuantity'
import type { Unit } from '../domain/units'
import { UNIT_KEYS } from '../copy/units'
import { QUANTITY_FIELD_CLASS, QUANTITY_FIELD_MIN_CH, QuantityField } from './QuantityField'

interface HostProps {
  unit: Unit | null
  text?: string
  checked?: boolean
  floor?: QuantityFloor
  readOnly?: boolean
  decreaseOnly?: boolean
  log?: string[]
}

function Host({ unit, text = '', checked = false, floor = 'positive', readOnly = false, decreaseOnly, log }: HostProps) {
  const [state, setState] = useState({ text, checked })
  return (
    <>
      <QuantityField
        unit={unit}
        productName="Lemon Haze"
        text={state.text}
        checked={state.checked}
        floor={floor}
        readOnly={readOnly}
        decreaseOnly={decreaseOnly}
        onTextChange={(next, nextChecked) => {
          log?.push(`${next}|${String(nextChecked)}`)
          setState({ text: next, checked: nextChecked })
        }}
        decreaseName="One less Lemon Haze"
        increaseName="One more Lemon Haze"
      />
      <output aria-label="state">{`${state.text}|${String(state.checked)}`}</output>
    </>
  )
}

const CLASS = {
  step: `${QUANTITY_FIELD_CLASS}__step`,
  input: `${QUANTITY_FIELD_CLASS}__input`,
  suffix: `${QUANTITY_FIELD_CLASS}__suffix`,
  stepEmpty: `${QUANTITY_FIELD_CLASS}__step-empty`,
}

const input = () => screen.getByRole('textbox')
const minus = () => screen.getByRole('button', { name: 'One less Lemon Haze' })
const plusOrNull = () => screen.queryByRole('button', { name: 'One more Lemon Haze' })
const plus = () => screen.getByRole('button', { name: 'One more Lemon Haze' })
const state = () => screen.getByLabelText('state').textContent

describe('the input', () => {
  test.each(UNIT_KEYS)('asks for the keyboard inputModeFor gives for %s', (unit) => {
    render(<Host unit={unit} />)
    const numeric = unit === 'unit' || unit === 'milliliter' || unit === 'centimeter'
    expect(input()).toHaveAttribute('inputmode', numeric ? 'numeric' : 'decimal')
  })

  test('is named by Product and Unit, turns autocomplete off and shows the Unit abbreviation as a hidden suffix', () => {
    render(<Host unit="kilogram" text="1" />)
    expect(screen.getByRole('textbox', { name: 'Quantity of Lemon Haze in kilos' })).toHaveAttribute('autocomplete', 'off')
    const suffix = screen.getByText('kg')
    expect(suffix).toHaveAttribute('aria-hidden', 'true')
    expect(suffix).toHaveClass(CLASS.suffix)
  })

  test('carries the classes of QUANTITY_FIELD_CLASS and a width in ch never below the minimum', () => {
    render(<Host unit="kilogram" />)
    expect(minus()).toHaveClass(CLASS.step)
    expect(plus()).toHaveClass(CLASS.step)
    expect(input()).toHaveClass(CLASS.input)
    expect(input()).toHaveProperty('style.width', `${QUANTITY_FIELD_MIN_CH}ch`)
  })

  test('grows with its text', async () => {
    render(<Host unit="kilogram" />)
    await userEvent.type(input(), '1234567')
    expect(input()).toHaveProperty('style.width', '7ch')
  })
})

describe('what is refused', () => {
  test('2,5 in unit is refused after blur with the Unit text, and 1,25 in kilogram is accepted', async () => {
    const user = userEvent.setup()
    const first = render(<Host unit="unit" />)
    await user.type(input(), '2,5')
    await user.tab()
    expect(screen.getByRole('alert')).toHaveTextContent('Units take whole numbers only.')
    expect(input()).toHaveAttribute('aria-invalid', 'true')
    expect(input()).toHaveAccessibleDescription('Units take whole numbers only.')
    first.unmount()

    render(<Host unit="kilogram" />)
    await user.type(input(), '1,25')
    await user.tab()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(input()).not.toHaveAttribute('aria-invalid')
    expect(state()).toBe('1,25|true')
  })

  test('1.25 equals 1,25 and 1.250 is refused', async () => {
    const user = userEvent.setup()
    const first = render(<Host unit="kilogram" />)
    await user.type(input(), '1.25')
    await user.tab()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(state()).toBe('1,25|true')
    first.unmount()

    render(<Host unit="kilogram" />)
    await user.type(input(), '1.250')
    await user.tab()
    expect(screen.getByRole('alert')).toHaveTextContent('Kilos allow up to 2 decimals.')
    expect(state()).toBe('1.250|true')
  })

  test('shows no refusal while typing, only after the next blur', async () => {
    const user = userEvent.setup()
    render(<Host unit="unit" />)
    await user.type(input(), '2,5')
    expect(screen.queryByRole('alert')).toBeNull()
    await user.tab()
    expect(screen.getByRole('alert')).toBeInTheDocument()
    await user.type(input(), '1')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(state()).toBe('2,51|false')
  })

  test('an empty field refuses with "above 0" after blur', async () => {
    const user = userEvent.setup()
    render(<Host unit="unit" />)
    await user.click(input())
    await user.tab()
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a quantity above 0.')
  })
})

describe('the steps', () => {
  test('move by exactly 1 and keep the typed decimals', async () => {
    const user = userEvent.setup()
    render(<Host unit="kilogram" text="1,25" />)
    await user.click(plus())
    expect(state()).toBe('2,25|false')
    await user.click(minus())
    await user.click(minus())
    expect(state()).toBe('0,25|false')
  })

  test('an empty field reaches 3 with three taps of +, with − off', async () => {
    const user = userEvent.setup()
    render(<Host unit="unit" />)
    expect(plus()).toBeEnabled()
    expect(minus()).toBeDisabled()
    await user.click(plus())
    await user.click(plus())
    await user.click(plus())
    expect(state()).toBe('3|false')
  })

  test('− is off when the step would reach 0 or below under floor positive', () => {
    render(<Host unit="unit" text="1" />)
    expect(minus()).toBeDisabled()
    expect(plus()).toBeEnabled()
  })

  test.each(['2,5|unit', '1.250|kilogram', 'abc|kilogram', '-2|kilogram'])('both buttons are off while %s is refused', (pair) => {
    const [text = '', unit = ''] = pair.split('|')
    render(<Host unit={unit as Unit} text={text} />)
    expect(plus()).toBeDisabled()
    expect(minus()).toBeDisabled()
  })

  test('a step keeps checked as it was', async () => {
    const user = userEvent.setup()
    render(<Host unit="unit" text="2" checked />)
    await user.click(plus())
    expect(state()).toBe('3|true')
  })

  test('under floor zero a step down from 1 gives 0 and the refusal shows only after the blur', async () => {
    const user = userEvent.setup()
    render(<Host unit="unit" text="1" floor="zero" />)
    await user.click(minus())
    expect(state()).toBe('0|false')
    expect(screen.queryByRole('alert')).toBeNull()
    await user.click(input())
    await user.tab()
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a quantity above 0.')
  })
})

describe('the blur', () => {
  test('reformats a valid text', async () => {
    const user = userEvent.setup()
    render(<Host unit="kilogram" />)
    await user.type(input(), '1.50')
    await user.tab()
    expect(state()).toBe('1,5|true')
    expect(input()).toHaveValue('1,5')
  })

  test('does not rewrite an invalid text', async () => {
    const user = userEvent.setup()
    render(<Host unit="unit" />)
    await user.type(input(), '2,5')
    await user.tab()
    expect(input()).toHaveValue('2,5')
    expect(state()).toBe('2,5|true')
  })

  test('makes no call when the text is already formatted and checked', async () => {
    const user = userEvent.setup()
    const log: string[] = []
    render(<Host unit="unit" text="2" checked log={log} />)
    await user.click(input())
    await user.tab()
    expect(log).toEqual([])
  })
})

describe('read-only', () => {
  test('readOnly turns off the steps and shows no refusal even for a refused, checked text', () => {
    render(<Host unit="unit" text="2,5" checked readOnly />)
    expect(input()).toHaveAttribute('readonly')
    expect(plus()).toBeDisabled()
    expect(minus()).toBeDisabled()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  test('a null unit gives a read-only field, no steps, no suffix, and a name without a Unit', () => {
    render(<Host unit={null} text="3" checked />)
    expect(screen.getByRole('textbox', { name: 'Quantity of Lemon Haze' })).toHaveAttribute('readonly')
    expect(input()).not.toHaveAttribute('inputmode')
    expect(input()).toHaveValue('3')
    expect(plus()).toBeDisabled()
    expect(minus()).toBeDisabled()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(input().parentElement?.textContent).toBe('−+')
  })
})

describe('a step tap and the blur it causes', () => {
  let frames: FrameRequestCallback[]

  beforeEach(() => {
    frames = []
    vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => frames.push(run))
    vi.stubGlobal('cancelAnimationFrame', () => undefined)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  function flush() {
    const pending = frames
    frames = []
    act(() => {
      for (const run of pending) run(0)
    })
  }

  /** Focus the input, then press + the way a thumb does, with the click arriving at `clickAt`. */
  function press(clickAt: 'beforeFrame' | 'afterFrame') {
    act(() => {
      input().focus()
    })
    fireEvent.pointerDown(plus())
    act(() => {
      input().blur()
    })
    fireEvent.pointerUp(plus())
    if (clickAt === 'beforeFrame') {
      fireEvent.click(plus())
      flush()
    } else {
      flush()
      fireEvent.click(plus())
    }
  }

  test('A: typed 1,5, the click lands before the frame: ends on 2,5 and checked, and the blur does not write 1,5 back', () => {
    const log: string[] = []
    render(<Host unit="kilogram" text="1,5" log={log} />)
    press('beforeFrame')
    expect(state()).toBe('2,5|true')
    expect(log).not.toContain('1,5|true')
  })

  test('B: from 1, the frame runs before the click: ends on 2 and checked', () => {
    render(<Host unit="kilogram" text="1" />)
    press('afterFrame')
    expect(state()).toBe('2|true')
  })

  test('C: from the refused 2,5 in unit the refusal stays shown and the text is unchanged', () => {
    render(<Host unit="unit" text="2,5" />)
    press('afterFrame')
    expect(state()).toBe('2,5|true')
    expect(screen.getByRole('alert')).toHaveTextContent('Units take whole numbers only.')
  })
})

describe('decreaseOnly', () => {
  test('− steps down by stepQuantity and keeps checked as it was', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<Host unit="unit" text="3" decreaseOnly />)
    expect(minus()).toBeEnabled()
    await user.click(minus())
    expect(state()).toBe('2|false')
    unmount()
    render(<Host unit="unit" text="3" checked decreaseOnly />)
    await user.click(minus())
    expect(state()).toBe('2|true')
  })

  test('there is no + button and one empty slot in its place, hidden from assistive tech', () => {
    const { container } = render(<Host unit="unit" text="3" decreaseOnly />)
    expect(plusOrNull()).toBeNull()
    const slots = container.querySelectorAll(`.${CLASS.stepEmpty}`)
    expect(slots).toHaveLength(1)
    expect(slots[0]).toHaveAttribute('aria-hidden', 'true')
    expect(slots[0]).toBeEmptyDOMElement()
  })

  test('without the prop there is a + button and no empty slot', () => {
    const { container } = render(<Host unit="unit" text="3" />)
    expect(plus()).toBeEnabled()
    expect(container.querySelectorAll(`.${CLASS.stepEmpty}`)).toHaveLength(0)
    expect(input()).not.toHaveAttribute('readonly')
  })

  test('the input is read-only and typing changes nothing', async () => {
    const user = userEvent.setup()
    render(<Host unit="unit" text="3" decreaseOnly />)
    expect(input()).toHaveAttribute('readonly')
    await user.type(input(), '9')
    expect(state()).toBe('3|false')
  })

  test('− is off when the step would reach 0 under floor positive', () => {
    render(<Host unit="unit" text="1" decreaseOnly />)
    expect(minus()).toBeDisabled()
  })

  test('the blur does not reformat or write', async () => {
    const user = userEvent.setup()
    const log: string[] = []
    render(<Host unit="kilogram" text="1.50" decreaseOnly log={log} />)
    await user.click(input())
    await user.tab()
    expect(input()).toHaveValue('1.50')
    expect(state()).toBe('1.50|false')
    expect(log).toEqual([])
  })

  test('a checked refused text still shows the refusal, aria-invalid and aria-describedby', () => {
    render(<Host unit="unit" text="1,5" checked decreaseOnly />)
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('Units take whole numbers only.')
    expect(input()).toHaveAttribute('aria-invalid', 'true')
    expect(input().getAttribute('aria-describedby')).toBe(alert.id)
  })

  test('readOnly or a null unit keeps − off even with decreaseOnly', () => {
    const { unmount } = render(<Host unit="unit" text="3" readOnly decreaseOnly />)
    expect(minus()).toBeDisabled()
    unmount()
    render(<Host unit={null} text="3" decreaseOnly />)
    expect(minus()).toBeDisabled()
  })

  test('under floor zero a step 1 to 0 shows no refusal until it is rerendered checked', () => {
    const onTextChange = vi.fn()
    const props = {
      unit: 'unit' as const,
      productName: 'Lemon Haze',
      floor: 'zero' as const,
      readOnly: false,
      decreaseOnly: true,
      onTextChange,
      decreaseName: 'One less Lemon Haze',
      increaseName: 'One more Lemon Haze',
    }
    const { rerender } = render(<QuantityField {...props} text="1" checked={false} />)
    fireEvent.click(minus())
    expect(onTextChange).toHaveBeenCalledWith('0', false)
    rerender(<QuantityField {...props} text="0" checked={false} />)
    expect(screen.queryByRole('alert')).toBeNull()
    rerender(<QuantityField {...props} text="0" checked />)
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a quantity above 0.')
  })

  describe('a blur held under a pointer, then unmount', () => {
    beforeEach(() => {
      vi.stubGlobal('requestAnimationFrame', () => 1)
      vi.stubGlobal('cancelAnimationFrame', () => undefined)
    })

    afterEach(() => {
      vi.unstubAllGlobals()
    })

    test.each([
      ['decreaseOnly', { decreaseOnly: true }],
      ['readOnly', { readOnly: true }],
      ['a null unit', { unit: null }],
    ])('writes nothing on a %s field', (_name, extra) => {
      const log: string[] = []
      const { unmount } = render(<Host unit="kilogram" text="1.50" log={log} {...extra} />)
      act(() => {
        input().focus()
      })
      fireEvent.pointerDown(minus())
      act(() => {
        input().blur()
      })
      unmount()
      expect(log).toEqual([])
    })

    test('a plain field writes its blur once on unmount', () => {
      const log: string[] = []
      const { unmount } = render(<Host unit="kilogram" text="1.50" log={log} />)
      act(() => {
        input().focus()
      })
      fireEvent.pointerDown(minus())
      act(() => {
        input().blur()
      })
      unmount()
      expect(log).toEqual(['1,5|true'])
    })
  })
})

describe('the accessible name with no Product name', () => {
  function Bare({ unit, productName }: { unit: Unit | null; productName: string }) {
    return (
      <QuantityField
        unit={unit}
        productName={productName}
        text=""
        checked={false}
        floor="positive"
        readOnly={false}
        onTextChange={() => undefined}
        decreaseName="One less"
        increaseName="One more"
      />
    )
  }

  test.each<[string, Unit | null, string]>([
    ['an empty name with a Unit', 'kilogram', ''],
    ['a blank name with a Unit', 'kilogram', '   '],
    ['an empty name with no Unit', null, ''],
  ])('%s is named "Quantity", with no Unit word', (_label, unit, productName) => {
    render(<Bare unit={unit} productName={productName} />)
    expect(screen.getByRole('textbox', { name: 'Quantity', exact: true })).toBeInTheDocument()
  })

  test('a real name keeps its own name, with and without a Unit', () => {
    const { rerender } = render(<Bare unit="kilogram" productName="Lemon Haze" />)
    expect(screen.getByRole('textbox', { name: 'Quantity of Lemon Haze in kilos' })).toBeInTheDocument()
    rerender(<Bare unit={null} productName="Lemon Haze" />)
    expect(screen.getByRole('textbox', { name: 'Quantity of Lemon Haze' })).toBeInTheDocument()
  })
})
