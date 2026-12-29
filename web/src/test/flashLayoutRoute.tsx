/**
 * Screens under the flash provider, as the gated layout mounts them: a test that mounts a screen
 * which may raise a flash puts its routes here. A layout route, because `FlashProvider` reads the
 * router's location.
 */

import { Outlet, type RouteObject } from 'react-router'
import FlashProvider from '../flash/FlashProvider'

export function flashLayoutRoute(children: RouteObject[]): RouteObject {
  return {
    element: (
      <FlashProvider>
        <Outlet />
      </FlashProvider>
    ),
    children,
  }
}
