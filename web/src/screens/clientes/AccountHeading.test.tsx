/**
 * `AccountHeading` at the component seam: the heading of the Customer's account, and the failure
 * message that sits beside it.
 */

import { render, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { CUSTOMERS_TEXT } from '../../copy/customers'
import { testT } from '../../i18n/testing'
import AccountHeading from './AccountHeading'

test('with no failure the heading has its id and today’s text, and nothing is announced', () => {
  render(<AccountHeading live />)

  expect(screen.getByRole('heading', { level: 2, name: CUSTOMERS_TEXT.accountHeading })).toHaveAttribute(
    'id',
    'cuenta-cliente-titulo',
  )
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('the inert copy shows the same words with no heading, no id and no message', () => {
  const { container } = render(<AccountHeading live={false} failure="generic" />)

  expect(screen.getByText(CUSTOMERS_TEXT.accountHeading)).not.toHaveAttribute('id')
  expect(screen.queryByRole('heading')).not.toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  expect(container.textContent).toBe(CUSTOMERS_TEXT.accountHeading)
})

test('offline: the heading is named "Account" alone and one status says the offline title, without the detail', () => {
  render(<AccountHeading live failure="offline" />)

  const heading = screen.getByRole('heading', { level: 2 })
  expect(heading).toHaveAccessibleName('Account')
  expect(heading).toHaveAttribute('id', 'cuenta-cliente-titulo')
  const status = screen.getByRole('status')
  expect(status).toHaveTextContent(testT('common:offline'))
  expect(status).not.toHaveTextContent(testT('common:offlineDetail'))
  expect(heading).not.toContainElement(status)
  expect(status).not.toHaveAttribute('aria-label')
  expect(status).not.toHaveAttribute('title')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('generic: one alert outside the heading holds both sentences', () => {
  render(<AccountHeading live failure="generic" />)

  const heading = screen.getByRole('heading', { level: 2 })
  expect(heading).toHaveAccessibleName('Account')
  const alert = screen.getByRole('alert')
  expect(within(alert).getByText(testT('common:genericError'))).toBeInTheDocument()
  expect(within(alert).getByText(testT('common:genericErrorShort'))).toBeInTheDocument()
  expect(heading).not.toContainElement(alert)
  expect(alert).not.toHaveAttribute('aria-label')
  expect(alert).not.toHaveAttribute('title')
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
})

// `e2e/payments.spec.ts` reads the newest movement as the first `div` of the account section.
test.each([true, false])('with live=%s the line is no div: the first div of its section is the first row', (live) => {
  render(
    <section aria-label="Account">
      <AccountHeading live={live} />
      <div>newest row</div>
    </section>,
  )

  const section = screen.getByRole('region', { name: 'Account' })
  expect(section.querySelector(':scope > div')).toBe(screen.getByText('newest row'))
})
