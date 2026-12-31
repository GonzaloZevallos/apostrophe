import { describe, expect, it } from 'vitest'
import { STATES } from './allStates.ts'
import { MissingKeyError } from '../i18n/resolve.ts'
import { GONE_NOTICE } from '../api/refusals.ts'
import { HOME, pathTo, SALE, VARIETY } from '../routes.ts'
import { STATE_NAMES, WALKABLE } from './registry.ts'
import { common, emptyState, expenses, products, refusal } from './copy.ts'
import { CUSTOMERS_TEXT } from '../copy/customers.ts'
import { PENDING_TAPS } from './pending.ts'
import { offendersAsProblems, stateNameProblems, type WalkState } from './states.ts'
import { isConvertedRow } from '../i18n/step.ts'
import { NO_PRICE_HINT, SALES_TEXT } from '../copy/sales.ts'
import { DAY_BEFORE_PIN } from './pin.ts'
import { ANCIENT_VARIETY, checklistOf, DESCRIBED_CATALOG, LONG_DESCRIPTION, pinnedCatalogOf, SAMPLE_PRODUCT, SAMPLE_PRODUCT_NAMES, TWELVE_VARIETIES } from './statesRecords.ts'
import {
  DETAIL_PAID_METHOD,
  DETAIL_PAID_NO_METHOD,
  DETAIL_PART_PAID_ABCD,
  DETAIL_PART_PAID_METHOD_60,
  DETAIL_UNKNOWN,
  DETAIL_UNPAID,
  DETAIL_VOID_LONG,
  SALE_DETAIL_STUBS,
  TWELVE_PRODUCTS,
  UNKNOWN_PAYMENT_SALES,
} from './statesSales.ts'
import type { Catalog } from '../api/catalog.ts'
import type { Sale, SaleDetail } from '../api/sales.ts'
import type { Variety } from '../screens/Variedades.tsx'
import type { FirstRunAnswer } from '../api/firstRun.ts'
import type { PinnedCatalog } from '../api/pinnedCatalog.ts'
import { moneyFormatter } from '../format/money.ts'
import { parseQuantityInput } from '../format/quantity.ts'
import { quantityRefusal } from '../copy/readers/quantityRefusal.ts'
import { paymentBlockView, paymentView } from '../screens/ventas/salePayment.ts'

describe('the walked states name no key yet', () => {
  it('has no key-shaped click, press, wait or fill.label in any state', () => {
    expect(STATES.filter((state) => isConvertedRow(state)).map((state) => state.screen)).toEqual([])
  })
})

describe('a walked state that holds a read', () => {
  it('holds GET /phone-countries in the Phone country loading state, so the Selector is read busy', () => {
    const state = STATES.find((candidate) => candidate.screen === 'customer/country-selector-loading')
    expect(state?.holds?.test('http://api.test/phone-countries')).toBe(true)
    expect(state?.holds?.test('http://api.test/phone-countries/x')).toBe(false)
    expect(state?.holds?.test('http://api.test/other')).toBe(false)
  })

  it('holds the Account read alone in the Account loading state, so the card is read with it loading', () => {
    const state = STATES.find((candidate) => candidate.screen === 'customer/account-loading')
    expect(state?.holds?.test(pathOf('http://api.test/customers/3/account'))).toBe(true)
    expect(state?.holds?.test(pathOf('http://api.test/customers/3'))).toBe(false)
    expect(state?.holds?.test(pathOf('http://api.test/customers/3/account/x'))).toBe(false)
  })

  it('answers the Customer with no figure there, so only the Account is judged as loading', () => {
    const state = STATES.find((candidate) => candidate.screen === 'customer/account-loading')
    const customer = state?.reads?.find((read) => read.path.test(pathOf('http://api.test/customers/3')))
    expect(customer?.body).toMatchObject({ phone: null, phone_display: null, balance: 0, owing_since: null, standing: 'settled' })
  })

  it('holds nothing in the open and locked states, which are read loaded', () => {
    for (const name of ['customer/country-selector-open', 'customer/country-selector-locked']) {
      expect(STATES.find((candidate) => candidate.screen === name)?.holds, name).toBeUndefined()
    }
  })
})

/** The path a read goes to, as the walk matches it: the request URL's pathname. */
const pathOf = (url: string): string => new URL(url).pathname

