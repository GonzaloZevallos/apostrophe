/**
 * `LineDetailSheet` at its component seam: Testing Library, rendered alone with props (no draft, no
 * router, no fetch: the component takes its line, title, Money format and callbacks). It checks the
 * phone attributes of each input, the refusals under the fields, the Gift / Special price exclusion,
 * that Done and Remove line each fire once, that Close only closes, and what makes the Sheet touched.
 * The quantity refusal shows only after a blur or Done, Done is never disabled, and a press on Close,
 * Remove line or Done does not flash the refusal before the release.
 */

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { quantityRefusal } from '../../copy/readers/quantityRefusal'
import type { Unit } from '../../domain/units'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import type { MoneyFormat } from '../../format/money'
import { moneyInputMode } from '../../format/parse'
import { draftLineOf, type DraftLine } from '../../sales/saleDraft'
import LineDetailSheet from './LineDetailSheet'

afterEach(cleanup)

const FORMAT: MoneyFormat = { symbol: '$', decimals: 0 }
const REFUSAL_UNIT = quantityRefusal({ kind: 'too_many_decimals', decimals: 0 }, 'unit', 'positive') ?? ''
const REFUSAL_SPECIAL = /^The special price must be more than/

function renderDetail(
  options: { line?: DraftLine; title?: string; unit?: Unit | null; computer?: boolean; format?: MoneyFormat } = {},
) {
  const { line = { ...draftLineOf(7), quantityText: '2' }, title = 'Rosa', unit = 'kilogram', computer = false, format = FORMAT } = options
  const onDone = vi.fn()
  const onRemove = vi.fn()
  const onClose = vi.fn()
  render(
    <MoneyFormatProvider format={format}>
      <LineDetailSheet
        line={line}
        title={title}
        unit={unit}
        format={format}
        onDone={onDone}
        onRemove={onRemove}
        onClose={onClose}
        computer={computer}
        computerClass="pantalla cobro-modal"
        computerDialog={computer}
      />
    </MoneyFormatProvider>,
  )
  return { onDone, onRemove, onClose }
}

const quantity = () => screen.getByRole('textbox', { name: 'Quantity' })
const special = () => screen.getByRole('textbox', { name: 'Special price' })
const gift = () => screen.getByRole('switch', { name: 'Gift' })
const done = () => screen.getByRole('button', { name: 'Done' })

async function typeQuantity(text: string) {
  await userEvent.clear(quantity())
  if (text !== '') await userEvent.type(quantity(), text)
}

describe('the frame', () => {
  test('the title is the one given, and the dialog is named by it', () => {
    renderDetail({ title: 'Rosa' })
    expect(screen.getByRole('dialog', { name: 'Rosa' })).toBeInTheDocument()
  })

  test('the shared "no longer available" text works as the title', () => {
    renderDetail({ title: 'no longer available' })
    expect(screen.getByRole('dialog', { name: 'no longer available' })).toBeInTheDocument()
  })

  test('the quantity starts as the line shows it, and Remove line is in the body', () => {
    renderDetail({ line: { ...draftLineOf(7), quantityText: '2,5' } })
    expect(quantity()).toHaveValue('2,5')
    expect(screen.getByRole('button', { name: 'Remove line' })).toBeInTheDocument()
  })
})

describe('the phone attributes', () => {
  test('the quantity field is a decimal keyboard with autocomplete off', () => {
    renderDetail()
    expect(quantity()).toHaveAttribute('inputmode', 'decimal')
    expect(quantity()).toHaveAttribute('autocomplete', 'off')
  })

  test.each([{ symbol: '$', decimals: 0 }, { symbol: '$', decimals: 2 }])(
    'the Special price field takes its keyboard from the Money format ($decimals decimals) with autocomplete off',
    (format) => {
      renderDetail({ format })
      expect(special()).toHaveAttribute('inputmode', moneyInputMode(format))
      expect(special()).toHaveAttribute('autocomplete', 'off')
    },
  )
})

