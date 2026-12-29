/**
 * `Catalogo` at `/varieties/catalog` (`Catalogo.dc.html`, `CatalogoCompu.dc.html`): today's
 * catalog text, built by the backend alone from today's prices and stock. A detail, so
 * (the shell draws its "‹ Variedades", and a computer's rail has its "+ Nueva venta").
 * "Cómo se ve en Telegram" is `CatalogMessage`: a preview, bold only from
 * `telegramPreview(data.text)` (plan, invariants: "No component splits on `**`"), edited in
 * place for one send (`edited-message.md`). The edit is this screen's state and leaves only
 * through Compartir or Copiar; leaving with one asks first (`useLeaveGuard`).
 * Compartir hands the native share sheet (`share.ts`, the only module naming it) and
 * Copiar copies (`clipboard.ts`, the one path that works over the home network's plain
 * http, ADR-0002) the edit exactly, or with none `plainCopy(text)`: the API's `text` with its
 * paired `**` removed and every line break kept, so it pastes into Telegram with its line
 * breaks. With no edit both wait for this visit's first successful read and for any read in
 * flight, so neither can hand over a text a cache kept; a blank edit disables both. A share
 * or copy still pending (an iOS sheet that never finishes) holds neither button: another tap
 * starts a new one, and only the latest tap's outcome shows. No timer, nothing copied on its own.
 * "Qué no sale y por qué" words every variety the server says is out, one reason each
 * (`REASON_LABEL`), never by color alone; each name opens that variety's "En el catálogo"
 * section. The header and footer are edited in Configuración → Mensaje del catálogo, the
 * bot in Integraciones: this screen only links out. The pin's status and Publicar are
 * `PinPublish`. Until section-forms moves it, a variety's catalog attributes are still
 * edited from here.
 *
 * The query is `catalogQueryOptions()` (ADR-0022): fetched on every mount, never kept
 * and never refetched on focus or reconnect. A failed read replaces the screen only until
 * one has succeeded; after that the last text stays.
 */

import { useEffect, useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useQuery } from '@tanstack/react-query'
import { Link, useOutletContext } from 'react-router'
import { catalogQueryOptions, type CatalogVarietyState } from '../api/catalog'
import { NetworkError } from '../api/client'
import type { Me } from '../api/me'
import { copyText } from '../clipboard'
import { canShare, shareText } from '../share'
import Boton from '../components/Boton'
import BotonLink from '../components/BotonLink'
import AvisoExito, { type SuccessToast } from '../components/AvisoExito'
import Insignia, { type InsigniaTono } from '../components/Insignia'
import ErrorGenerico from '../components/ErrorGenerico'
import SinConexion from '../components/SinConexion'
import PinPublish from './PinPublish'
import CatalogMessage from '../components/CatalogMessage'
import LeaveConfirm from '../components/LeaveConfirm'
import { useLeaveGuard } from '../components/useLeaveGuard'
import { CATALOG_TEXT } from '../copy/catalog'
import { useTranslation } from 'react-i18next'
import { EMPTY_STATE_KEYS } from '../copy/emptyStates'
import { plainCopy } from './catalogCopy'
import { CATALOG_SECTION_ID, SETTINGS_CATALOG_MESSAGE, VARIETY, pathTo } from '../routes'
import { COMMON_TEXT } from '../copy/common'
import { STOCK_TEXT } from '../copy/stock'
import ContentArea from '../components/ContentArea'
import { LoadingWhile } from '../components/Loading'

export const CATALOG_COPIED = CATALOG_TEXT.catalogoCopiado
export const COPY_FAILED_MESSAGE = CATALOG_TEXT.noSePudoCopiar
export const SHARE_FAILED_MESSAGE = CATALOG_TEXT.noSePudoCompartir

// The one table from GET /catalog's `state` to the word that says why a variety does not
// go out (PRD criterion 4). The front never decides the reason, it only words the server's.
const REASON_LABEL: Record<Exclude<CatalogVarietyState, 'in'>, { word: string; tono: InsigniaTono }> = {
  hidden: { word: CATALOG_TEXT.reasonHidden, tono: 'neutro' },
  no_price: { word: CATALOG_TEXT.reasonNoPrice, tono: 'neutro' },
  sold_out: { word: STOCK_TEXT.statusSoldOut, tono: 'critico' },
  no_entries: { word: STOCK_TEXT.statusNoEntries, tono: 'neutro' },
}