describe('the walked states of the Customers search', () => {
  const state = (screen: string): WalkState => {
    const found = STATES.find((candidate) => candidate.screen === screen)
    if (found === undefined) throw new Error(`${screen} is not walked`)
    return found
  }

  it('ends the no-match state on the customer no-match line, and the cleared state on a customer who owes nothing', () => {
    expect(state('customer/search-no-match').visible).toBe(emptyState('emptyStates:customersNoMatch', { name: 'Gelato' }))
    expect(state('customer/search-cleared-to-all').visible).toBe('Mica Solano')
    expect(state('customer/search-cleared-to-all').steps).toContainEqual({ click: common('common:customerSegmentAll') })
    expect(state('customer/search-cleared-to-all').steps.at(-1)).toEqual({ fill: { label: CUSTOMERS_TEXT.searchCustomer, value: '' } })
  })

  it('finds a debtor by search', () => {
    expect(state('customer/search-answered').visible).toBe('Tincho Aguirre')
  })
})

describe('the walked states and their names', () => {
  it('names every walked state once, and walks every name', () => {
    expect(stateNameProblems(STATES, STATE_NAMES)).toEqual([])
  })

  it('reports a state missing from the names, a name never walked and a repeat', () => {
    const state: WalkState = { screen: 'Uno', route: HOME, steps: [], visible: 'x' }
    expect(stateNameProblems([state, state], ['Dos'])).toEqual([
      'Uno is walked but not in STATE_NAMES',
      'Uno is walked but not in STATE_NAMES',
      'Dos is in STATE_NAMES but never walked',
      'Uno is walked twice',
    ])
  })

  it('gives every state a route starting at a slash and a visible text', () => {
    for (const state of STATES) {
      expect(state.route.startsWith(HOME), state.screen).toBe(true)
      expect(state.visible, state.screen).not.toBe('')
    }
  })
})

describe('the Product page state with a long description', () => {
  const state = STATES.find((candidate) => candidate.screen === 'product/description-long')
  const [stub] = state?.reads ?? []

  it('stubs 500 characters with line breaks and a long link without spaces', () => {
    expect([...LONG_DESCRIPTION]).toHaveLength(500)
    expect(LONG_DESCRIPTION).toContain('\n\n')
    expect(LONG_DESCRIPTION).toMatch(/https:\/\/\S{200,}/)
    // Ends in letters alone, with no hyphen or slash to break at: only overflow-wrap keeps it inside the page.
    expect(LONG_DESCRIPTION).toMatch(/[a-z]{200,}$/)
  })

  it('answers GET /catalog alone, with the Product its route opens, and waits for the whole text', () => {
    expect(stub?.body).toBe(DESCRIBED_CATALOG)
    const catalog: Catalog = DESCRIBED_CATALOG
    expect(catalog.products.map((product) => [pathTo(VARIETY, { id: product.product_id }), product.description])).toEqual([
      [state?.route, LONG_DESCRIPTION],
    ])
    expect(stub?.path.test('/catalog')).toBe(true)
    expect(stub?.path.test('/catalog/archived')).toBe(false)
    expect(state?.visible).toBe(LONG_DESCRIPTION.replace(/\s+/g, ' '))
  })
})

