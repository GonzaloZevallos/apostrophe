/** `QuantityCantBeShown`: the sentence and the Attention icon, never a figure. */

import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { STOCK_TEXT } from '../copy/stock'
import { QuantityCantBeShown } from './QuantityCantBeShown'

test('shows the sentence with an icon inside the same element', () => {
  render(<QuantityCantBeShown />)
  const sentence = screen.getByText(STOCK_TEXT.quantityCantBeShown)
  expect(sentence.querySelector('svg')).not.toBeNull()
  expect(sentence).toHaveClass('fila-entrada__aviso')
})
