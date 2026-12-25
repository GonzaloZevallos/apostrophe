/** The crash card drawn bare: no router, query client or provider around it. */

import { render, screen } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import CrashScreen from './CrashScreen'

describe('CrashScreen', () => {
  test('renders bare, as a main with the card classes and one alert', () => {
    render(<CrashScreen />)
    expect(screen.getByRole('main')).toHaveClass('pantalla', 'crash-screen')
    const alerts = screen.getAllByRole('alert')
    expect(alerts).toHaveLength(1)
    expect(alerts[0]).toHaveTextContent(/^Something went wrong\.$/)
  })
})