describe('a state that lists its offenders as a registry row', () => {
  const rows = WALKABLE.map((row) => row.screen)

  it('names only walked registry rows', () => {
    expect(offendersAsProblems(STATES, rows)).toEqual([])
  })

  it('is only the New sale states whose page the walk ends on, as NuevaVenta, the Sales list states (empty and unknown-payment), as Ventas, the Sale detail payment states, as VentaDetalle, the Withdrawal detail states that end on the detail itself, as RetiroDetalle, the mixed-Unit Analysis state, as Analisis, the mixed-Unit Home Week and Month states, as InicioHoy, the cleared Customers search, the owed summary states and the Customers notice state, as Clientes, the Products publish and search states, as Productos, the failed Sign out, as ConfiguracionCuenta, the Product page with a long description, as VariedadDetalle, and the edited Catalog message, as Catalogo', () => {
    const borrowing = STATES.filter((state) => state.offendersAs !== undefined)
    expect(borrowing.map((state) => [state.screen, state.offendersAs])).toEqual([
      ['new-sale/nothing-priced', 'NuevaVenta'],
      ['new-sale/date-change-refetching', 'NuevaVenta'],
      ['new-sale/collect-getting-total', 'NuevaVenta'],
      ['sales/empty', 'Ventas'],
      ['sales/unknown-payment', 'Ventas'],
      ['sale/payment-unpaid', 'VentaDetalle'],
      ['sale/payment-paid-method', 'VentaDetalle'],
      ['sale/payment-part-paid-long-method', 'VentaDetalle'],
      ['sale/payment-paid-no-method', 'VentaDetalle'],
      ['sale/payment-unknown', 'VentaDetalle'],
      ['sale/payment-part-paid-abcd', 'VentaDetalle'],
      ['sale/lines-units-long', 'VentaDetalle'],
      ['sale/payment-part-paid', 'VentaDetalle'],
      ['sale/payment-no-customer', 'VentaDetalle'],
      ['withdrawal/detail-long-mixed', 'RetiroDetalle'],
      ['withdrawal/detail-unreadable', 'RetiroDetalle'],
      ['analysis/mixed-units-long', 'Analisis'],
      ['home/mixed-units-week', 'InicioHoy'],
      ['home/mixed-units-month', 'InicioHoy'],
      ['customer/search-cleared-to-all', 'Clientes'],
      ['customer/owed-summary', 'Clientes'],
      ['customer/owed-summary-zero-bucket', 'Clientes'],
      ['customer/owed-summary-nine-digits', 'Clientes'],
      ['products/publish-not-ready', 'Productos'],
      ['products/publish-pending', 'Productos'],
      ['products/publish-nothing-to-offer', 'Productos'],
      ['products/search-filled', 'Productos'],
      ['products/search-no-match', 'Productos'],
      ['products/stock-search-filled', 'Productos'],
      ['products/stock-search-no-match', 'Productos'],
      ['product/description-long', 'VariedadDetalle'],
      ['CatalogoEditado', 'Catalogo'],
      ['ConfiguracionCuentaCerrarSesionError', 'ConfiguracionCuenta'],
      ['ClientesSinCifras', 'Clientes'],
    ])
  })

  it('refuses a state naming a row that is not walked, a walked state, or a name no one has', () => {
    const state = (offendersAs: string): WalkState => ({
      screen: 'Uno',
      route: HOME,
      steps: [],
      visible: 'x',
      offendersAs,
    })
    for (const name of ['sale/payment-unpaid', 'NoExiste']) {
      expect(offendersAsProblems([state(name)], rows), name).toEqual([
        `Uno lists its offenders as ${name}, which is not a walked registry row`,
      ])
    }
    expect(offendersAsProblems([state('NuevaVenta')], rows)).toEqual([])
  })
})

