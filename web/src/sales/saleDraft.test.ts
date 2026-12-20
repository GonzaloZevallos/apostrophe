import { describe, expect, expectTypeOf, test, vi } from 'vitest'
import {
  draftLineOf,
  effectiveChoice,
  initialDraft,
  isDirty,
  isSpecialPrice,
  lineBufferOf,
  lineBufferWith,
  saleDraftReducer,
  type DraftAction,
  type DraftState,
} from './saleDraft'
import { lineEditOf, type LineEdit } from './saleLines'
import { newSaveKey } from './saveKey'

vi.mock('./saveKey')

const TODAY = '2026-11-19'
const FORMAT = { symbol: '$', decimals: 0 }
const FORMAT_CENTS = { symbol: '$', decimals: 2 }

function run(actions: DraftAction[], from: DraftState = initialDraft({ today: TODAY })): DraftState {
  return actions.reduce(saleDraftReducer, from)
}

/** An edit as the line detail confirms it: only `lineEditOf` builds one. Read in kilogram (two decimals). */
function editOf(quantityText: string, gift = false, specialText = ''): LineEdit {
  const result = lineEditOf({ quantityText, gift, specialText }, 'kilogram', FORMAT)
  if (!result.ok) throw new Error(`the edit ${quantityText} is refused: ${JSON.stringify(result.refusal)}`)
  return result.edit
}

describe('opening', () => {
  test('starts empty, unset, dated today, with no customer unless one is passed', () => {
    expect(initialDraft({ today: TODAY })).toEqual({
      customerId: null,
      lines: [],
      date: TODAY,
      openedOn: TODAY,
      shipping: '0',
      note: '',
      proposedMethodId: null,
      choice: { kind: 'unset' },
      saveKey: newSaveKey(),
    })
    expect(initialDraft({ today: TODAY, customerId: 7 }).customerId).toBe(7)
  })

  test('the Save key is a readonly string on the state', () => {
    expectTypeOf<Pick<DraftState, 'saveKey'>>().toEqualTypeOf<{ readonly saveKey: string }>()
    expect(initialDraft({ today: TODAY }).saveKey).toBe(newSaveKey())
  })

  test('an explicit shipping option opens the draft with that text, a blank one included', () => {
    expect(initialDraft({ today: TODAY, shipping: '5' }).shipping).toBe('5')
    expect(initialDraft({ today: TODAY, shipping: '' }).shipping).toBe('')
  })
})