describe('Gift and Special price exclude each other', () => {
  test('a typed Special price disables Gift, and clearing it enables it again', async () => {
    renderDetail()
    await userEvent.type(special(), '500')
    expect(gift()).toBeDisabled()
    await userEvent.clear(special())
    expect(gift()).toBeEnabled()
  })

  test('Gift on empties and disables the Special price; typing one after Gift is off leaves Gift off', async () => {
    renderDetail({ line: { ...{ ...draftLineOf(7), quantityText: '2' }, specialPrice: 500 } })
    expect(special()).toHaveValue('500')
    await userEvent.clear(special())
    await userEvent.click(gift())
    expect(gift()).toBeChecked()
    expect(special()).toHaveValue('')
    expect(special()).toBeDisabled()
    await userEvent.click(gift())
    await userEvent.type(special(), '700')
    expect(gift()).not.toBeChecked()
    expect(special()).toHaveValue('700')
  })
})

const GONE_TEXT = 'This product is no longer available. Remove the line.'
const ZERO_TEXT = 'Enter a quantity above 0.'

describe('the refusals', () => {
  test('a Special price of 0 is refused live with its text, linked to its own field, and Done stays enabled', async () => {
    renderDetail()
    await userEvent.type(special(), '0')
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent(REFUSAL_SPECIAL)
    expect(special()).toHaveAttribute('aria-invalid', 'true')
    expect(special()).toHaveAttribute('aria-describedby', alert.id)
    expect(quantity()).not.toHaveAttribute('aria-describedby')
    expect(done()).toBeEnabled()
  })

  test.each([
    ['empty', ''],
    ['zero', '0'],
    ['three decimals', '1,234'],
    ['14 digits', '12345678901234'],
  ])('a quantity that is %s is refused after the field is left, and Done stays enabled', async (_name, text) => {
    renderDetail()
    await typeQuantity(text)
    expect(screen.queryByRole('alert')).toBeNull()
    await userEvent.tab()
    expect(screen.getByRole('alert')).toHaveTextContent(/\S/)
    expect(done()).toBeEnabled()
  })

  test('emptying the field and leaving it shows the refusal, linked to the field', async () => {
    renderDetail()
    await typeQuantity('')
    expect(screen.queryByRole('alert')).toBeNull()
    await userEvent.tab()
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent(ZERO_TEXT)
    expect(quantity()).toHaveAttribute('aria-invalid', 'true')
    expect(quantity()).toHaveAttribute('aria-describedby', alert.id)
  })

  test('after a blur, typing 0, and then 5 shows no refusal on the way, and Done applies it', async () => {
    const { onDone } = renderDetail()
    await typeQuantity('')
    await userEvent.tab()
    expect(screen.getByRole('alert')).toBeInTheDocument()
    await userEvent.click(quantity())
    await userEvent.type(quantity(), '0,')
    expect(screen.queryByRole('alert')).toBeNull()
    await userEvent.type(quantity(), '5')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(quantity()).toHaveValue('0,5')
    await userEvent.click(done())
    expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ quantityText: '0,5' }))
  })

  test('a valid buffer shows no refusal; fixing the field removes the refusal', async () => {
    renderDetail()
    expect(screen.queryByRole('alert')).toBeNull()
    await typeQuantity('0')
    await userEvent.tab()
    expect(screen.getByRole('alert')).toBeInTheDocument()
    await typeQuantity('3')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(done()).toBeEnabled()
  })

  test('a refused Special price with a valid quantity: Done keeps the Sheet open and hands nothing', async () => {
    const { onDone, onClose } = renderDetail()
    await userEvent.type(special(), '0')
    await userEvent.click(done())
    expect(onDone).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(REFUSAL_SPECIAL)
  })

  test('an untouched bad quantity shows the live Special price refusal alone; Done shows both, each on its own id', async () => {
    const { onDone } = renderDetail({ line: { ...draftLineOf(7), quantityText: '0' } })
    // A change event, not a click: the Sheet focuses the quantity field on open, and a click on the
    // Special price would be the field's own blur.
    fireEvent.change(special(), { target: { value: '0' } })
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(screen.getByRole('alert')).toHaveTextContent(REFUSAL_SPECIAL)
    expect(quantity()).not.toHaveAttribute('aria-invalid')
    await userEvent.click(done())
    expect(onDone).not.toHaveBeenCalled()
    const alerts = screen.getAllByRole('alert')
    expect(alerts).toHaveLength(2)
    const quantityAlert = alerts.find((alert) => alert.textContent?.includes(ZERO_TEXT))
    const specialAlert = alerts.find((alert) => REFUSAL_SPECIAL.test(alert.textContent ?? ''))
    if (quantityAlert === undefined || specialAlert === undefined) throw new Error('a refusal is missing')
    expect(quantityAlert.id).not.toBe(specialAlert.id)
    expect(quantity()).toHaveAttribute('aria-describedby', quantityAlert.id)
    expect(special()).toHaveAttribute('aria-describedby', specialAlert.id)
  })
})

