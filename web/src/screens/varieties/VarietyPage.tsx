/**
 * `VarietyPage` (`VariedadDetalle.dc.html`; varieties.md, "A variety's page"): one variety
 * on its own page. It receives its id only as a prop (`VarietyRoute` is the one reader of
 * the route's `:id`). A detail (the shell draws its back: "‹ Variedades", or "‹ Archivadas"; the route declares
 * `chrome: 'card'`, so a computer's rail has its "+ Nueva venta"). One summary line; "+ Entrada", "Nuevo precio" and "Sacar del stock" (the
 * withdrawal form with this variety chosen); four read-only
 * sections. Forms open over the page by history state (`varietyForms.ts`); the "Edit product"
 * form is rendered here, so are the other two (`ThresholdForm`, `CatalogAttributesForm`), and a state that
 * names no form renders nothing.
 *
 * Stock, status and days left are what `GET /stock` answered; whether the variety is shown
 * is the server's own `shown` from `GET /catalog`; nothing here decides a status or a reason.
 *
 * An archived variety (`archived` true) is the same page, read-only: "Archivada"
 * in words, its stock from `GET /stock?archived=true` and its catalog attributes from
 * `GET /catalog/archived`; the four sections are shown (the threshold as its stored setting
 * only), with no "+ Entrada", "Nuevo precio", "Sacar del stock", price delete, switch,
 * "Editar", form or removal; its one action is "Restaurar".
 */

import { type ReactNode, useCallback, useEffect, useId, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate, useOutletContext } from 'react-router'
import { ApiError, NetworkError, UnparseableAnswer, UnreadableAnswer, get } from '../../api/client'
import { archivedCatalogQueryOptions, catalogQueryOptions } from '../../api/catalog'
import { pricingSettingsQueryOptions } from '../../api/pricingSettings'
import { keys } from '../../api/keys'
import type { Me } from '../../api/me'
import { isGone } from '../../api/refusals'
import { readArchivedStock, readMovements, readStock } from '../../api/stock'
import { unitOf } from '../../stock/detail'
import { isUnit } from '../../domain/units'
import { UNIT_TEXT } from '../../copy/units'
import type { VarietyDetail } from '../../api/varieties'
import type { SuccessToast } from '../../components/AvisoExito'
import ErrorGenerico from '../../components/ErrorGenerico'
import GoneScreen from '../../components/GoneScreen'
import BotonLink from '../../components/BotonLink'
import Boton from '../../components/Boton'
import LeaveConfirm from '../../components/LeaveConfirm'
import Loading from '../../components/Loading'
import SinConexion from '../../components/SinConexion'
import Sheet from '../../components/Sheet'
import { type LeaveGuard, useLeaveGuard } from '../../components/useLeaveGuard'
import { useFlash } from '../../flash/useFlash'
import { useMoney } from '../../format/moneyContext'
import {
  CATALOG_SECTION_ID,
  STOCK_ENTRY_NEW,
  VARIETIES,
  VARIETY_PRICE_NEW,
  pathTo,
  withdrawalNewFor,
} from '../../routes'
import type { Variety } from '../Variedades'
import type { PriceRow } from './PriceRows'
import CatalogAttributesForm from './CatalogAttributesForm'
import RenameForm from './RenameForm'
import ThresholdForm from './ThresholdForm'
import { ProductStateBlock, ProductStateBlockLoading, type ProductState } from './ProductStateBlock'
import VarietyCatalogSection from './VarietyCatalogSection'
import { readForm, useOpenForm } from './varietyForms'
import VarietyRemoval from './VarietyRemoval'
import VarietyPricesSection from './VarietyPricesSection'
import TodayPricesCard from './TodayPricesCard'
import PhotoSection from './PhotoSection'
import { todayPriceRows } from './todayPriceRows'
import VarietyStockSection from './VarietyStockSection'
import { useBackParent } from '../../shell/useBackParent'
import { useViewport } from '../../shell/useViewport'
import VarietyThresholdSection from './VarietyThresholdSection'
import { useRestore } from './useRestore'
import { COMMON_TEXT } from '../../copy/common'
import { VARIETIES_TEXT } from '../../copy/varieties'
import { DISCARD_DETAIL } from '../../copy/onboarding'
import ContentArea from '../../components/ContentArea'

