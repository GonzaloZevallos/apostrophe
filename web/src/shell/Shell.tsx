/**
 * The bottom bar on the phone, the side rail on a computer (`componentes.ts`'s `Destino`);
 * CSS alone switches between them (`styles/app.css`). Only destinations that exist show.
 * The bar is Inicio, Ventas, Clientes and Variedades; the rail is "+ Nueva venta", the
 * same first four, a divider, Gastos and Análisis, and a gear link to Configuración at the
 * bottom (on the phone a header avatar opens it).
 *
 * Everything the shell decides comes from the leaf route's registry entry (`routes.ts`),
 * found through the route's `handle.screen`: `chromeOf` (`chrome.ts`) turns it into the
 * chrome (a root shows the bar and "+ Nueva venta", a card those two and a "‹ parent" arrow, a
 * form neither; the rail goes only for a registry `modalOnComputer`), and
 * `placeOf(id, viewport)` says which entry each surface marks. Never the pathname, never
 * history, so a reload or a saved link marks the same entry. At most one entry per surface
 * carries `aria-current="page"`, and it is also bold and drawn filled and underlined (or, on
 * the rail, with its accent rule): never color alone. The bar marks with `placeOf(id,
 * 'phone').bar`, the rail with `placeOf(id, 'computer').rail`, since both are in the DOM and
 * CSS picks one.
 *
 * `useOutletContext` passes `me` on to whatever the active route renders, so none of them
 * has to re-run `GET /auth/me`.
 */

import { Fragment, useCallback, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, Outlet, useOutletContext, type LinkProps } from 'react-router'
import { actionableFirstRun, firstRunQuery } from '../api/firstRun'
import type { Me } from '../api/me'
import Icono, { type NombreIcono } from '../components/Icono'
import InAppLink from '../components/InAppLink'
import {
  ANALYSIS,
  EXPENSES,
  HOME,
  placeOf,
  SALE_NEW,
  SALES,
  CUSTOMERS,
  SETTINGS,
  VARIETIES,
  type BarPlace,
  type RailPlace,
} from '../routes'
import BrandMark from '../components/BrandMark'
import BotonLink from '../components/BotonLink'
import { NUEVA_VENTA_ESCRITORIO_CLASS } from '../components/botonVisual'
import BackArrow from './BackArrow'
import { OfflineBanner } from './offlineBannerSlot'
import { useClaimOfflineBannerSlot } from './useOfflineBannerSlot'
import { NO_PRICE_HINT } from '../copy/sales'
import { describeNewSale } from '../copy/readers/newSaleDescription'
import { OTHER_RECORDS } from '../sales/otherRecords'
import { ProductsSearchProvider } from '../screens/varieties/productsSearch'
import { chromeOf } from './chrome'
import { BackParentContext, type BackParentSlot, type BackParentStore } from './useBackParent'
import { useProductsTabClick } from './productsTabClick'
import { useLeafScreen } from './useLeafScreen'
import { useViewport } from './useViewport'
import { useVisualViewport } from '../components/useVisualViewport'
import type { CopyKey } from '../i18n/resources.generated'

/** A destination's word is a key of the common namespace, resolved on every render. */
type CommonKey = Extract<CopyKey, `common:${string}`>

type Placement = 'bar' | 'rail' | 'both'

/** `main` entries sit above the rail's divider with their icon, `secondary` ones below it. */
type Group = 'main' | 'secondary'

interface Item {
  to: string
  labelKey: CommonKey
  /** The bar's glyph; the rail draws one only above its divider (`GastosCompu.dc.html`). */
  icono?: NombreIcono
  placement: Placement
  group: Group
  /** The place a screen's registry entry names when this entry is the one to mark. */
  place: RailPlace
}

const NAV_ITEMS: Item[] = [
  { to: HOME, labelKey: 'common:home', icono: 'inicio', placement: 'both', group: 'main', place: 'home' },
  { to: SALES, labelKey: 'common:sales', icono: 'ventas', placement: 'both', group: 'main', place: 'sales' },
  {
    to: CUSTOMERS,
    labelKey: 'common:customers',
    icono: 'clientes',
    placement: 'both',
    group: 'main',
    place: 'customers',
  },
  {
    to: VARIETIES,
    labelKey: 'common:varieties',
    icono: 'variedades',
    placement: 'both',
    group: 'main',
    place: 'varieties',
  },
  { to: EXPENSES, labelKey: 'common:expenses', icono: 'gastos', placement: 'rail', group: 'secondary', place: 'expenses' },
  { to: ANALYSIS, labelKey: 'common:analysis', icono: 'analisis', placement: 'rail', group: 'secondary', place: 'analysis' },
]

