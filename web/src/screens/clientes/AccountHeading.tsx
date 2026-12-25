/**
 * The heading line of a Customer's account, and the message of a failed read beside it. It knows
 * nothing about queries: the caller says which failure, if any. The message is a sibling of the
 * `h2`, so the heading's name stays "Account" and the message is announced on its own.
 * The line is a `header`, not a `div`: the section's first `div` is its newest movement.
 */

import { useTranslation } from 'react-i18next'
import Icono from '../../components/Icono'
import { CUSTOMERS_TEXT } from '../../copy/customers'

export default function AccountHeading({ live, failure }: { live: boolean; failure?: 'offline' | 'generic' }) {
  const { t } = useTranslation()
  if (!live) {
    return (
      <header className="cuenta-cliente__linea">
        <span className="rotulo">{CUSTOMERS_TEXT.accountHeading}</span>
      </header>
    )
  }
  return (
    <header className="cuenta-cliente__linea">
      <h2 id="cuenta-cliente-titulo" className="rotulo">
        {failure === undefined ? CUSTOMERS_TEXT.accountHeading : t('customers:account.title')}
      </h2>
      {failure !== undefined && (
        <div className="cuenta-cliente__aviso" role={failure === 'offline' ? 'status' : 'alert'}>
          <span className="aviso-ambar__icono">
            <Icono nombre="atencion" />
          </span>
          {failure === 'offline' ? (
            <span className="cuenta-cliente__frase">{t('common:offline')}</span>
          ) : (
            <>
              <span className="cuenta-cliente__frase cuenta-cliente__frase--larga">{t('common:genericError')}</span>
              <span className="cuenta-cliente__frase cuenta-cliente__frase--corta">{t('common:genericErrorShort')}</span>
            </>
          )}
        </div>
      )}
    </header>
  )
}