describe('a walked state that holds a refetch after its steps', () => {
  const refetching = STATES.filter((state) => state.refetch !== undefined)

  it('is only the Customers search held, the two Collect date changes and the Products publish tap', () => {
    expect(refetching.map((state) => state.screen)).toEqual([
      'new-sale/date-change-refetching',
      'new-sale/collect-getting-total',
      'customer/search-held',
      'products/publish-pending',
    ])
  })

  it('holds GET /customers across a longer search, after the first search answered', () => {
    const found = STATES.find((state) => state.screen === 'customer/search-held')
    expect(found?.refetch?.holds.test(pathOf('http://api.test/customers'))).toBe(true)
    expect(found?.refetch?.holds.test(pathOf('http://api.test/payments/debtors'))).toBe(false)
    expect(found?.refetch?.holds.test(pathOf('http://api.test/customers/1'))).toBe(false)
    expect(found?.refetch?.steps).toEqual([{ fill: { label: CUSTOMERS_TEXT.searchCustomer, value: 'Nicol' } }])
    expect(found?.visible).toBe('Nico Parra')
  })

  it('holds the customers and debtors reads of the first Customers load, and nothing else', () => {
    const holds = STATES.find((state) => state.screen === 'ClientesBusqueda')?.holds
    expect(holds?.test(pathOf('http://api.test/customers'))).toBe(true)
    expect(holds?.test(pathOf('http://api.test/payments/debtors'))).toBe(true)
    expect(holds?.test(pathOf('http://api.test/customers/1'))).toBe(false)
    expect(holds?.test(pathOf('http://api.test/payments'))).toBe(false)
  })

  it('holds GET /api/products and not /api/settings, and changes the date to the day before the pin', () => {
    const refetch = refetching.find((state) => state.screen === 'new-sale/date-change-refetching')?.refetch
    expect(refetch?.holds.test('/api/products')).toBe(true)
    expect(refetch?.holds.test('/api/settings')).toBe(false)
    expect(refetch?.steps).toEqual([{ fill: { label: 'Date', value: DAY_BEFORE_PIN } }])
  })

  it('judges Collect while it gets the total, over the same steps and date change as the date change', () => {
    const refetched = STATES.find((state) => state.screen === 'new-sale/date-change-refetching')
    const waiting = STATES.find((state) => state.screen === 'new-sale/collect-getting-total')
    expect(waiting?.refetch?.heldVisible).toBe(SALES_TEXT.collectGettingTotal)
    expect(waiting?.refetch?.holds.test('/api/products')).toBe(true)
    expect(waiting?.refetch?.holds.test('/api/settings')).toBe(false)
    expect(waiting?.route).toBe(refetched?.route)
    expect(waiting?.steps).toEqual(refetched?.steps)
    expect(waiting?.visible).toBe(refetched?.visible)
    expect(waiting?.refetch?.steps).toEqual(refetched?.refetch?.steps)
  })

  it('judges only the release of the date change, the Customers search and the publish tap', () => {
    for (const name of ['new-sale/date-change-refetching', 'customer/search-held', 'products/publish-pending']) {
      const found = refetching.find((state) => state.screen === name)
      expect(found, name).toBeDefined()
      expect(found?.refetch?.heldVisible, name).toBeUndefined()
    }
  })

  it('walks the nothing-priced hint on arrival, with no step of its own', () => {
    const found = STATES.find((state) => state.screen === 'new-sale/nothing-priced')
    expect(found?.steps).toEqual([])
    expect(found?.visible).toBe(NO_PRICE_HINT)
  })

  it('changes the date in Collect, opened over a sale with a Product in it', () => {
    const found = STATES.find((state) => state.screen === 'new-sale/date-change-refetching')
    expect(found?.steps.slice(-2)).toEqual([{ click: 'Collect' }, { click: 'Date, shipping and note' }])
    expect(found?.visible).toBe('Date, shipping and note')
  })
})

describe('the walk reads the shared words from the English bundle', () => {
  const state = (screen: string): WalkState => {
    const found = STATES.find((candidate) => candidate.screen === screen)
    if (found === undefined) throw new Error(`${screen} is not walked`)
    return found
  }

  it('waits on the retry and the gone notice as the screens say them', () => {
    expect(state('EstadosReintento').visible).toBe('Something went wrong. Try again.')
    expect(state('EstadosGoneAviso').visible).toBe(refusal(GONE_NOTICE))
    expect(refusal(GONE_NOTICE)).toBe('That is gone. The list is up to date.')
    expect(state('EstadosGoneAviso').steps).toContainEqual({ click: 'Yes, void' })
  })

  it('taps the payment form by the words the form shows', () => {
    const payment = PENDING_TAPS.find((tap) => tap.screen === 'CobroDesdeClientes')
    expect(payment?.steps).toEqual([
      { click: 'Nico Parra' },
      { click: 'Record payment' },
      { fill: { label: 'Amount', value: '1000' } },
      { press: 'Payment method' },
      { press: 'Cash' },
    ])
    expect(payment?.button).toBe('Save')
  })

  it('leaves no unfilled placeholder in any state or pending tap', () => {
    const dump = JSON.stringify({ STATES, PENDING_TAPS }, (_key, value: unknown) => (value instanceof RegExp ? value.source : value))
    expect(dump).not.toContain('{{')
    expect(dump).not.toContain('common:')
  })

  it('refuses a key the English bundle does not have', () => {
    expect(() => common('common:noSuchWord' as Parameters<typeof common>[0])).toThrow(MissingKeyError)
  })
})

describe('the Products rows the walked states serve', () => {
  it('hold rows the real Variety type accepts, so a stub cannot drop its Unit', () => {
    const served = [TWELVE_VARIETIES, TWELVE_PRODUCTS, [ANCIENT_VARIETY]] satisfies readonly (readonly Variety[])[]
    expect(served.flat().every((row) => row.unit === 'gram')).toBe(true)
  })
})

