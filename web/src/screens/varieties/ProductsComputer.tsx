/**
 * The Products computer layout (`VariedadesCompu.dc.html`): the title and the shared body.
 */

import { useTranslation } from 'react-i18next'
import BotonLink from '../../components/BotonLink'
import ContentArea from '../../components/ContentArea'
import { VARIETY_NEW } from '../../routes'
import ProductsBody, { type ProductsView } from './ProductsBody'
import { publishGated } from './showsData'

export default function ProductsComputer({ view }: { view: ProductsView }) {
  const { t } = useTranslation()
  return (
    <ContentArea as="main" className="pantalla variedades">
      <div className="cuerpo">
        <h1 className="encabezado__titulo">{t('common:varieties')}</h1>
        <ProductsBody
          view={publishGated(view)}
          newProduct={
            <span className="variedades__nueva">
              <BotonLink to={VARIETY_NEW} variant="secondary" icon="agregar">
                {t('common:newVariety')}
              </BotonLink>
            </span>
          }
        />
      </div>
    </ContentArea>
  )
}