describe('lines', () => {
  test('adding a product opens a line at the text 1, unchecked, with no Gift and no Special price', () => {
    expect(run([{ type: 'productAdded', productId: 3 }]).lines).toEqual([
      { productId: 3, quantityText: '1', quantityChecked: false, gift: false, specialPrice: null },
    ])
    expect(draftLineOf(3)).toEqual({ productId: 3, quantityText: '1', quantityChecked: false, gift: false, specialPrice: null })
  })

  test('adding a product already in the sale does nothing: one line, still 1', () => {
    const once = run([
      { type: 'productAdded', productId: 3 },
      { type: 'productAdded', productId: 4 },
    ])
    const twice = saleDraftReducer(once, { type: 'productAdded', productId: 3 })
    expect(twice).toBe(once)
    expect(twice.lines).toEqual([draftLineOf(3), draftLineOf(4)])
  })

  test.each([' 2 ', '1,50', '0,', '', '1.5', 'abc'])('quantityWritten keeps %j exactly and clears checked', (text) => {
    const checked = run([{ type: 'productAdded', productId: 3 }, { type: 'saveAttempted' }])
    expect(checked.lines[0]?.quantityChecked).toBe(true)
    const written = saleDraftReducer(checked, { type: 'quantityWritten', productId: 3, text, checked: false })
    expect(written.lines).toEqual([{ ...draftLineOf(3), quantityText: text, quantityChecked: false }])
  })

  test('quantityWritten with checked true stores it, and false clears it', () => {
    const base = run([{ type: 'productAdded', productId: 3 }])
    const checked = saleDraftReducer(base, { type: 'quantityWritten', productId: 3, text: '2', checked: true })
    expect(checked.lines).toEqual([{ ...draftLineOf(3), quantityText: '2', quantityChecked: true }])
    const typed = saleDraftReducer(checked, { type: 'quantityWritten', productId: 3, text: '2,', checked: false })
    expect(typed.lines).toEqual([{ ...draftLineOf(3), quantityText: '2,', quantityChecked: false }])
  })

  test('a step passing the line current checked keeps it, after a blur or not, and typing clears it', () => {
    const unchecked = run([{ type: 'productAdded', productId: 3 }])
    const stepped = saleDraftReducer(unchecked, { type: 'quantityWritten', productId: 3, text: '2', checked: false })
    expect(stepped.lines[0]?.quantityChecked).toBe(false)
    const blurred = saleDraftReducer(stepped, { type: 'quantityWritten', productId: 3, text: '2', checked: true })
    const steppedAfterBlur = saleDraftReducer(blurred, {
      type: 'quantityWritten',
      productId: 3,
      text: '3',
      checked: blurred.lines[0]?.quantityChecked ?? false,
    })
    expect(steppedAfterBlur.lines[0]).toEqual({ ...draftLineOf(3), quantityText: '3', quantityChecked: true })
    const typed = saleDraftReducer(steppedAfterBlur, { type: 'quantityWritten', productId: 3, text: '3,5', checked: false })
    expect(typed.lines[0]?.quantityChecked).toBe(false)
  })

  test('quantityWritten touches only its own line and keeps its Gift and Special price', () => {
    const base: DraftState = {
      ...initialDraft({ today: TODAY }),
      lines: [{ ...draftLineOf(3), specialPrice: 5000 }, { ...draftLineOf(4), gift: true }],
    }
    const written = saleDraftReducer(base, { type: 'quantityWritten', productId: 3, text: '7', checked: false })
    expect(written.lines).toEqual([{ ...draftLineOf(3), quantityText: '7', specialPrice: 5000 }, base.lines[1]])
    expect(written.lines[1]).toBe(base.lines[1])
  })

  test('quantityWritten for a product not in the sale changes nothing', () => {
    const base = run([{ type: 'productAdded', productId: 3 }])
    expect(saleDraftReducer(base, { type: 'quantityWritten', productId: 9, text: '2', checked: false })).toBe(base)
  })

  test('saveAttempted checks every line and nothing else', () => {
    const base = run([
      { type: 'productAdded', productId: 3 },
      { type: 'productAdded', productId: 4 },
      { type: 'shippingSet', text: '10' },
    ])
    const attempted = saleDraftReducer(base, { type: 'saveAttempted' })
    expect(attempted.lines).toEqual([
      { ...draftLineOf(3), quantityChecked: true },
      { ...draftLineOf(4), quantityChecked: true },
    ])
    expect(attempted).toEqual({ ...base, lines: attempted.lines })
  })

  test('a write after a save attempt unchecks that line only', () => {
    const state = run([
      { type: 'productAdded', productId: 3 },
      { type: 'productAdded', productId: 4 },
      { type: 'saveAttempted' },
      { type: 'quantityWritten', productId: 3, text: '2', checked: false },
    ])
    expect(state.lines.map((line) => line.quantityChecked)).toEqual([false, true])
  })

  test('isDirty is true only with at least one line, whatever else is filled in', () => {
    const empty = run([
      { type: 'customerChosen', customerId: 5 },
      { type: 'shippingSet', text: '10' },
      { type: 'noteSet', text: 'hi' },
      { type: 'dateSet', date: '2026-11-01', today: TODAY },
      { type: 'choiceSet', choice: { kind: 'owing' } },
    ])
    expect(isDirty(empty)).toBe(false)
    const withLine = saleDraftReducer(empty, { type: 'productAdded', productId: 1 })
    expect(isDirty(withLine)).toBe(true)
    expect(isDirty(saleDraftReducer(withLine, { type: 'lineRemoved', productId: 1 }))).toBe(false)
  })
})