describe('the walked state sales/unknown-payment', () => {
  it('stubs one sale for each way the chip can read, so the degraded line is really visited', () => {
    const money = moneyFormatter({ symbol: '$', decimals: 0 })
    const variants = UNKNOWN_PAYMENT_SALES.map((row) => paymentView(row.payment_state, row.still_owed, money).variant)
    expect([...variants].sort()).toEqual(['paid', 'part_paid', 'unknown', 'unpaid'])
  })

  it('holds rows the real Sale type accepts, so the stub cannot drift from the API', () => {
    const rows = UNKNOWN_PAYMENT_SALES satisfies readonly Sale[]
    expect(rows).toHaveLength(4)
  })

  it('gives each stub sale its own customer name, so a name finds one card', () => {
    const names = UNKNOWN_PAYMENT_SALES.map((row) => row.customer.name)
    expect(new Set(names).size).toBe(names.length)
  })

  it('keeps each row\'s still_owing and payment in agreement with its payment pair', () => {
    for (const row of UNKNOWN_PAYMENT_SALES) {
      expect(row.still_owing, row.customer.name).toBe(row.payment_state !== 'paid')
      expect(row.payment, row.customer.name).toBe(row.payment_state === 'paid' ? 'paid' : 'owing')
    }
  })

  it('refuses a row read as the unknown line when its pair is not null (rejects a wrong reading)', () => {
    const money = moneyFormatter({ symbol: '$', decimals: 0 })
    expect(paymentView('part_paid', null, money).variant).toBe('unknown')
    expect(paymentView('part_paid', 0, money).variant).toBe('unknown')
  })
})

describe('the walked states of the expense form', () => {
  const state = (screen: string): WalkState => {
    const found = STATES.find((candidate) => candidate.screen === screen)
    if (found === undefined) throw new Error(`${screen} is not walked`)
    return found
  }

  it('opens the How you paid list over the form and ends on a method in it', () => {
    expect(state('expense/method-selector-open').steps).toEqual([
      // The button is named by the label then the value shown (the empty wording on a new expense), never the label alone.
      { press: `${expenses('expenses:form.paymentMethod')} ${expenses('expenses:form.paymentMethodNone')}` },
    ])
    expect(state('expense/method-selector-open').visible).toBe(common('common:transfer'))
  })

  it('types a nine-digit amount and ends on the Save label that carries it', () => {
    expect(state('expense/amount-nine-digits').steps).toEqual([{ fill: { label: common('common:amount'), value: '123456789' } }])
    expect(state('expense/amount-nine-digits').visible).toBe('Save expense · $ 123.456.789')
  })
})

describe('the Products publish states', () => {
  const state = (screen: string): WalkState => {
    const found = STATES.find((candidate) => candidate.screen === screen)
    if (found === undefined) throw new Error(`${screen} is not walked`)
    return found
  }
  const readiness = pathOf('http://api.test/pinned-catalog')
  const publish = pathOf('http://api.test/pinned-catalog/publish')

  it('holds GET /pinned-catalog on the first load of not-ready, and not the publish write', () => {
    const holds = state('products/publish-not-ready').holds
    expect(holds?.test(readiness)).toBe(true)
    expect(holds?.test(publish)).toBe(false)
    expect(state('products/publish-not-ready').steps).toEqual([])
    expect(state('products/publish-not-ready').refetch).toBeUndefined()
  })

  it('holds GET /pinned-catalog across the one tap on the button in pending, and not the publish write', () => {
    const pending = state('products/publish-pending')
    expect(pending.refetch?.holds.test(readiness)).toBe(true)
    expect(pending.refetch?.holds.test(publish)).toBe(false)
    expect(pending.refetch?.steps).toEqual([{ click: products('products:publish.button') }])
    expect(pending.holds).toBeUndefined()
    expect(pending.steps).toEqual([])
  })

  it('answers the publish write in pending, so the aborted write does not end on the offline line', () => {
    const [stub] = state('products/publish-pending').writes ?? []
    expect(stub?.method).toBe('POST')
    expect(stub?.path.test(publish)).toBe(true)
    expect(stub?.path.test(readiness)).toBe(false)
    expect(stub?.status).toBe(200)
  })

  it('holds nothing and sends no write in nothing-to-offer, which one tap reaches', () => {
    const offer = state('products/publish-nothing-to-offer')
    expect(offer.holds).toBeUndefined()
    expect(offer.refetch).toBeUndefined()
    expect(offer.writes).toBeUndefined()
    expect(offer.steps).toEqual([{ click: products('products:publish.button') }])
  })

  it('reads each state\'s visible text from the Products bundle', () => {
    expect(state('products/publish-not-ready').visible).toBe(products('products:publish.notReady.noBot'))
    expect(state('products/publish-pending').visible).toBe(products('products:publish.button'))
    expect(state('products/publish-nothing-to-offer').visible).toBe(products('products:publish.nothingToOffer'))
  })

  it('stubs readiness blocked in not-ready and ready in the other two, and first-run by nothing_qualifies', () => {
    const bodyOf = (screen: string, path: string): unknown =>
      state(screen).reads?.find((read) => read.path.test(pathOf(`http://api.test${path}`)))?.body
    expect(bodyOf('products/publish-not-ready', '/pinned-catalog')).toMatchObject({
      can_publish: false,
      publish_blocked_by: 'not_tested',
    })
    expect(bodyOf('products/publish-pending', '/pinned-catalog')).toMatchObject({
      can_publish: true,
      publish_blocked_by: null,
    })
    expect(bodyOf('products/publish-pending', '/first-run')).toMatchObject({
      kind: 'checklist',
      nothing_qualifies: false,
    })
    expect(bodyOf('products/publish-nothing-to-offer', '/pinned-catalog')).toMatchObject({ can_publish: true })
    expect(bodyOf('products/publish-nothing-to-offer', '/first-run')).toMatchObject({
      kind: 'checklist',
      nothing_qualifies: true,
    })
  })

  it('builds stub bodies the real PinnedCatalog and FirstRunAnswer types accept', () => {
    const catalog = pinnedCatalogOf({ can_publish: false, publish_blocked_by: 'not_tested' }) satisfies PinnedCatalog
    const answers = [checklistOf(false), checklistOf(true)] satisfies FirstRunAnswer[]
    expect(catalog.publish_blocked_by).toBe('not_tested')
    expect(answers.map((answer) => answer.checklist.map((step) => step.step))).toEqual([
      ['priced_variety', 'stock_entry', 'published', 'second_user'],
      ['priced_variety', 'stock_entry', 'published', 'second_user'],
    ])
  })
})

