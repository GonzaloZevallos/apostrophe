/**
 * The app's root component (plan, "Session"; "Shape"): the query client plus the
 * data router built in `router.tsx` (`createBrowserRouter`/`RouterProvider`,
 * needed so `useBlocker` can catch Back — see that file for why the route table
 * itself lives there and not here). `SheetRouterProvider` hands the same router to the sheet
 * stack, which reads its depth from the router's own location (ADR-0027). `AppBoundary` wraps all
 * of it, so a crash outside the routes shows the crash card too.
 */

import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router'
import AppBoundary from './components/AppBoundary'
import ConfirmLayer from './components/ConfirmLayer'
import { SheetRouterProvider } from './components/useSheetStack'
import { queryClient } from './queryClient'
import { router } from './router'

export default function App() {
  return (
    <AppBoundary>
      <QueryClientProvider client={queryClient}>
        <SheetRouterProvider router={router}>
          <ConfirmLayer>
            <RouterProvider router={router} />
          </ConfirmLayer>
        </SheetRouterProvider>
      </QueryClientProvider>
    </AppBoundary>
  )
}