describe('lineEdited', () => {
  const edited = (state: DraftState, productId: number, edit: LineEdit) =>
    saleDraftReducer(state, { type: 'lineEdited', productId, edit })

  test('applies an edit from lineEditOf, keeps its text exactly and sets checked', () => {
    const base = run([{ type: 'productAdded', productId: 3 }])
    expect(base.lines[0]?.quantityChecked).toBe(false)
    expect(edited(base, 3, editOf('1,50', true)).lines).toEqual([
      { productId: 3, quantityText: '1,50', quantityChecked: true, gift: true, specialPrice: null },
    ])
  })

  test('makes a Special price, and a Special price line a Gift', () => {
    const base = run([{ type: 'productAdded', productId: 3 }])
    const priced = edited(base, 3, editOf('1', false, '1234'))
    expect(priced.lines).toEqual([
      { productId: 3, quantityText: '1', quantityChecked: true, gift: false, specialPrice: 1234 },
    ])
    expect(edited(priced, 3, editOf('1', true)).lines).toEqual([
      { productId: 3, quantityText: '1', quantityChecked: true, gift: true, specialPrice: null },
    ])
  })

  test('touches only its own line', () => {
    const base = run([
      { type: 'productAdded', productId: 3 },
      { type: 'productAdded', productId: 4 },
    ])
    const state = edited(base, 4, editOf('2'))
    expect(state.lines[0]).toBe(base.lines[0])
    expect(state.lines[1]?.quantityText).toBe('2')
  })

  test('for a product not in the draft never creates a line', () => {
    const base = run([{ type: 'productAdded', productId: 3 }])
    expect(edited(base, 9, editOf('1', true))).toBe(base)
  })

  test('lineRemoved takes that line only', () => {
    const base = run([
      { type: 'productAdded', productId: 3 },
      { type: 'productAdded', productId: 4 },
    ])
    expect(saleDraftReducer(base, { type: 'lineRemoved', productId: 3 }).lines).toEqual([draftLineOf(4)])
  })

  test('removing the last line leaves the draft clean with customer, date, shipping, note and owing as they were', () => {
    const base = run([
      { type: 'customerChosen', customerId: 5 },
      { type: 'dateSet', date: '2026-11-01', today: TODAY },
      { type: 'shippingSet', text: '10' },
      { type: 'noteSet', text: 'hi' },
      { type: 'choiceSet', choice: { kind: 'owing' } },
      { type: 'proposalArrived', methodId: 4 },
      { type: 'productAdded', productId: 3 },
    ])
    expect(isDirty(base)).toBe(true)
    const emptied = saleDraftReducer(base, { type: 'lineRemoved', productId: 3 })
    expect(isDirty(emptied)).toBe(false)
    expect(emptied).toEqual({ ...base, lines: [] })
  })

  test('lineRemoved for a product not in the draft leaves the state unchanged', () => {
    const base = run([{ type: 'productAdded', productId: 3 }])
    expect(saleDraftReducer(base, { type: 'lineRemoved', productId: 9 })).toBe(base)
  })
})

describe('isSpecialPrice', () => {
  test.each([0.01, 1, 5000, 1234.5])('a Special price of %s is allowed', (n) => {
    expect(isSpecialPrice(n)).toBe(true)
  })
  test.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_VALUE])('a Special price of %s is refused', (n) => {
    expect(isSpecialPrice(n)).toBe(false)
  })
})

describe('customer and the owing choice', () => {
  const owing = { kind: 'owing' } as const

  test('removing the customer while owing keeps owing: the draft changes nothing on its own', () => {
    const state = run([
      { type: 'customerChosen', customerId: 5 },
      { type: 'choiceSet', choice: owing },
      { type: 'customerRemoved' },
    ])
    expect(state.customerId).toBeNull()
    expect(state.choice).toEqual(owing)
  })

  test('choiceSet unset after owing leaves nothing remembered', () => {
    const state = run([
      { type: 'customerChosen', customerId: 5 },
      { type: 'choiceSet', choice: { kind: 'paid', payment_method_id: 3 } },
      { type: 'choiceSet', choice: owing },
      { type: 'choiceSet', choice: { kind: 'unset' } },
    ])
    expect(state.choice).toEqual({ kind: 'unset' })
  })

  test('removing the customer keeps paid(id) and unset', () => {
    const paid = run([
      { type: 'customerChosen', customerId: 5 },
      { type: 'choiceSet', choice: { kind: 'paid', payment_method_id: 12 } },
      { type: 'customerRemoved' },
    ])
    expect(paid.choice).toEqual({ kind: 'paid', payment_method_id: 12 })
    expect(run([{ type: 'customerRemoved' }]).choice).toEqual({ kind: 'unset' })
  })

  test('switching to another customer keeps owing', () => {
    const state = run([
      { type: 'customerChosen', customerId: 5 },
      { type: 'choiceSet', choice: owing },
      { type: 'customerChosen', customerId: 6 },
    ])
    expect(state.customerId).toBe(6)
    expect(state.choice).toEqual(owing)
  })

  test('customerChosen keeps a paid choice', () => {
    const state = run([
      { type: 'choiceSet', choice: { kind: 'paid', payment_method_id: 3 } },
      { type: 'customerChosen', customerId: 6 },
    ])
    expect(state.choice).toEqual({ kind: 'paid', payment_method_id: 3 })
  })

  test('choosing owing with no customer is held as is', () => {
    expect(run([{ type: 'choiceSet', choice: owing }]).choice).toEqual(owing)
  })
})