/** The rail's gear: Configuración, below the rail's items and not one of them. */
const SETTINGS_ITEM: Item = {
  to: SETTINGS,
  labelKey: 'common:settings',
  icono: 'ajustes',
  placement: 'rail',
  group: 'secondary',
  place: 'settings',
}

const BAR_ITEMS = NAV_ITEMS.filter((item) => item.placement !== 'rail')
const RAIL_ITEMS = NAV_ITEMS.filter((item) => item.placement !== 'bar')

function railClassName(item: Item, active: boolean): string {
  const base =
    item.group === 'secondary'
      ? 'riel-lateral__item riel-lateral__item--secundario'
      : 'riel-lateral__item'
  return active ? `${base} riel-lateral__item--activo` : base
}

/** The bar's five slots, in order: a tab, or the round + that starts a sale between the second
 * tab and the third. The + is never a tab, so it is never marked and `BAR_ITEMS` stays four. */
type BarSlot = { kind: 'tab'; item: Item } | { kind: 'newSale' }

const BAR_TABS_BEFORE_PLUS = 2

const BAR_SLOTS: BarSlot[] = [
  ...BAR_ITEMS.slice(0, BAR_TABS_BEFORE_PLUS).map((item): BarSlot => ({ kind: 'tab', item })),
  { kind: 'newSale' },
  ...BAR_ITEMS.slice(BAR_TABS_BEFORE_PLUS).map((item): BarSlot => ({ kind: 'tab', item })),
]

/** The Products entry: a `Link` whose tap carries the Products tab nonce (`productsTabClick.ts`). */
function ProductsTabLink({ to, ...props }: Omit<LinkProps, 'to' | 'onClick'> & { to: string }) {
  const onClick = useProductsTabClick(to)
  return <Link {...props} to={to} onClick={onClick} />
}

/** One bottom-bar entry; `active` is the registry's mark, not a path comparison. The label is
 * also the `data-label` of its span: CSS draws it again, hidden, at the active weight, so the
 * tab is as wide inactive as active without a second text node. */
function BarItem({ item, active }: { item: Item; active: boolean }) {
  const { t } = useTranslation()
  const label = t(item.labelKey)
  const tabClass = active ? 'bar-inferior__item bar-inferior__item--activo' : 'bar-inferior__item'
  const content = (
    <>
      {item.icono !== undefined && <Icono nombre={item.icono} />}
      <span data-label={label}>{label}</span>
    </>
  )
  return item.place === 'varieties' ? (
    <ProductsTabLink to={item.to} aria-current={active ? 'page' : undefined} className={tabClass}>
      {content}
    </ProductsTabLink>
  ) : (
    <Link to={item.to} aria-current={active ? 'page' : undefined} className={tabClass}>
      {content}
    </Link>
  )
}

const PLUS_DESCRIPTION_ID = 'bar-mas-descripcion'

/** The bar's +: a link to a blank New sale, never a tab, so never marked. It draws an icon and no
 * text; its name is `common:newSaleFabName` and its description, when there is one, is a hidden
 * element `aria-describedby` points to (`describeNewSale(OTHER_RECORDS)`). */
function BarPlus() {
  const { t } = useTranslation()
  const description = describeNewSale(OTHER_RECORDS)
  return (
    <>
      <BotonLink
        to={SALE_NEW}
        icon="agregar"
        className="bar-inferior__mas"
        ariaLabel={t('common:newSaleFabName')}
        ariaHasPopup="dialog"
        ariaDescribedBy={description === null ? undefined : PLUS_DESCRIPTION_ID}
      >
        {null}
      </BotonLink>
      {description !== null && (
        <span className="bar-inferior__mas-descripcion" id={PLUS_DESCRIPTION_ID}>
          {description}
        </span>
      )}
    </>
  )
}

/** One slot of the bar. */
function BarSlotView({ slot, barPlace }: { slot: BarSlot; barPlace: BarPlace }) {
  switch (slot.kind) {
    case 'tab':
      return <BarItem item={slot.item} active={barPlace === slot.item.place} />
    case 'newSale':
      return <BarPlus />
  }
}

/** The one slot a card's `useBackParent` writes and `BackArrow` reads (`BackTitledScreen`). */
function useBackParentStore(): BackParentStore {
  const [slot, setSlot] = useState<BackParentSlot>()
  const write = useCallback((next: BackParentSlot) => setSlot(next), [])
  const clearIf = useCallback(
    (own: Pick<BackParentSlot, 'screen' | 'param'>) =>
      setSlot((now) => (now !== undefined && now.screen === own.screen && now.param === own.param ? undefined : now)),
    [],
  )
  return useMemo(() => ({ slot, write, clearIf }), [slot, write, clearIf])
}

