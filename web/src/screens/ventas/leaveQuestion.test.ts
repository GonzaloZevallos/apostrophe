/** The pure rule of New sale's one leave question: what it asks and what it says under it. */

import { expect, test } from 'vitest'
import { COMMON_TEXT } from '../../copy/common'
import { CUSTOMERS_TEXT } from '../../copy/customers'
import { EXPENSES_TEXT } from '../../copy/expenses'
import { SALES_TEXT } from '../../copy/sales'
import { leaveQuestion } from './leaveQuestion'

const EXPENSE = EXPENSES_TEXT.discardTheExpense
const SALE = SALES_TEXT.discardSale

const CUSTOMER = CUSTOMERS_TEXT.discardTheCustomer

interface Row {
  touched: boolean
  strip: boolean
  onlySheet: boolean
  onTop: 'expense' | 'customer'
  question: string
  detail: string
}

const table: Row[] = [
  { touched: true, strip: true, onlySheet: true, onTop: 'expense', question: EXPENSE, detail: EXPENSES_TEXT.saleStaysAsItIs },
  { touched: true, strip: false, onlySheet: true, onTop: 'expense', question: EXPENSE, detail: COMMON_TEXT.losesWhatYouEntered },
  { touched: false, strip: true, onlySheet: true, onTop: 'expense', question: EXPENSE, detail: EXPENSES_TEXT.saleStaysAsItIs },
  { touched: false, strip: false, onlySheet: true, onTop: 'expense', question: EXPENSE, detail: COMMON_TEXT.losesWhatYouEntered },
  { touched: true, strip: true, onlySheet: false, onTop: 'expense', question: SALE, detail: SALES_TEXT.cannotRecover },
  { touched: true, strip: false, onlySheet: false, onTop: 'expense', question: SALE, detail: SALES_TEXT.cannotRecover },
  { touched: false, strip: true, onlySheet: false, onTop: 'expense', question: EXPENSE, detail: EXPENSES_TEXT.saleStaysAsItIs },
  { touched: false, strip: false, onlySheet: false, onTop: 'expense', question: EXPENSE, detail: COMMON_TEXT.losesWhatYouEntered },
  { touched: true, strip: true, onlySheet: true, onTop: 'customer', question: CUSTOMER, detail: COMMON_TEXT.losesWhatYouEntered },
  { touched: true, strip: false, onlySheet: true, onTop: 'customer', question: CUSTOMER, detail: COMMON_TEXT.losesWhatYouEntered },
  { touched: false, strip: true, onlySheet: true, onTop: 'customer', question: CUSTOMER, detail: COMMON_TEXT.losesWhatYouEntered },
  { touched: false, strip: false, onlySheet: true, onTop: 'customer', question: CUSTOMER, detail: COMMON_TEXT.losesWhatYouEntered },
  { touched: true, strip: true, onlySheet: false, onTop: 'customer', question: SALE, detail: SALES_TEXT.cannotRecover },
  { touched: true, strip: false, onlySheet: false, onTop: 'customer', question: SALE, detail: SALES_TEXT.cannotRecover },
  { touched: false, strip: true, onlySheet: false, onTop: 'customer', question: CUSTOMER, detail: COMMON_TEXT.losesWhatYouEntered },
  { touched: false, strip: false, onlySheet: false, onTop: 'customer', question: CUSTOMER, detail: COMMON_TEXT.losesWhatYouEntered },
]

test.each(table)(
  'touched $touched, strip $strip, only the Sheet $onlySheet, on top $onTop asks "$question"',
  ({ touched, strip, onlySheet, onTop, question, detail }) => {
    expect(leaveQuestion({ touched, strip, onlySheet, onTop })).toEqual({ question, detail })
  },
)

test('the customer question never mentions the sale', () => {
  for (const strip of [true, false]) {
    const words = leaveQuestion({ touched: false, strip, onlySheet: false, onTop: 'customer' })
    expect(`${words.question} ${words.detail}`).not.toMatch(/sale/i)
  }
})

test('the new sentence is the one the PRD names', () => {
  expect(EXPENSES_TEXT.saleStaysAsItIs).toBe('Your sale in progress stays as it is.')
})