describe('the proposed method', () => {
  test('a late proposal fills proposedMethodId and leaves an unset choice unset', () => {
    const state = run([{ type: 'proposalArrived', methodId: 4 }])
    expect(state.proposedMethodId).toBe(4)
    expect(state.choice).toEqual({ kind: 'unset' })
  })

  test('a late proposal never overwrites paid(id) or owing', () => {
    const paid = run([
      { type: 'choiceSet', choice: { kind: 'paid', payment_method_id: 9 } },
      { type: 'proposalArrived', methodId: 4 },
    ])
    expect(paid.choice).toEqual({ kind: 'paid', payment_method_id: 9 })
    expect(paid.proposedMethodId).toBe(4)
    const owing = run([
      { type: 'choiceSet', choice: { kind: 'owing' } },
      { type: 'proposalArrived', methodId: 4 },
    ])
    expect(owing.choice).toEqual({ kind: 'owing' })
    expect(owing.proposedMethodId).toBe(4)
  })

  test('a null proposal clears it', () => {
    const state = run([
      { type: 'proposalArrived', methodId: 4 },
      { type: 'proposalArrived', methodId: null },
    ])
    expect(state.proposedMethodId).toBeNull()
  })
})

describe('effectiveChoice', () => {
  test('paid and owing are returned as the seller chose them, offered or not', () => {
    const paid = { kind: 'paid', payment_method_id: 9 } as const
    expect(effectiveChoice(paid, 4, [4])).toEqual(paid)
    expect(effectiveChoice(paid, null, null)).toEqual(paid)
    expect(effectiveChoice({ kind: 'owing' }, 4, [4])).toEqual({ kind: 'owing' })
    expect(effectiveChoice({ kind: 'owing' }, 4, null)).toEqual({ kind: 'owing' })
  })

  test('unset yields the proposal only when it is among the offered methods', () => {
    const unset = { kind: 'unset' } as const
    expect(effectiveChoice(unset, 4, [2, 4])).toEqual({ kind: 'paid', payment_method_id: 4 })
    expect(effectiveChoice(unset, 4, [2, 3])).toBeNull()
    expect(effectiveChoice(unset, 4, [])).toBeNull()
  })

  test('unset yields nothing with no offered list yet or no proposal', () => {
    const unset = { kind: 'unset' } as const
    expect(effectiveChoice(unset, 4, null)).toBeNull()
    expect(effectiveChoice(unset, null, [4])).toBeNull()
  })
})

describe('dates and free text', () => {
  test('dateSet moves date only and never openedOn', () => {
    const state = run([{ type: 'dateSet', date: '2026-11-01', today: TODAY }])
    expect(state.date).toBe('2026-11-01')
    expect(state.openedOn).toBe(TODAY)
  })

  test.each(['', '2026-1-05', '2026-11-5', '19/11/2026', '2026-02-30', '2026-13-01', '0000-01-01', '2026-11-20', '2027-01-01'])(
    'dateSet refuses %j and keeps the last valid date',
    (date) => {
      const base = run([{ type: 'dateSet', date: '2026-11-01', today: TODAY }])
      expect(saleDraftReducer(base, { type: 'dateSet', date, today: TODAY })).toBe(base)
    },
  )

  test('dateSet accepts today and any real earlier day, with no lower bound', () => {
    expect(run([{ type: 'dateSet', date: TODAY, today: TODAY }]).date).toBe(TODAY)
    expect(run([{ type: 'dateSet', date: '2026-11-18', today: TODAY }]).date).toBe('2026-11-18')
    expect(run([{ type: 'dateSet', date: '2016-02-29', today: TODAY }]).date).toBe('2016-02-29')
  })

  test('dateSet judges the date against the today it carries', () => {
    expect(run([{ type: 'dateSet', date: '2026-11-20', today: '2026-11-20' }]).date).toBe('2026-11-20')
  })

  test('shipping and note are stored exactly as typed', () => {
    const state = run([
      { type: 'shippingSet', text: ' 1.5,0 ' },
      { type: 'noteSet', text: '  hola  ' },
    ])
    expect(state.shipping).toBe(' 1.5,0 ')
    expect(state.note).toBe('  hola  ')
  })

  test('every action keeps openedOn', () => {
    const actions: DraftAction[] = [
      { type: 'productAdded', productId: 1 },
      { type: 'quantityWritten', productId: 1, text: '3', checked: false },
      { type: 'saveAttempted' },
      { type: 'customerChosen', customerId: 2 },
      { type: 'customerRemoved' },
      { type: 'choiceSet', choice: { kind: 'owing' } },
      { type: 'proposalArrived', methodId: 3 },
      { type: 'dateSet', date: '2020-01-01', today: TODAY },
      { type: 'shippingSet', text: '1' },
      { type: 'noteSet', text: 'n' },
    ]
    let state = initialDraft({ today: TODAY })
    for (const action of actions) {
      state = saleDraftReducer(state, action)
      expect(state.openedOn).toBe(TODAY)
    }
  })
})

