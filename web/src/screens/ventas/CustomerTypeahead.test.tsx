/**
 * The computer register's Customer typeahead at the component seam: Testing Library, `fetch` stubbed at
 * `/api/customers`. Options are found by their ids (`useId` ids hold colons, so no selector query).
 */

import { QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { customer, stubCustomers, newClient, ANA, LUCIA, LUIS, ZOE } from '../../test/customerTypeaheadHarness'
import CustomerTypeahead from './CustomerTypeahead'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function mount(recentIds: readonly number[], customers = [ANA, LUCIA, LUIS, ZOE]) {
  const api = stubCustomers(customers)
  const onChosen = vi.fn()
  const onCreate = vi.fn()
  render(
    <QueryClientProvider client={newClient()}>
      <CustomerTypeahead recentIds={recentIds} onChosen={onChosen} onCreate={onCreate} />
    </QueryClientProvider>,
  )
  const field = screen.getByRole('combobox', { name: 'Customer' })
  const listbox = () => document.getElementById(field.getAttribute('aria-controls') ?? '')
  const options = () => Array.from(listbox()?.children ?? [])
  const option = (suffix: string) => document.getElementById(`${field.getAttribute('aria-controls')}-${suffix}`)
  return { api, onChosen, onCreate, field, listbox, options, option }
}

const nameOf = (element: Element) => element.textContent ?? ''

test('with no text it shows the recent customers in recentIds order, and No customer is the only exit', async () => {
  const { field, options, option } = mount([ZOE.id, ANA.id, 999])
  await userEvent.click(field)
  await screen.findByText('Recent customers')
  expect(options().map(nameOf)).toEqual(['Zoe Luna+54 9 11 4444-5555', 'Ana Pérez+54 9 11 0000-0001', 'No customer'])
  expect(option('none')).not.toBeNull()
  expect(option('create')).toBeNull()
})

test('at most 8 recent customers show', async () => {
  const many = Array.from({ length: 12 }, (_, index) => customer(index + 1, `Cliente ${index + 1}`))
  const { field, options } = mount(
    many.map(({ id }) => id),
    many,
  )
  await userEvent.click(field)
  await screen.findByText('Recent customers')
  expect(options()).toHaveLength(8 + 1)
  expect(nameOf(options()[0] as Element)).toBe('Cliente 1')
})

test('an accented, capitalised query matches, and Create and No customer are both offered', async () => {
  const { field, options, option } = mount([])
  await userEvent.click(field)
  await userEvent.type(field, 'LUCÍ')
  await waitFor(() => expect(options().map(nameOf)).toEqual(['Lucía Gómez+54 9 11 2222-3333', 'Create «LUCÍ»', 'No customer']))
  expect(option('create')).not.toBeNull()
  expect(option('none')).not.toBeNull()
  expect(screen.queryByText('Recent customers')).toBeNull()
  const mark = within(options()[0] as HTMLElement).getByText('Lucí')
  expect(mark.tagName).toBe('MARK')
})

test('a phone query highlights the digits in the phone', async () => {
  const { field, options } = mount([])
  await userEvent.click(field)
  await userEvent.type(field, '4444')
  await waitFor(() => expect(options()[0]?.textContent).toContain('Zoe Luna'))
  expect(within(options()[0] as HTMLElement).getByText('4444').tagName).toBe('MARK')
})

test('a query that matches nobody says so after the read, with Create and No customer still offered', async () => {
  const { field, option } = mount([])
  await userEvent.click(field)
  await userEvent.type(field, 'Xyz')
  expect(await screen.findByText('No customer matches «Xyz».')).toBeTruthy()
  expect(option('create')).not.toBeNull()
  expect(option('none')).not.toBeNull()
})

test('a click on a row calls onChosen, closes the list and clears the text', async () => {
  const { field, onChosen, listbox } = mount([])
  await userEvent.click(field)
  await userEvent.type(field, 'lui')
  const row = await waitFor(() => {
    const found = document.getElementById(`${field.getAttribute('aria-controls')}-c-${LUIS.id}`)
    if (found === null) throw new Error('row missing')
    return found
  })
  await userEvent.click(row)
  expect(onChosen).toHaveBeenCalledTimes(1)
  expect(onChosen).toHaveBeenCalledWith(LUIS)
  expect(field.getAttribute('aria-expanded')).toBe('false')
  expect(listbox()?.hidden).toBe(true)
  expect((field as HTMLInputElement).value).toBe('')
})

test('No customer calls onChosen(null), closes the list and clears the text', async () => {
  const { field, onChosen, option } = mount([ANA.id])
  await userEvent.click(field)
  await userEvent.type(field, 'x')
  await userEvent.click(option('none') as HTMLElement)
  expect(onChosen).toHaveBeenCalledWith(null)
  expect(field.getAttribute('aria-expanded')).toBe('false')
  expect((field as HTMLInputElement).value).toBe('')
})

test('Create with a name-like query calls onCreate with the trimmed name, closes the list and keeps the text', async () => {
  const { field, onCreate, onChosen, option } = mount([])
  await userEvent.click(field)
  await userEvent.type(field, ' María ')
  await userEvent.click(option('create') as HTMLElement)
  expect(onCreate).toHaveBeenCalledWith({ name: 'María', phone: '' })
  expect(onChosen).not.toHaveBeenCalled()
  expect(field.getAttribute('aria-expanded')).toBe('false')
  expect((field as HTMLInputElement).value).toBe(' María ')
})

test('Create with a phone-like query calls onCreate with the phone', async () => {
  const { field, onCreate, option } = mount([])
  await userEvent.click(field)
  await userEvent.type(field, '+54 11 5555')
  await userEvent.click(option('create') as HTMLElement)
  expect(onCreate).toHaveBeenCalledWith({ name: '', phone: '+54 11 5555' })
  expect((field as HTMLInputElement).value).toBe('+54 11 5555')
})

test('the listbox exists while closed, holds only options and none carries aria-selected', async () => {
  const { field, listbox, options } = mount([ANA.id])
  expect(field.getAttribute('aria-expanded')).toBe('false')
  expect(listbox()).not.toBeNull()
  expect(listbox()?.hidden).toBe(true)
  expect(options().every((child) => child.getAttribute('role') === 'option')).toBe(true)
  await userEvent.click(field)
  await screen.findByText('Recent customers')
  expect(field.getAttribute('aria-expanded')).toBe('true')
  expect(listbox()?.hidden).toBe(false)
  expect(options().length).toBeGreaterThan(1)
  expect(options().every((child) => child.tagName === 'LI' && child.getAttribute('role') === 'option')).toBe(true)
  expect(listbox()?.querySelector('button')).toBeNull()
  expect(document.querySelector('[aria-selected]')).toBeNull()
  expect(field.getAttribute('aria-autocomplete')).toBe('list')
})

test('the skeleton shows right after the first focus, then the rows replace it', async () => {
  const { api, field } = mount([ANA.id])
  api.hold()
  await userEvent.click(field)
  const bar = await screen.findByRole('progressbar', { name: 'Loading customers' })
  expect(bar.getAttribute('aria-busy')).toBe('true')
  await act(async () => api.release())
  await screen.findByText('Ana Pérez')
  expect(screen.queryByRole('progressbar')).toBeNull()
})

test('a failed first read shows no status, only the exits', async () => {
  const { api, field, options, option } = mount([ANA.id])
  api.hold()
  await userEvent.click(field)
  await screen.findByRole('progressbar')
  await act(async () => api.failHeld())
  await waitFor(() => expect(screen.queryByRole('progressbar')).toBeNull())
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.queryByText('Recent customers')).toBeNull()
  expect(options().map(nameOf)).toEqual(['No customer'])
  await userEvent.type(field, 'ana')
  expect(screen.queryByText(/No customer matches/)).toBeNull()
  expect(screen.queryByRole('progressbar')).toBeNull()
  expect(screen.queryByRole('alert')).toBeNull()
  expect(option('create')).not.toBeNull()
  expect(option('none')).not.toBeNull()
})