describe('the walked states of the Products search', () => {
  it('types a text that no sample Product name holds, and a prefix of one that one holds', () => {
    const typed = (screen: string): string => {
      const fill = STATES.find((state) => state.screen === screen)?.steps.at(-1)
      if (fill === undefined || !('fill' in fill)) throw new Error(`${screen} does not end on a fill`)
      return fill.fill.value
    }
    const noMatch = typed('products/search-no-match').toLowerCase()
    expect(typed('products/stock-search-no-match').toLowerCase()).toBe(noMatch)
    for (const name of [...SAMPLE_PRODUCT_NAMES, ...TWELVE_VARIETIES.map((variety) => variety.name)]) expect(name.toLowerCase()).not.toContain(noMatch)
    const prefix = typed('products/search-filled')
    expect(typed('products/stock-search-filled')).toBe(prefix)
    expect(SAMPLE_PRODUCT_NAMES.filter((name) => name.toLowerCase().startsWith(prefix.toLowerCase()))).toEqual([SAMPLE_PRODUCT])
  })

  it('reaches Stock first in the Stock states, and ends the no-match states on the no-match line', () => {
    const state = (screen: string): WalkState | undefined => STATES.find((candidate) => candidate.screen === screen)
    expect(state('products/stock-search-filled')?.steps[0]).toEqual({ click: products('products:segment.stock') })
    expect(state('products/stock-search-no-match')?.steps[0]).toEqual({ click: products('products:segment.stock') })
    expect(state('products/search-no-match')?.visible).toBe('No Products match your search.')
    expect(state('products/stock-search-no-match')?.visible).toBe('No Products match your search.')
  })
})

describe('the states that judge the answers of a confirmation', () => {
  it('flags exactly the Confirmar and Descartar states, plus VentaBorrar (a confirmation named Borrar)', () => {
    const flagged = STATES.filter((state) => state.answers === true).map((state) => state.screen)
    const expected = STATES.filter((state) => /Confirmar|Descartar/.test(state.screen) || state.screen === 'VentaBorrar').map(
      (state) => state.screen,
    )
    expect(flagged.sort()).toEqual(expected.sort())
    expect(flagged).toHaveLength(14)
  })
})

