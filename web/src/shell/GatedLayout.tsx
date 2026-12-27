/**
 * The gated branch of the router (plan, "Session": "Only the gated layout runs
 * `me`"). While the first read of `me` is pending, nothing under it renders yet. A 401
 * is already handled by `queryClient.ts`'s global boundary, which redirects before anything
 * below needs to render; this layout renders nothing for it, even with `me` already
 * loaded, rather than flash anything on top of that redirect. A first read with no `me`
 * that drops shows "Sin conexión" (`accounts.md`, "Sin red" — this does not depend on the
 * service worker); any other failure of it (a 500, above all) shows the generic retry
 * instead of a blank page that never recovers. Once `me` has loaded, any other failed re-read of
 * `me` alone leaves the screen mounted with the last successful `me`, and says nothing.
 * A successful `me` mounts the flash toast's provider
 * (`flash/`) above everything nested, so a toast armed before `navigate(-1)` shows on
 * the screen history returns to. Nothing under it renders in a language other than the
 * business's: while a chunk for `shown_language` loads it renders nothing, and a load that
 * fails or times out ends in English (`i18n/language.ts`); an English business mounts in the
 * same commit its `me` arrives in. It also provides the business's money writers (`useMoney()`),
 * so nothing under it ever writes an amount before the Money format is known.
 */

import { useQuery } from '@tanstack/react-query'
import { Outlet } from 'react-router'
import { keys } from '../api/keys'
import { getMe } from '../api/me'
import { ApiError, NetworkError } from '../api/client'
import SinConexion from '../components/SinConexion'
import ErrorGenerico from '../components/ErrorGenerico'
import FlashProvider from '../flash/FlashProvider'
import { useShownLanguage } from '../i18n/language'
import ContentArea from '../components/ContentArea'
import { MoneyFormatProvider } from '../format/MoneyFormatProvider'

export default function GatedLayout() {
  const { data, isPending, error } = useQuery({ queryKey: keys.me(), queryFn: getMe })
  const languageReady = useShownLanguage(data)

  if (error instanceof ApiError && error.status === 401) return null
  if (data === undefined) {
    if (isPending) return null
    if (error instanceof NetworkError) {
      return (
        <ContentArea as="main" className="pantalla">
          <div className="cuerpo">
            <SinConexion />
          </div>
        </ContentArea>
      )
    }
    return (
      <ContentArea as="main" className="pantalla">
        <div className="cuerpo">
          <ErrorGenerico />
        </div>
      </ContentArea>
    )
  }
  if (!languageReady) return null
  return (
    <MoneyFormatProvider format={data.money}>
      <FlashProvider>
        <Outlet context={data} />
      </FlashProvider>
    </MoneyFormatProvider>
  )
}