export default function Catalogo() {
  const { t } = useTranslation()
  useOutletContext<Me>()
  const catalogQuery = useQuery(catalogQueryOptions())

  const [toast, setToast] = useState<SuccessToast | null>(null)
  const [copyFailed, setCopyFailed] = useState(false)
  const [shareFailed, setShareFailed] = useState(false)
  // One counter per action: a tap takes the next number and applies its outcome only while
  // it is still the latest, so a share or copy that settles late shows nothing.
  const latestShare = useRef(0)
  const latestCopy = useRef(0)

  const [draft, setDraft] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [hasRead, setHasRead] = useState(false)
  const previewRef = useRef<HTMLButtonElement>(null)
  const labelId = useId()

  const catalog = catalogQuery.data
  // Both are read on every render, so the query tells this screen when either changes.
  const { isFetchedAfterMount, isSuccess } = catalogQuery
  const text = catalog?.text ?? null
  const plain = text === null ? null : plainCopy(text).replace(/\r\n?/g, '\n')

  // Adjusted during render, so no frame shows what a new read has already undone.
  if (!hasRead && isFetchedAfterMount && isSuccess) setHasRead(true)
  if (draft !== null && draft === plain) setDraft(null)
  if (catalog?.text === null && draft === null && editing) setEditing(false)

  const edited = draft !== null
  const blank = /^[ \r\n]*$/.test(draft ?? plain ?? '')
  const unsendable = blank || (!edited && (!hasRead || catalogQuery.isFetching))
  const { blocker } = useLeaveGuard(edited)

  useEffect(() => {
    if (toast === null) return
    const timer = setTimeout(() => setToast(null), 3000)
    return () => clearTimeout(timer)
  }, [toast])

  // `copyText` and `shareText` are called before any await: the share sheet and the
  // `execCommand` fallback need the tap's own user activation. Neither rejects.
  async function onCopy(text: string): Promise<void> {
    setCopyFailed(false)
    const mine = ++latestCopy.current
    const ok = await copyText(text)
    if (mine !== latestCopy.current) return
    if (ok) setToast(CATALOG_COPIED)
    else setCopyFailed(true)
  }

  async function onShare(text: string): Promise<void> {
    setShareFailed(false)
    const mine = ++latestShare.current
    const outcome = await shareText(text)
    if (mine === latestShare.current) setShareFailed(outcome === 'failed')
  }

  // What Compartir and Copiar send: the edit exactly, else the server's text made plain.
  const outgoing = () => draft ?? plainCopy(text ?? '')

  function backToTheOriginal(): void {
    flushSync(() => {
      setDraft(null)
      setEditing(false)
    })
    previewRef.current?.focus({ preventScroll: true })
    void catalogQuery.refetch()
  }

  if (catalogQuery.isError && !hasRead) {
    if (catalogQuery.error instanceof NetworkError) {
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

  const nothingToOffer = catalog !== undefined && text === null && !edited
  const hasMessage = text !== null || edited
  const leftOut = catalog?.products.filter((variety) => variety.state !== 'in') ?? []

  return (
    <ContentArea as="main" className="pantalla">
      <LoadingWhile active={catalogQuery.isPending} />
      <div className="cuerpo">
        <h1 className="encabezado__titulo">{COMMON_TEXT.catalog}</h1>

        {toast !== null && <AvisoExito texto={toast} />}

        <div className="catalogo__columnas">
        <div className="catalogo__vista">
        <div className="catalogo__rotulo">
          <span id={labelId} className="rotulo">
            {CATALOG_TEXT.comoSeVeEn}
          </span>
          <span className="catalogo__volver" data-reserve={t('products:catalogEdit.backToTheOriginal')}>
            {edited && (
              <Boton variant="link" onClick={backToTheOriginal}>
                {t('products:catalogEdit.backToTheOriginal')}
              </Boton>
            )}
          </span>
        </div>
        {nothingToOffer ? (
          <div className="estado-vacio">
            <span className="estado-vacio__titulo">{t(EMPTY_STATE_KEYS.catalogTitle)}</span>
            <span className="estado-vacio__detalle">{t(EMPTY_STATE_KEYS.catalogDetail)}</span>
          </div>
        ) : (
          <CatalogMessage
            marked={text}
            plain={plain}
            draft={draft}
            editing={editing}
            onEditingChange={setEditing}
            onChange={(next) => setDraft(next === plain ? null : next)}
            disabled={!hasRead}
            labelId={labelId}
            previewRef={previewRef}
          />
        )}
        </div>

        <div className="catalogo__panel">
        {hasMessage && (
          <>
            <div className="catalogo__acciones">
              {canShare() && (
                <Boton icon="compartir" disabled={unsendable} onClick={() => void onShare(outgoing())}>
                  {COMMON_TEXT.share}
                </Boton>
              )}
              <Boton variant="secondary" icon="copiar" disabled={unsendable} onClick={() => void onCopy(outgoing())}>
                {COMMON_TEXT.copy}
              </Boton>
            </div>
            {shareFailed && (
              <span className="campo__error" role="alert">
                {SHARE_FAILED_MESSAGE}
              </span>
            )}
            {copyFailed && (
              <span className="campo__error" role="alert">
                {COPY_FAILED_MESSAGE}
              </span>
            )}
          </>
        )}

        <PinPublish sendsTheAppsText={edited} />

        {catalog !== undefined && (
          <>
            {leftOut.length > 0 && (
              <div className="catalogo__no-sale">
                <span className="rotulo">{CATALOG_TEXT.queNoSaleY}</span>
                <ul className="catalogo__lista">
                  {leftOut.map((variety) => {
                    const reason = REASON_LABEL[variety.state as Exclude<CatalogVarietyState, 'in'>]
                    return (
                      <li key={variety.product_id} className="catalogo__fila">
                        <span className="catalogo__fila-texto">
                          <Link
                            to={{ pathname: pathTo(VARIETY, { id: variety.product_id }), hash: CATALOG_SECTION_ID }}
                            className="catalogo__fila-nombre"
                          >
                            {variety.name}
                          </Link>
                        </span>
                        <Insignia tono={reason.tono}>{reason.word}</Insignia>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}

            <BotonLink to={SETTINGS_CATALOG_MESSAGE} variant="link">
              {CATALOG_TEXT.editarEncabezadoYPie}
            </BotonLink>
          </>
        )}
        </div>
        </div>
      </div>
      {blocker.state === 'blocked' && (
        <LeaveConfirm
          blocker={blocker}
          question={t('products:catalogEdit.discardTheMessage')}
          detail={COMMON_TEXT.losesWhatYouEntered}
          keepLabel={COMMON_TEXT.noKeepEditing}
          discardLabel={COMMON_TEXT.yesDiscard}
        />
      )}
    </ContentArea>
  )
}