describe('the stubbed Sale details of the payment block', () => {
  it('are bodies the API type accepts', () => {
    const typed = SALE_DETAIL_STUBS satisfies readonly SaleDetail[]
    expect(typed).toHaveLength(8)
  })

  const read = (sale: (typeof SALE_DETAIL_STUBS)[number], symbol = '$', decimals = 0) =>
    paymentBlockView(sale, moneyFormatter({ symbol, decimals }))

  it('reads each stub as the variant it is meant to show', () => {
    expect(read(DETAIL_UNPAID).variant).toBe('unpaid')
    expect(read(DETAIL_PAID_METHOD).variant).toBe('paid')
    expect(read(DETAIL_PART_PAID_METHOD_60).variant).toBe('part_paid')
    expect(read(DETAIL_PAID_NO_METHOD).variant).toBe('paid')
    expect(read(DETAIL_UNKNOWN).variant).toBe('unknown')
    expect(read(DETAIL_PART_PAID_ABCD, 'ABCD', 2).variant).toBe('part_paid')
  })

  it('gives the paid stub a method and the other one none, and the long method sixty characters', () => {
    expect(read(DETAIL_PAID_METHOD).method).toBe('Cash')
    expect(read(DETAIL_PAID_NO_METHOD).method).toBeNull()
    expect(read(DETAIL_PART_PAID_METHOD_60).method).toHaveLength(60)
  })

  it('keeps every part-paid stub whole: paid plus still_owed is the total, and both are inside it', () => {
    const partPaid = SALE_DETAIL_STUBS.filter((sale) => sale.payment_state === 'part_paid')
    expect(partPaid).toHaveLength(2)
    for (const sale of partPaid) {
      expect((sale.paid ?? 0) + (sale.still_owed ?? 0)).toBe(sale.total)
      expect(sale.still_owed).toBeGreaterThan(0)
      expect(sale.still_owed).toBeLessThan(sale.total)
      expect(sale.paid).toBeGreaterThan(0)
    }
  })

  it('answers the ABCD state with the Money format as ABCD with two decimals', () => {
    const state = STATES.find((candidate) => candidate.screen === 'sale/payment-part-paid-abcd')
    const me = state?.reads?.find((stub) => stub.path.test('/auth/me'))
    expect(me?.body).toMatchObject({ money: { symbol: 'ABCD', decimals: 2 } })
    expect(state?.reads?.find((stub) => stub.path.test(SALE.replace(':id', '5')))?.body).toBe(DETAIL_PART_PAID_ABCD)
  })
})