describe('lineBufferOf', () => {
  test('seeds the quantity text as stored and the Special price as the field prefills it', () => {
    expect(lineBufferOf({ ...draftLineOf(1), quantityText: '2,5', specialPrice: 1234 }, FORMAT)).toEqual({
      quantityText: '2,5',
      gift: false,
      specialText: '1234',
    })
    expect(lineBufferOf({ ...draftLineOf(1), specialPrice: 12.5 }, FORMAT_CENTS).specialText).toBe('12,50')
  })

  test.each([' 2 ', '1,50', '0,', ''])('seeds the stored text %j exactly', (quantityText) => {
    expect(lineBufferOf({ ...draftLineOf(1), quantityText }, FORMAT).quantityText).toBe(quantityText)
  })

  test('a line with no Special price seeds a blank text, and a Gift seeds gift on', () => {
    expect(lineBufferOf(draftLineOf(1), FORMAT)).toEqual({ quantityText: '1', gift: false, specialText: '' })
    expect(lineBufferOf({ ...draftLineOf(1), gift: true }, FORMAT).gift).toBe(true)
  })
})

describe('lineBufferWith', () => {
  const base = { quantityText: '2', gift: false, specialText: '' }

  test('turning Gift on empties the Special price text, turning it off leaves it', () => {
    expect(lineBufferWith({ ...base, specialText: '500' }, { gift: true })).toEqual({
      quantityText: '2',
      gift: true,
      specialText: '',
    })
    expect(lineBufferWith({ ...base, gift: true }, { gift: false })).toEqual(base)
  })

  test('a non-blank Special price text turns Gift off; a blank one leaves it', () => {
    expect(lineBufferWith({ ...base, gift: true }, { specialText: '500' })).toEqual({
      quantityText: '2',
      gift: false,
      specialText: '500',
    })
    expect(lineBufferWith({ ...base, gift: true }, { specialText: '  ' }).gift).toBe(true)
  })

  test('a quantity edit leaves Gift and the Special price text as they are', () => {
    const held = { quantityText: '2', gift: false, specialText: '500' }
    expect(lineBufferWith(held, { quantityText: '3' })).toEqual({ ...held, quantityText: '3' })
  })
})

describe('the Save key', () => {
  // One action of every kind: a missing kind is a type error, so a new action must be listed here.
  const EVERY_ACTION: Record<DraftAction['type'], DraftAction> = {
    productAdded: { type: 'productAdded', productId: 2 },
    quantityWritten: { type: 'quantityWritten', productId: 1, text: '4', checked: true },
    saveAttempted: { type: 'saveAttempted' },
    customerChosen: { type: 'customerChosen', customerId: 9 },
    customerRemoved: { type: 'customerRemoved' },
    choiceSet: { type: 'choiceSet', choice: { kind: 'owing' } },
    proposalArrived: { type: 'proposalArrived', methodId: 3 },
    lineEdited: { type: 'lineEdited', productId: 1, edit: editOf('2', true) },
    lineRemoved: { type: 'lineRemoved', productId: 1 },
    dateSet: { type: 'dateSet', date: '2026-11-01', today: TODAY },
    shippingSet: { type: 'shippingSet', text: '7' },
    noteSet: { type: 'noteSet', text: 'hello' },
  }

  test.each(Object.entries(EVERY_ACTION))('%s leaves saveKey as it was', (_kind, action) => {
    const from: DraftState = { ...run([{ type: 'productAdded', productId: 1 }]), saveKey: 'held-key' }
    expect(saleDraftReducer(from, action).saveKey).toBe('held-key')
  })
})