const RAIL_MISSING_ID = 'nueva-venta-falta-riel'

/** Whether `GET /first-run` says the checklist shows with its priced-variety step not done.
 * Asked only where the computer's rail "+ Nueva venta" is drawn; the phone's bar and its + read nothing
 * from it. While pending or failed it is `false`, so the button draws normally. The shell decides
 * nothing: it shows the server's answer. */
function useRailMissingPrice(enabled: boolean): boolean {
  const data = actionableFirstRun(useQuery({ ...firstRunQuery, enabled }))
  return (
    data?.kind === 'checklist' &&
    data.checklist.some((step) => step.step === 'priced_variety' && !step.done)
  )
}

export default function Shell() {
  const { t } = useTranslation()
  const me = useOutletContext<Me>()
  const leaf = useLeafScreen()
  const barPlace = placeOf(leaf.id, 'phone').bar
  const railPlace = placeOf(leaf.id, 'computer').rail
  useClaimOfflineBannerSlot()
  const viewport = useViewport()
  const chrome = chromeOf(leaf, viewport)
  const backParent = useBackParentStore()
  const layoutRef = useRef<HTMLDivElement>(null)
  // The shell hides its bar and button while a text keyboard is up (ADR-0028); it pins nothing.
  useVisualViewport(layoutRef, { fixedForm: false })
  const missing = useRailMissingPrice(viewport === 'computer' && chrome.railNuevaVenta)
  const railDescribedBy = missing ? RAIL_MISSING_ID : undefined

  return (
    <BackParentContext.Provider value={backParent}>
    <div className="disposicion" ref={layoutRef}>
      {chrome.rail && (
        <nav className="riel-lateral" aria-label={t('shell:navigation')} data-menu>
          <BrandMark />
          {chrome.railNuevaVenta && (
            <>
              <BotonLink
                to={SALE_NEW}
                icon="agregar"
                className={NUEVA_VENTA_ESCRITORIO_CLASS}
                ariaDescribedBy={railDescribedBy}
              >
                {t('common:newSale')}
              </BotonLink>
              {missing && (
                <span className="nueva-venta__falta nueva-venta__falta--escritorio" id={RAIL_MISSING_ID}>
                  {NO_PRICE_HINT}
                </span>
              )}
            </>
          )}
          {RAIL_ITEMS.map((item, index) => {
            const active = railPlace === item.place
            const content = (
              <>
                {item.icono !== undefined && <Icono nombre={item.icono} />}
                {t(item.labelKey)}
              </>
            )
            return (
              <Fragment key={item.to}>
                {index > 0 && RAIL_ITEMS[index - 1]?.group !== item.group && (
                  <div role="separator" className="riel-lateral__divisor" />
                )}
                {item.place === 'varieties' ? (
                  <ProductsTabLink
                    to={item.to}
                    aria-current={active ? 'page' : undefined}
                    className={railClassName(item, active)}
                  >
                    {content}
                  </ProductsTabLink>
                ) : (
                  <Link to={item.to} aria-current={active ? 'page' : undefined} className={railClassName(item, active)}>
                    {content}
                  </Link>
                )}
              </Fragment>
            )
          })}
          <InAppLink
            to={SETTINGS_ITEM.to}
            aria-current={railPlace === SETTINGS_ITEM.place ? 'page' : undefined}
            className={
              railPlace === SETTINGS_ITEM.place
                ? 'riel-lateral__ajustes riel-lateral__ajustes--activo'
                : 'riel-lateral__ajustes'
            }
          >
            <span className="riel-lateral__ajustes-fila">
              {SETTINGS_ITEM.icono !== undefined && <Icono nombre={SETTINGS_ITEM.icono} />}
              {t(SETTINGS_ITEM.labelKey)}
            </span>
          </InAppLink>
        </nav>
      )}
      <div className={chrome.bar ? 'columna-principal' : 'columna-principal columna-principal--sin-bar'}>
          {viewport === 'computer' && <OfflineBanner />}
          {chrome.backArrow && <BackArrow id={leaf.id} />}
          <ProductsSearchProvider>
            <Outlet context={me} />
          </ProductsSearchProvider>
          {chrome.bar && (
            <nav className="bar-inferior" aria-label={t('shell:navigation')} data-menu>
              {BAR_SLOTS.map((slot) => (
                <BarSlotView key={slot.kind === 'tab' ? slot.item.to : slot.kind} slot={slot} barPlace={barPlace} />
              ))}
            </nav>
          )}
      </div>
    </div>
    </BackParentContext.Provider>
  )
}
