/**
 * The last error boundary: when what `App` draws throws outside the routes, the crash card shows
 * instead of a blank page. It sits above the providers and the router, so it depends on none of
 * them. A route's own card catches first. It does not read or report the error: React passes it
 * to the root's `onCaughtError` by itself.
 */

import { Component, type ReactNode } from 'react'
import CrashScreen from './CrashScreen'

interface Props {
  children: ReactNode
}

interface State {
  crashed: boolean
}

export default class AppBoundary extends Component<Props, State> {
  state: State = { crashed: false }

  static getDerivedStateFromError(): State {
    return { crashed: true }
  }

  render() {
    return this.state.crashed ? <CrashScreen /> : this.props.children
  }
}