describe('the line in its Unit', () => {
  test('2,5 is refused for unit with the Unit refusal, and 1,25 is accepted for kilogram', async () => {
    renderDetail({ unit: 'unit', line: { ...draftLineOf(7), quantityText: '2' } })
    await typeQuantity('2,5')
    await userEvent.tab()
    expect(screen.getByRole('alert')).toHaveTextContent(REFUSAL_UNIT)
    expect(done()).toBeEnabled()
    cleanup()
    renderDetail({ unit: 'kilogram' })
    await typeQuantity('1,25')
    await userEvent.tab()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(done()).toBeEnabled()
  })

  test('1,5 to 1,50 on kilogram is no change: it hands nothing', async () => {
    const { onDone } = renderDetail({ line: { ...draftLineOf(7), quantityText: '1,5' } })
    await typeQuantity('1,50')
    await userEvent.click(done())
    expect(onDone).toHaveBeenCalledWith(null)
  })

  test('1,5 to 1,50 with the Gift toggled hands quantityText 1,50', async () => {
    const { onDone } = renderDetail({ line: { ...draftLineOf(7), quantityText: '1,5' } })
    await typeQuantity('1,50')
    await userEvent.click(gift())
    expect(done()).toBeEnabled()
    await userEvent.click(done())
    expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ quantityText: '1,50', gift: true }))
  })

  test('a gone Product (unit null) is quiet on open; Done refuses 1, keeps the Sheet open and offers Remove line', async () => {
    const { onDone, onClose } = renderDetail({ unit: null, line: { ...draftLineOf(7), quantityText: '1' } })
    expect(screen.queryByRole('alert')).toBeNull()
    expect(quantity()).toHaveAttribute('inputmode', 'decimal')
    expect(screen.getByRole('button', { name: 'Remove line' })).toBeEnabled()
    await userEvent.click(done())
    expect(screen.getByRole('alert')).toHaveTextContent(GONE_TEXT)
    expect(onDone).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Remove line' })).toBeEnabled()
  })

  test('a quantity the Unit does not admit on a line is quiet on open and refused after Done, with Remove line offered', async () => {
    const { onDone } = renderDetail({ unit: 'unit', line: { ...draftLineOf(7), quantityText: '1,25' } })
    expect(screen.queryByRole('alert')).toBeNull()
    await userEvent.click(done())
    expect(screen.getByRole('alert')).toHaveTextContent(REFUSAL_UNIT)
    expect(onDone).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Remove line' })).toBeInTheDocument()
  })
})

describe('Done', () => {
  test('tapped twice it hands the parsed edit once', async () => {
    const { onDone, onRemove, onClose } = renderDetail()
    await typeQuantity('3,5')
    await userEvent.dblClick(done())
    expect(onDone).toHaveBeenCalledTimes(1)
    expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ quantityText: '3,5', gift: false, specialPrice: null }))
    expect(onRemove).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  test('with a Special price it hands that price', async () => {
    const { onDone } = renderDetail()
    await userEvent.type(special(), '1250')
    await userEvent.click(done())
    expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ gift: false, specialPrice: 1250 }))
  })

  test('with no change it hands nothing, once', async () => {
    const { onDone } = renderDetail({ line: { ...draftLineOf(7), quantityText: '2' } })
    await typeQuantity('2,00')
    await userEvent.dblClick(done())
    expect(onDone).toHaveBeenCalledTimes(1)
    expect(onDone).toHaveBeenCalledWith(null)
  })
})