describe('the walked Void confirmation with long texts', () => {
  const state = STATES.find((candidate) => candidate.screen === 'VentaConfirmarAnularLargo')

  it('walks VentaBorrar\'s steps on the long stub, judged as a confirmation and with no offenders borrowed', () => {
    const borrar = STATES.find((candidate) => candidate.screen === 'VentaBorrar')
    expect(state).toMatchObject({ answers: true, route: borrar?.route, steps: borrar?.steps, visible: borrar?.visible })
    expect(state?.offendersAs).toBeUndefined()
    expect(state?.reads).toHaveLength(1)
    expect(state?.reads?.[0]?.path.test(SALE.replace(':id', '5'))).toBe(true)
    expect(state?.reads?.[0]).toMatchObject({ status: 200, body: DETAIL_VOID_LONG })
  })

  const stub = DETAIL_VOID_LONG
  const nineDigits = (figure: number | undefined): boolean => /^\d{9}$/.test(String(Math.abs(figure ?? 0)))

  /** Every number under `value` too large for the page behind the question, named by its path: a Total that long overflows at 320 px (#1396). */
  function largeFigures(value: unknown, path: string): string[] {
    if (typeof value === 'number') return Math.abs(value) < 100_000 ? [] : [`${path} is a large figure outside void_effect`]
    if (typeof value !== 'object' || value === null) return []
    return Object.entries(value).flatMap(([key, inner]) => largeFigures(inner, path === '' ? key : `${path}.${key}`))
  }

  /** Why `candidate` is not the long stub this state needs; empty when it is. */
  function longStubProblems(candidate: typeof stub): string[] {
    const { void_effect: effect, ...outside } = candidate
    const { customer, payment_method: method, lines } = outside
    const problems: string[] = []
    if (!/^\S{60}$/.test(customer.name)) problems.push('customer.name is not 60 characters without spaces')
    if (method?.name.length !== 60) problems.push('payment_method.name is not 60 characters')
    if (effect.on_the_spot?.method.length !== 60) problems.push('void_effect.on_the_spot.method is not 60 characters')
    if (!nineDigits(effect.on_the_spot?.amount)) problems.push('void_effect.on_the_spot.amount is not nine digits')
    if (!nineDigits(effect.balance_after?.balance)) problems.push('void_effect.balance_after.balance is not nine digits')
    if (lines.length === 0) problems.push('there is no line')
    return [...problems, ...largeFigures(outside, '')]
  }

  it('carries two names of sixty characters and nine-digit figures in void_effect only', () => {
    expect(longStubProblems(stub)).toEqual([])
  })

  const BIG = 123_456_789
  const effect = stub.void_effect
  const spot = { amount: BIG, method: stub.payment_method?.name ?? '' }
  const after = { balance: -BIG, standing: 'credit' as const }
  const line = (changes: Partial<(typeof stub.lines)[number]>) => ({ lines: stub.lines.map((each) => ({ ...each, ...changes })) })

  it.each<[string, Partial<typeof stub>, string]>([
    ['a Customer name with a space', { customer: { ...stub.customer, name: `${'a'.repeat(30)} ${'b'.repeat(29)}` } }, 'customer.name is not 60 characters without spaces'],
    ['a Customer name of 59 characters', { customer: { ...stub.customer, name: 'a'.repeat(59) } }, 'customer.name is not 60 characters without spaces'],
    ['a short method name', { payment_method: { id: 2, name: 'Cash', icon: 'banknote' } }, 'payment_method.name is not 60 characters'],
    ['a short On-the-spot method', { void_effect: { ...effect, on_the_spot: { ...spot, method: 'Cash' } } }, 'void_effect.on_the_spot.method is not 60 characters'],
    ['an eight-digit On-the-spot amount', { void_effect: { ...effect, on_the_spot: { ...spot, amount: 12_345_678 } } }, 'void_effect.on_the_spot.amount is not nine digits'],
    ['no Balance', { void_effect: { ...effect, balance_after: null } }, 'void_effect.balance_after.balance is not nine digits'],
    ['a ten-digit Balance', { void_effect: { ...effect, balance_after: { ...after, balance: -1_234_567_890 } } }, 'void_effect.balance_after.balance is not nine digits'],
    ['no line', { lines: [] }, 'there is no line'],
    ['a nine-digit total', { total: BIG }, 'total is a large figure outside void_effect'],
    ['a nine-digit line total', line({ line_total: BIG }), 'lines.0.line_total is a large figure outside void_effect'],
    ['a nine-digit price', line({ price_per_gram: BIG }), 'lines.0.price_per_gram is a large figure outside void_effect'],
    ['a nine-digit still_owed', { still_owed: BIG }, 'still_owed is a large figure outside void_effect'],
    ['a nine-digit paid', { paid: BIG }, 'paid is a large figure outside void_effect'],
    ['a nine-digit shipping', { shipping_charged: BIG }, 'shipping_charged is a large figure outside void_effect'],
  ])('rejects a stub with %s', (_name, changes, problem) => {
    expect(longStubProblems({ ...stub, ...changes })).toEqual([problem])
  })
})

describe('the walked state of the Stock entry quantity refusal', () => {
  const state = STATES.find((candidate) => candidate.screen === 'stock-entry/quantity-refused')

  it('ends on the quantity field\'s own refusal for gram, read from the reader', () => {
    expect(state?.visible).toBe(quantityRefusal(parseQuantityInput('1,234', 'gram'), 'gram', 'zero'))
  })

  it('stubs the Product with its Unit written out, and leaves the field with a figure gram refuses', () => {
    expect(state?.reads?.find((stub) => stub.path.test('/api/products'))?.body).toEqual([
      { id: 1, name: 'Plantín', archived: false, current_price: null, unit: 'gram', photo_version: null },
    ])
    expect(state?.steps).toContainEqual({ fill: { label: 'Quantity of Plantín in grams', value: '1,234' } })
    expect(state?.steps.at(-1)).toEqual({ click: common('common:note') })
  })
})

describe('the walked state of the Withdrawal line quantity refusal', () => {
  const state = STATES.find((candidate) => candidate.screen === 'withdrawal/line-quantity-refused')

  it('stubs the Product with its Unit and no photo written out', () => {
    expect(state?.reads?.find((stub) => stub.path.test('/api/products'))?.body).toEqual([
      { id: 1, name: 'Plantín', archived: false, current_price: null, unit: 'unit', photo_version: null },
    ])
  })
})
