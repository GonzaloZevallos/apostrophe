/**
 * One customer's row in Clientes, the same in "Te deben", in everyone A–Z and in search
 * results (`customers.md`, "On screen (Clientes)"). What it says about money comes from the
 * `standing` the API answered, never from comparing a balance here: a customer who owes shows
 * the amount in amber with "owes you since dd/mm" under it and "Cobrar" (accessible name
 * "Cobrar a <name>") to Registrar cobro; one in credit shows "A favor $ X" in the neutral
 * treatment; a settled one shows nothing about money. The rest of the row opens the card. A row
 * that does not owe ends in a chevron. The avatar is decorative, its letters are the name's
 * initials.
 *
 * Where "Cobrar" sits depends on the viewport: beside the row as a button on a computer, and
 * behind a slide on a phone, where a debtor's row is a `SlidingRow` (`sliding-row.md`): a short
 * slide reveals Collect, and a slide released past the row's point opens Record payment as a tap
 * on it does, recording nothing. On a phone a row that does not owe is marked, so a tap on it
 * while another row is open only closes that one.
 */

import { CUSTOMER, paymentLink, pathTo } from '../../routes'
import BotonLink from '../../components/BotonLink'
import Avatar from '../../components/Avatar'
import Icono from '../../components/Icono'
import PaneRowLink from '../../components/PaneRowLink'
import SlidingRow, { LIST_ROW_ATTRIBUTE } from '../../components/SlidingRow'
import type { Standing } from '../../api/payments'
import { formatDateShort } from '../../format/dates'
import { useMoney } from '../../format/moneyContext'
import { useViewport } from '../../shell/useViewport'
import { COMMON_TEXT } from '../../copy/common'
import { CUSTOMERS_TEXT } from '../../copy/customers'

interface Props {
  id: number
  name: string
  /** The number as the API grouped it (`phone_display`). A Te deben row passes none: it shows no number or VIP mark, although `GET /payments/debtors` now carries `customer.phone` and `customer_type_id`. */
  phoneDisplay?: string | null
  /** Whether to show the VIP mark: the customer is VIP and Clientes VIP is on. */
  vip?: boolean
  balance: number
  owingSince: string | null
  standing: Standing
}

/** The avatar, the name over the number, and the money the row says (nothing for a settled customer). */
function FilaContenido({ name, phoneDisplay, vip, balance, owingSince, standing }: Required<Omit<Props, 'id'>>) {
  const money = useMoney()
  return (
    <>
      <Avatar name={name} />
      <span className="lista-clientes__datos">
        <span className="lista-clientes__nombre">
          <span className="lista-clientes__nombre-texto">{name}</span>
          {vip && <span className="vip-insignia">{COMMON_TEXT.vip}</span>}
        </span>
        {phoneDisplay !== null && <span className="lista-clientes__telefono">{phoneDisplay}</span>}
      </span>
      {standing === 'owes' && owingSince !== null && (
        <span className="lista-clientes__balance">
          <span className="monto-deuda cifra-n">{money.money(balance)}</span>
          <span className="monto-deuda">{CUSTOMERS_TEXT.owesYouSince}{formatDateShort(owingSince)}</span>
        </span>
      )}
      {standing === 'credit' && <span className="monto-credito cifra-n">{CUSTOMERS_TEXT.credit}{money.magnitude(balance)}</span>}
    </>
  )
}

export default function ClienteFila({ id, name, phoneDisplay = null, vip = false, balance, owingSince, standing }: Props) {
  const computer = useViewport() === 'computer'
  const contenido = { name, phoneDisplay, vip, balance, owingSince, standing }

  if (standing === 'owes') {
    const card = (
      <PaneRowLink
        to={pathTo(CUSTOMER, { id })}
        replace={computer}
        className="lista-clientes__fila"
        activeClassName="lista-clientes__fila"
      >
        <FilaContenido {...contenido} />
      </PaneRowLink>
    )
    const collect = { ...paymentLink(id, 'customers'), icon: 'cobro', ariaLabel: COMMON_TEXT.collectFrom(name) } as const
    return (
      <div className="lista-clientes__item lista-clientes__item--debe">
        {computer ? (
          <>
            {card}
            <BotonLink {...collect}>{COMMON_TEXT.collect}</BotonLink>
          </>
        ) : (
          <SlidingRow
            fullSlide
            actions={[
              // The class is written out, not imported: the control scan reads only literals.
              <BotonLink key="collect" {...collect} className="sliding-row__action">
                {COMMON_TEXT.collect}
              </BotonLink>,
            ]}
          >
            {card}
          </SlidingRow>
        )}
      </div>
    )
  }

  return (
    <div className="lista-clientes__item" {...(computer ? {} : { [LIST_ROW_ATTRIBUTE]: '' })}>
      <PaneRowLink
        to={pathTo(CUSTOMER, { id })}
        replace={computer}
        className="lista-clientes__fila"
        activeClassName="lista-clientes__fila"
      >
        <FilaContenido {...contenido} />
        <Icono nombre="chevron" />
      </PaneRowLink>
    </div>
  )
}