describe('Close and Remove line', () => {
  test('Close calls only onClose and discards what was typed', async () => {
    const { onDone, onRemove, onClose } = renderDetail()
    await typeQuantity('9')
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onDone).not.toHaveBeenCalled()
    expect(onRemove).not.toHaveBeenCalled()
  })

  test('Remove line tapped twice calls onRemove once and nothing else', async () => {
    const { onDone, onRemove, onClose } = renderDetail()
    await userEvent.dblClick(screen.getByRole('button', { name: 'Remove line' }))
    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(onDone).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  test('after Remove line, Done does nothing', async () => {
    const { onDone, onRemove } = renderDetail()
    await userEvent.click(screen.getByRole('button', { name: 'Remove line' }))
    await userEvent.click(done())
    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(onDone).not.toHaveBeenCalled()
  })
})

describe('a press on Remove line or Done before the field blurs', () => {
  const remove = () => screen.getByRole('button', { name: 'Remove line' })

  test('a press on Remove line, the blur, then the release: no refusal is rendered and onRemove is called once', async () => {
    const { onRemove, onDone } = renderDetail()
    const user = userEvent.setup()
    await user.clear(quantity())
    expect(quantity()).toHaveFocus()
    await user.pointer({ keys: '[MouseLeft>]', target: remove() })
    expect(quantity()).not.toHaveFocus()
    expect(screen.queryByRole('alert')).toBeNull()
    await user.pointer({ keys: '[/MouseLeft]', target: remove() })
    expect(screen.queryByRole('alert')).toBeNull()
    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(onDone).not.toHaveBeenCalled()
  })

  test('a press on Close, the blur, then the release: no refusal and onClose is called once', async () => {
    const { onClose } = renderDetail()
    const user = userEvent.setup()
    await user.clear(quantity())
    const close = screen.getByRole('button', { name: 'Close' })
    await user.pointer({ keys: '[MouseLeft>]', target: close })
    expect(screen.queryByRole('alert')).toBeNull()
    await user.pointer({ keys: '[/MouseLeft]', target: close })
    expect(screen.queryByRole('alert')).toBeNull()
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test('a press on Remove line, a move off it, a refocus of the field and a blur: the refusal shows', async () => {
    const { onRemove } = renderDetail()
    const user = userEvent.setup()
    await user.clear(quantity())
    await user.pointer({ keys: '[MouseLeft>]', target: remove() })
    expect(screen.queryByRole('alert')).toBeNull()
    await user.pointer({ target: document.body })
    await user.pointer({ keys: '[/MouseLeft]', target: document.body })
    await user.click(quantity())
    expect(quantity()).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('alert')).toHaveTextContent(ZERO_TEXT)
    expect(onRemove).not.toHaveBeenCalled()
  })

  test('a press on Done with a refused, untouched quantity: no refusal before the release, then it shows and nothing is handed', async () => {
    const { onDone, onClose } = renderDetail()
    const user = userEvent.setup()
    await user.clear(quantity())
    await user.pointer({ keys: '[MouseLeft>]', target: done() })
    expect(screen.queryByRole('alert')).toBeNull()
    await user.pointer({ keys: '[/MouseLeft]', target: done() })
    expect(screen.getByRole('alert')).toHaveTextContent(ZERO_TEXT)
    expect(onDone).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  test('a blur outside any exit control shows the refusal', () => {
    renderDetail()
    fireEvent.change(quantity(), { target: { value: '' } })
    expect(screen.queryByRole('alert')).toBeNull()
    fireEvent.blur(quantity())
    expect(screen.getByRole('alert')).toHaveTextContent(ZERO_TEXT)
  })
})

describe('touched, seen on the computer backdrop', () => {
  const backdrop = (): HTMLElement => {
    const main = document.querySelector('main')
    if (main === null) throw new Error('no main')
    return main
  }

  test('a backdrop click closes the untouched Sheet', async () => {
    const { onClose } = renderDetail({ computer: true })
    await userEvent.click(backdrop())
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test('once the buffer differs from the line the backdrop no longer closes it', async () => {
    const { onClose } = renderDetail({ computer: true })
    await typeQuantity('5')
    await userEvent.click(backdrop())
    expect(onClose).not.toHaveBeenCalled()
  })

  test('writing the line back to what it was makes it untouched again', async () => {
    const { onClose } = renderDetail({ computer: true })
    await typeQuantity('5')
    await typeQuantity('2')
    await userEvent.click(backdrop())
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})

describe('the quantity refusal on open follows the line`s checked flag', () => {
  const refusedLine = (quantityChecked: boolean): DraftLine => ({ ...draftLineOf(7), quantityText: '2,5', quantityChecked })

  test('a checked line with a refused text shows the sentence exactly once on open', () => {
    renderDetail({ line: refusedLine(true), unit: 'unit' })
    expect(screen.getAllByText(REFUSAL_UNIT)).toHaveLength(1)
  })

  test('an unchecked line with the same text shows no sentence on open', () => {
    renderDetail({ line: refusedLine(false), unit: 'unit' })
    expect(screen.queryByText(REFUSAL_UNIT)).toBeNull()
  })
})
