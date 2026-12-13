/**
 * The fixture's period shapes (`web/src/api/fixtures/panel.json`): Hoy keeps the gifted
 * quantity and has no gift cost; Semana and Mes have the gift cost and no gifted quantity,
 * and every `gift_cost` is a valid flag combination.
 */

import { expect, test } from 'vitest'
import panelFixture from './fixtures/panel.json'
import type { PanelAnswer, PanelGiftCost } from './panel'
import { GIFT_COSTS } from './panelBuilders'

const PANEL: PanelAnswer = panelFixture as PanelAnswer

function isValidGiftCost(gift: PanelGiftCost): boolean {
  if (gift.all_pending && !gift.any_pending) return false
  if (gift.amount === null) return gift.all_pending
  return !gift.all_pending && gift.amount >= 0
}

test('Hoy has the gifted quantity and no gift cost; Semana and Mes the opposite', () => {
  expect(Object.keys(PANEL.periods.today)).toContain('quantity_gifted')
  expect(Object.keys(PANEL.periods.today)).not.toContain('gift_cost')
  for (const period of [PANEL.periods.week, PANEL.periods.month]) {
    expect(Object.keys(period)).toContain('gift_cost')
    expect(Object.keys(period)).not.toContain('quantity_gifted')
    expect(Object.keys(period.gift_cost).sort()).toEqual(['all_pending', 'amount', 'any_pending'])
  }
})

test("the fixture's gift costs are valid flag combinations", () => {
  expect(isValidGiftCost(PANEL.periods.week.gift_cost)).toBe(true)
  expect(isValidGiftCost(PANEL.periods.month.gift_cost)).toBe(true)
})

test("every variant the builder offers is a valid flag combination", () => {
  for (const gift of Object.values(GIFT_COSTS)) expect(isValidGiftCost(gift)).toBe(true)
})

test('the check refuses a null amount without all_pending, and all_pending without any_pending', () => {
  expect(isValidGiftCost({ amount: null, any_pending: true, all_pending: false })).toBe(false)
  expect(isValidGiftCost({ amount: 0, any_pending: true, all_pending: true })).toBe(false)
  expect(isValidGiftCost({ amount: null, any_pending: false, all_pending: true })).toBe(false)
  expect(isValidGiftCost({ amount: -1, any_pending: false, all_pending: false })).toBe(false)
})
