/**
 * The "Photo" section of a Product's page (product-photo.md), for the active and the archived page
 * alike: view only. Presentational: it runs no query and holds no state. `VarietyPage` mounts it
 * only for a Product with a photo. The area is keyed by the version, so what happened to one
 * photo is never carried to the next.
 */

import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import PhotoArea from './PhotoArea'

export default function PhotoSection({ productId, productName, version }: { productId: number; productName: string; version: string }) {
  const { t } = useTranslation()
  const titleId = useId()
  return (
    <section className="seccion-variedad" aria-labelledby={titleId}>
      <div className="seccion-variedad__cabecera">
        <h2 id={titleId} className="seccion-variedad__titulo">
          {t('products:photo.title')}
        </h2>
      </div>
      <PhotoArea key={version} src={`/api/products/${productId}/photo/${version}`} alt={t('products:photo.name', { product: productName })} />
    </section>
  )
}
