import { screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { ASHA, ROOT } from '../../test/fixtures'
import { renderAppAt } from '../../test/renderWithProviders'

function navLinks() {
  const nav = within(screen.getByRole('banner')).getByRole('navigation', { name: 'Main' })
  return within(nav)
    .getAllByRole('link')
    .map((link) => [link.textContent, link.getAttribute('href')])
}

test('a user sees Events, My Bookings, their name and Log out', () => {
  renderAppAt('/', { user: ASHA })

  expect(navLinks()).toStrictEqual([
    ['Events', '/'],
    ['My Bookings', '/bookings'],
  ])
  const header = within(screen.getByRole('banner'))
  // A long name is cut with an ellipsis, so the full name is in the title.
  expect(header.getByText('Asha')).toHaveAttribute('title', 'Asha')
  expect(header.getByRole('button', { name: 'Log out' })).toBeInTheDocument()
})

test('root sees only Users and Log out', () => {
  renderAppAt('/users', { user: ROOT })

  expect(navLinks()).toStrictEqual([['Users', '/users']])
  expect(within(screen.getByRole('banner')).getByRole('button', { name: 'Log out' })).toBeInTheDocument()
})