function Card({ children }: { children: React.ReactNode }) {
  return (
    <ContentArea as="main" className="pantalla">
      <div className="cuerpo">{children}</div>
    </ContentArea>
  )
}

/** The guard of a page drawn behind the price modal: a router supports one blocker at a
 * time and the modal's host holds it, so this page asks for none. It is inert anyway. */
const UNBLOCKED: LeaveGuard = {
  blocker: { state: 'unblocked', proceed: undefined, reset: undefined, location: undefined },
  disarm: () => undefined,
}
function useNoGuard(): LeaveGuard {
  return UNBLOCKED
}

export default function VarietyPage({ varietyId }: { varietyId: number }) {
  // Keyed by the Product: no state of one Product's page reaches another's.
  return <VarietyPageView key={varietyId} varietyId={varietyId} useGuard={useLeaveGuard} publishRecord />
}

/** The page drawn behind the price modal (`VarietiesLayout`), with no leave guard of its own. */
export function VarietyPageBehind({ varietyId }: { varietyId: number }) {
  return <VarietyPageView key={varietyId} varietyId={varietyId} useGuard={useNoGuard} publishRecord={false} />
}

function VarietyPageView({
  varietyId,
  useGuard,
  publishRecord,
}: {
  varietyId: number
  useGuard: (dirty: boolean) => LeaveGuard
  /** The routed page tells the shell's arrow about its variety; the copy behind the modal has no arrow. */
  publishRecord: boolean
}) {
  const id = String(varietyId)
  const titleId = useId()
  const me = useOutletContext<Me>()
  const location = useLocation()
  const navigate = useNavigate()
  const flash = useFlash()
  const computer = useViewport() === 'computer'
  const openForm = useOpenForm()
  const money = useMoney()
  const { t } = useTranslation()
  const [dirty, setDirty] = useState(false)
  const [gone, setGone] = useState(false)
  const { blocker, disarm } = useGuard(dirty)
  const onDirtyChange = useCallback((value: boolean) => setDirty(value), [])

  const varietyQuery = useQuery({ queryKey: keys.variety(id), queryFn: () => get<VarietyDetail & Variety>(`/api/products/${id}`) })
  const pricesQuery = useQuery({
    queryKey: keys.varietyPrices(id),
    queryFn: () => get<PriceRow[]>(`/api/products/${id}/prices`),
  })
  // The Bulk switch the card follows; a failed read counts as off, as it does for `PriceRows`.
  // Only the first read is waited for: a query that failed goes back to pending whenever another
  // observer (`PriceRows`) mounts and retries it, and that must not flip the page back to Loading.
  const settingsQuery = useQuery(pricingSettingsQueryOptions())
  const archived = varietyQuery.data?.archived === true
  useBackParent('variety', !publishRecord || varietyQuery.data === undefined ? undefined : archived ? { parent: 'varieties-archived' } : { title: COMMON_TEXT.varieties })
  const liveStockQuery = useQuery({ queryKey: keys.stock(), queryFn: readStock })
  const archivedStockQuery = useQuery({
    queryKey: keys.archivedStock(),
    queryFn: readArchivedStock,
    enabled: archived,
  })
  const stockQuery = archived ? archivedStockQuery : liveStockQuery
  const movementsQuery = useQuery({ queryKey: keys.stockMovements(id), queryFn: () => readMovements(id) })
  const { restoreFromPage, sending: restoring, notice: restoreNotice } = useRestore()
  const catalogQuery = useQuery({
    ...catalogQueryOptions(),
    select: (catalog) => catalog.products.find((row) => row.product_id === varietyId) ?? null,
  })

  const archivedCatalogQuery = useQuery({ ...archivedCatalogQueryOptions(), enabled: archived })
  const archivedAttributes = archivedCatalogQuery.data?.find((attributes) => attributes.product_id === varietyId) ?? null

  const catalogRow = catalogQuery.data ?? null
  const ready = varietyQuery.data !== undefined && pricesQuery.data !== undefined && stockQuery.data !== undefined
  const anchored = ready && catalogRow !== null
  useEffect(() => {
    if (!anchored || location.hash !== `#${CATALOG_SECTION_ID}`) return
    document.getElementById(CATALOG_SECTION_ID)?.scrollIntoView()
  }, [anchored, location.hash])

  // A movements answer the front cannot read is refused whole, like a Stock answer: no row dropped, none in a guessed Unit.
  // One that is not even JSON says nothing about its figures, and leaves the page up.
  const unreadableMovements =
    movementsQuery.error instanceof UnreadableAnswer && !(movementsQuery.error instanceof UnparseableAnswer)
      ? movementsQuery.error
      : null
  const failure = varietyQuery.error ?? pricesQuery.error ?? stockQuery.error ?? unreadableMovements
  if (gone || (failure instanceof ApiError && isGone(failure.code))) {
    return <GoneScreen label={COMMON_TEXT.varieties} to={VARIETIES} />
  }
  if (failure !== null) {
    return <Card>{failure instanceof NetworkError ? <SinConexion /> : <ErrorGenerico />}</Card>
  }
  if (
    varietyQuery.data === undefined ||
    pricesQuery.data === undefined ||
    stockQuery.data === undefined ||
    (settingsQuery.isPending && settingsQuery.errorUpdateCount === 0)
  ) {
    return (
      <Card>
        <Loading />
      </Card>
    )
  }

  const variety = varietyQuery.data
  const stock = stockQuery.data
  const row = stock.products.find((candidate) => candidate.product_id === varietyId)
  const thresholdUnit = row === undefined ? null : unitOf(row)
  const form = readForm(location.state)

  // The block is built only once the catalog source of this kind has settled: an unknown is
  // `hidden: null`, never "not shown".
  const source = archived ? archivedCatalogQuery : catalogQuery
  const sourceError: Error | null = source.isError ? source.error : null
  let stateBlock: ReactNode = null
  if (row !== undefined) {
    if (source.isPending) {
      stateBlock = <ProductStateBlockLoading labelledBy={titleId} />
    } else {
      const shown = archived ? archivedAttributes?.shown : catalogRow?.shown
      const hidden = sourceError !== null || shown === undefined ? null : !shown
      const state: ProductState = archived
        ? {
            kind: 'archived',
            quantity: row.quantity,
            unit: row.unit,
            productUnit: variety.unit,
            price: variety.current_price,
            hidden,
          }
        : {
            kind: 'active',
            quantity: row.quantity,
            unit: row.unit,
            productUnit: variety.unit,
            status: row.status,
            daysLeft: row.days_left,
            price: variety.current_price,
            hidden,
          }
      stateBlock = <ProductStateBlock labelledBy={titleId} state={state} />
    }
  }

  function leaveForm(): void {
    void navigate(-1)
  }

  function onFormGone(): void {
    disarm()
    setGone(true)
  }

  function onSaved(saved: SuccessToast): void {
    disarm()
    flash.armAfterLeaving(saved)
    leaveForm()
  }

  const leaveConfirm = blocker.state === 'blocked' && (
    <LeaveConfirm
      blocker={blocker}
      question={COMMON_TEXT.discardTheChange}
      detail={DISCARD_DETAIL}
      keepLabel={COMMON_TEXT.noKeepTyping}
      discardLabel={COMMON_TEXT.yesDiscard}
    />
  )

  let open: { label: string; node: ReactNode } | null = null
  if (!archived && form === 'rename') {
    open = {
      label: t('products:edit.title'),
      node: (
        <RenameForm
          variety={variety}
          hasPrices={pricesQuery.data.length > 0}
          onDone={onSaved}
          onCancel={leaveForm}
          onDirtyChange={onDirtyChange}
          onGone={onFormGone}
        />
      ),
    }
  } else if (!archived && form === 'threshold' && row !== undefined && thresholdUnit !== null) {
    open = {
      label: VARIETIES_TEXT.avisoDeStockBajo,
      node: (
        <ThresholdForm
          varietyId={varietyId}
          threshold={row.threshold}
          unit={thresholdUnit}
          onDone={onSaved}
          onCancel={leaveForm}
          onDirtyChange={onDirtyChange}
          onGone={onFormGone}
        />
      ),
    }
  } else if (!archived && form === 'catalog' && catalogRow !== null) {
    open = {
      label: VARIETIES_TEXT.enElCatalogo,
      node: (
        <CatalogAttributesForm
          row={catalogRow}
          onDone={onSaved}
          onCancel={leaveForm}
          onDirtyChange={onDirtyChange}
          onGone={onFormGone}
        />
      ),
    }
  }
  const formSheet = open !== null && (
    <Sheet
      computer={computer}
      computerClass="variety-form"
      computerBodyClass="variety-form__body"
      computerDialog={false}
      frameTag="div"
      label={open.label}
      touched={dirty}
      onClose={leaveForm}
      aside={leaveConfirm}
    >
      {open.node}
    </Sheet>
  )

  return (
    <ContentArea as="main" className="pantalla">
      <div className="cuerpo">
        <div className="variedad-encabezado">
          <div className="encabezado-fila">
            <h1 id={titleId} className="encabezado__titulo">{variety.name}</h1>
            {!archived && (
              <Boton
                variant="icon"
                action="edit"
                ariaLabel={t('products:edit.title')}
                className="variedad-editar"
                onClick={() => openForm('rename')}
              />
            )}
          </div>
          {isUnit(variety.unit) && <p className="variedad-unidad">{t('products:page.soldBy', { name: UNIT_TEXT[variety.unit].name() })}</p>}
        </div>
        {stateBlock}

        {formSheet}

        {archived ? (
          <>
            {restoreNotice}
            <div className="variedad-acciones">
              <Boton variant="primary" icon="restaurar" disabled={restoring} onClick={() => void restoreFromPage(varietyId)}>
                {VARIETIES_TEXT.restaurar}
              </Boton>
            </div>
          </>
        ) : (
          <div className="variedad-acciones">
            <BotonLink variant="secondary" icon="agregar" ariaLabel={VARIETIES_TEXT.entrada} to={`${STOCK_ENTRY_NEW}?variety=${varietyId}`}>
              {VARIETIES_TEXT.entrada2}
            </BotonLink>
            <BotonLink variant="secondary" icon="precio" to={pathTo(VARIETY_PRICE_NEW, { id: varietyId })}>
              {COMMON_TEXT.newPrice}
            </BotonLink>
            <BotonLink variant="secondary" icon="salidaStock" to={withdrawalNewFor(varietyId)}>
              {COMMON_TEXT.takeFromStock}
            </BotonLink>
          </div>
        )}

        <TodayPricesCard rows={todayPriceRows(variety.current_price, variety.unit, settingsQuery.data?.is_bulk_pricing === true, money, t)} />

        {/* Not `!== null`: an answer without the field has no photo either. */}
        {typeof variety.photo_version === 'string' && <PhotoSection productId={varietyId} productName={variety.name} version={variety.photo_version} />}

        <VarietyPricesSection
          varietyId={varietyId}
          history={pricesQuery.data}
          currentPriceId={variety.current_price?.id ?? null}
          unit={variety.unit}
          readOnly={archived}
        />
        {archived ? (
          archivedAttributes !== null && <VarietyCatalogSection row={archivedAttributes} readOnly />
        ) : (
          catalogRow !== null && <VarietyCatalogSection row={catalogRow} />
        )}
        <VarietyStockSection stock={stock} movements={movementsQuery.data} varietyId={varietyId} today={me.today} />
        {row !== undefined && (
          <VarietyThresholdSection
            varietyId={varietyId}
            row={row}
            refreshing={stockQuery.isFetching}
            onGone={() => setGone(true)}
            readOnly={archived}
          />
        )}
        {sourceError !== null && (sourceError instanceof NetworkError ? <SinConexion /> : <ErrorGenerico />)}
        {!archived && <VarietyRemoval varietyId={varietyId} removal={variety.removal} stock={row === undefined ? null : { quantity: row.quantity, unit: row.unit }} />}
      </div>
      {open === null && leaveConfirm}
    </ContentArea>
  )
}
