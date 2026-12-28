/**
 * What the reveal reads from the page: the live row of a settled card and the band nothing
 * covers. jsdom has no layout, so an element's box is its `data-box="top bottom width"`.
 */

import { beforeEach, expect, test, vi } from 'vitest'
import type { JustRecorded } from '../justRecorded'
import { accountRowKey } from '../screens/clientes/accountRows'
import { revealTarget } from './revealTarget'

const ENTRY: JustRecorded = { customerId: 1, kind: 'payment', id: 5 }
const ROW = `<p data-account-row="${accountRowKey(ENTRY)}" data-box="500 550"></p>`
const CARD = `<main data-account-settled>${ROW}</main>`
const notice = (box: string) => `<p class="aviso-flotante" data-box="${box}"></p>`

beforeEach(() => {
  vi.stubGlobal('innerHeight', 800)
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const [top = 0, bottom = 0, width = 300] = (this.getAttribute('data-box') ?? '').split(' ').map(Number)
    return { top, bottom, width, height: bottom - top } as DOMRect
  })
})

test.each([
  ['nothing pinned', '', 0, 800],
  ['one notice low', notice('600 660'), 0, 600],
  ['one notice at the top', notice('10 60'), 60, 800],
  ['a notice centred on the middle', notice('380 420'), 0, 380],
  [
    'the footer, the bottom bar and two notices',
    '<p class="ficha-cliente__pie" data-box="620 720"></p><p class="bar-inferior" data-box="720 800"></p>' +
      notice('560 610') +
      notice('0 40'),
    40,
    560,
  ],
  ['boxes of zero size', notice('600 600') + notice('600 660 0'), 0, 800],
  ['boxes off the viewport', notice('-60 0') + notice('800 860'), 0, 800],
  [
    'inert and hidden copies before the live one',
    `<div inert>${notice('500 560')}</div><div aria-hidden="true">${notice('520 580')}</div>${notice('600 660')}`,
    0,
    600,
  ],
  ['notices that cross', notice('0 500') + notice('300 700'), 500, 300],
])('the band with %s', (_, pinned, top, bottom) => {
  document.body.innerHTML = CARD + pinned

  expect(revealTarget(ENTRY)).toEqual({ row: { top: 500, bottom: 550 }, band: { top, bottom } })
})

test('a notice raised over a tall footer narrows the bottom of the band, though it sits above the viewport\'s middle', () => {
  // A phone on its side (667x375): the footer and the bar leave 0 to 209, and the toast floats at 145.
  vi.stubGlobal('innerHeight', 375)
  document.body.innerHTML =
    CARD +
    '<p class="ficha-cliente__pie" data-box="209 289"></p><p class="bar-inferior" data-box="289 375"></p>' +
    notice('145 197')

  expect(revealTarget(ENTRY)?.band).toEqual({ top: 0, bottom: 145 })
})

test.each([
  ['an inert copy', `<div inert>${CARD.replace('500 550', '0 50')}</div>${CARD}`],
  ['a hidden copy', `<div aria-hidden="true">${CARD.replace('500 550', '0 50')}</div>${CARD}`],
])('%s of the row is skipped', (_, page) => {
  document.body.innerHTML = page

  expect(revealTarget(ENTRY)?.row).toEqual({ top: 500, bottom: 550 })
})

test.each([
  ['the card is not settled', `<main>${ROW}</main>`],
  [
    'the row is missing',
    `<main data-account-settled><p data-account-row="${accountRowKey({ kind: 'sale', id: 5 })}"></p></main>`,
  ],
])('there is no target when %s', (_, page) => {
  document.body.innerHTML = page

  expect(revealTarget(ENTRY)).toBeNull()
})
