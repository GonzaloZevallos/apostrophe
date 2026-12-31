/**
 * The area a Product's photo is shown in, whole and of one fixed size in every state (`app.css`).
 * While it loads there is no text; if it fails, the image gives way to the Attention icon and the
 * sentence, so no broken image or alt text is painted.
 */

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Icono from '../../components/Icono'

export default function PhotoArea({ src, alt }: { src: string; alt: string }) {
  const { t } = useTranslation()
  const [failed, setFailed] = useState(false)
  return (
    <div className="photo-area">
      {failed ? (
        <p className="photo-area__failed">
          <Icono nombre="atencion" />
          {t('products:photo.loadFailed')}
        </p>
      ) : (
        <img className="photo-area__image" src={src} alt={alt} onError={() => setFailed(true)} />
      )}
    </div>
  )
}
