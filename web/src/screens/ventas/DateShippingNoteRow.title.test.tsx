/** `DateShippingNoteRow`'s `title` prop at its component seam: a given title replaces the default one. */

import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import { SALES_TEXT } from '../../copy/sales'
import { useSaleDraft } from '../../sales/useSaleDraft'
import DateShippingNoteRow from './DateShippingNoteRow'

function Host({ title }: { title?: string }) {
  const draft = useSaleDraft({ today: '2026-11-19' })
  return (
    <MoneyFormatProvider format={{ symbol: '$', decimals: 0 }}>
      <DateShippingNoteRow draft={draft} title={title} />
    </MoneyFormatProvider>
  )
}

test('a given title replaces the default one', () => {
  render(<Host title="When and how it goes" />)
  expect(screen.getByRole('button', { name: 'When and how it goes' })).toBeInTheDocument()
  expect(screen.queryByText(SALES_TEXT.dateShippingNoteTitle)).not.toBeInTheDocument()
})
