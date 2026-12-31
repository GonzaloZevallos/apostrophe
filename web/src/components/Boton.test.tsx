/**
 * `Boton` at the component seam (plan, "Components": "tests for... `Boton`'s
 * accessible names"). No screen writes its own button base styles (plan,
 * invariants) — every variant below renders through one of `styles/app.css`'s
 * own classes, never an inline style.
 */

import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import Boton from './Boton'
import { expectIconAndTextRule } from '../test/iconAndTextRule'

test('a primary button is named by its own text', () => {
  render(
    <Boton icon="agregar" onClick={() => {}}>
      Guardá la venta
    </Boton>,
  )
  expect(screen.getByRole('button', { name: 'Guardá la venta' })).toBeInTheDocument()
})

test('an icon-only button is named by its ariaLabel, with no visible text', () => {
  render(<Boton variant="icon" action="search" ariaLabel="Buscar" onClick={() => {}} />)
  const button = screen.getByRole('button', { name: 'Buscar' })
  expect(button.className).toBe('boton-icono')
  expect(button.textContent).toBe('')
})

test('only add is toned: every other icon-only action is exactly boton-icono', () => {
  render(
    <>
      <Boton variant="icon" action="delete" ariaLabel="Borrar" />
      <Boton variant="icon" action="edit" ariaLabel="Editar" />
      <Boton variant="icon" action="search" ariaLabel="Buscar" />
      <Boton variant="icon" action="close" ariaLabel="Cerrar" />
      <Boton variant="icon" action="share" ariaLabel="Compartir" />
      <Boton variant="icon" action="add" ariaLabel="Agregar" />
      <Boton variant="icon" action="add" tone="neutral" ariaLabel="Nuevo" />
    </>,
  )
  const classOf = (name: string) => screen.getByRole('button', { name }).className
  for (const name of ['Borrar', 'Editar', 'Buscar', 'Cerrar', 'Compartir']) {
    expect(classOf(name)).toBe('boton-icono')
  }
  expect(classOf('Agregar')).toBe('boton-icono boton-icono--contorno')
  expect(classOf('Nuevo')).toBe('boton-icono boton-icono--contorno')
})

test('an icon-only button draws the icon its action maps to, hidden from assistive technology', () => {
  render(
    <>
      <Boton variant="icon" action="delete" ariaLabel="Borrar venta" />
      <Boton variant="icon" action="search" ariaLabel="Buscar" />
    </>,
  )
  const drawing = (name: string) =>
    screen.getByRole('button', { name }).querySelector('svg')?.innerHTML
  expect(drawing('Borrar venta')).toBeTruthy()
  expect(drawing('Borrar venta')).not.toBe(drawing('Buscar'))
  expect(screen.getByRole('button', { name: 'Buscar' }).querySelector('svg')).toHaveAttribute(
    'aria-hidden',
    'true',
  )
})

test('the link variant renders the link-variant class, not the filled .boton', () => {
  render(
    <Boton variant="link" onClick={() => {}}>
      Agregar otra variedad
    </Boton>,
  )
  const button = screen.getByRole('button', { name: 'Agregar otra variedad' })
  expect(button.className).toBe('boton--enlace')
})

test('the destructive variant carries both the base and the destructive class', () => {
  render(
    <Boton variant="destructive" icon="tacho" onClick={() => {}}>
      Sí, borrala
    </Boton>,
  )
  const button = screen.getByRole('button', { name: 'Sí, borrala' })
  expect(button.className).toBe('boton boton--destructivo')
  expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
})

test('the critical variant is icon + text in its own class, never the filled destructive one', () => {
  render(
    <Boton variant="critical" icon="tacho" onClick={() => {}}>
      Eliminar variedad
    </Boton>,
  )
  const button = screen.getByRole('button', { name: 'Eliminar variedad' })
  expect(button.className).toBe('boton boton--critico')
  expect(button.className).not.toContain('destructivo')
  expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  expectIconAndTextRule(document.body)
})

test('a secondary button with an icon still carries the icon beside its text', () => {
  render(
    <Boton variant="secondary" icon="agregar" onClick={() => {}}>
      Nueva entrada
    </Boton>,
  )
  const button = screen.getByRole('button', { name: 'Nueva entrada' })
  expect(button.querySelector('svg')).not.toBeNull()
})

test('an icon next to a word is hidden, so the accessible name stays the word', () => {
  render(
    <Boton variant="secondary" icon="personaMas">
      Asignar cliente
    </Boton>,
  )
  const button = screen.getByRole('button', { name: 'Asignar cliente' })
  expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  expect(button.getAttribute('aria-label')).toBeNull()
})

test('a text-only submit has no icon and is a submit button', () => {
  render(
    <Boton textOnly="submit" type="submit">
      Guardá la venta
    </Boton>,
  )
  const button = screen.getByRole('button', { name: 'Guardá la venta' })
  expect(button).toHaveAttribute('type', 'submit')
  expect(button.querySelector('svg')).toBeNull()
})

test.each([
  ['undo', 'Deshacer'],
  ['back', '‹ Sales'],
  ['link', 'Ver todas'],
] as const)('the %s kind is text only, drawn in the link-variant class', (variant, word) => {
  render(<Boton variant={variant}>{word}</Boton>)
  const button = screen.getByRole('button', { name: word })
  expect(button.className).toBe('boton--enlace')
  expect(button.querySelector('svg')).toBeNull()
})

test('disabled passes through to the native button', () => {
  render(
    <Boton icon="agregar" disabled>
      Guardá la venta
    </Boton>,
  )
  expect(screen.getByRole('button', { name: 'Guardá la venta' })).toBeDisabled()
})

test('a button the floating result must never cover says so, a submit included', () => {
  render(
    <>
      <Boton icon="agregar" neverCovered>
        Publicar
      </Boton>
      <Boton textOnly="submit" type="submit" neverCovered>
        Publicar el catálogo
      </Boton>
      <Boton icon="agregar">Guardá la venta</Boton>
    </>,
  )
  const button = (name: string) => screen.getByRole('button', { name })
  expect(button('Publicar')).toHaveAttribute('data-protected')
  expect(button('Publicar el catálogo')).toHaveAttribute('data-protected')
  expect(button('Guardá la venta')).not.toHaveAttribute('data-protected')
})

test('a notice is the card class, named by its whole visible text, with no aria-label', () => {
  render(
    <Boton variant="notice">
      <span>Seguí con la configuración</span>
      <span>Falta: Categorías</span>
    </Boton>,
  )
  const button = screen.getByRole('button', {
    name: 'Seguí con la configuraciónFalta: Categorías',
  })
  expect(button.className).toBe('boton-aviso')
  expect(button.getAttribute('aria-label')).toBeNull()
})
