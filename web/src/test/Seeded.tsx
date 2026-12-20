/** Runs a test's `seed` on the surrounding provider's query client once, before anything under it renders. */

import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'

export function Seeded({ seed, children }: { seed?: (client: QueryClient) => void; children: ReactNode }) {
  const client = useQueryClient()
  useState(() => seed?.(client))
  return children
}
