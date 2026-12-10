/**
 * The body of the new phone Today (GH-497, behind the flag in `HomeLayout`): the one content area, drawn
 * under the header, holding a 2-column grid. It is empty in this part. A card goes in a
 * `TodayGridItem`, which holds the only layout the card needs (spanning both columns when
 * `wide`), so the card itself carries no layout code and the widget engine (issue 327) can replace it.
 */

import type { ReactNode } from 'react'
import ContentArea from '../../../components/ContentArea'
import './today.css'

export function TodayGrid({ children }: { children?: ReactNode }) {
  return (
    <ContentArea as="main" className="pantalla">
      <div className="cuerpo cuerpo--bajo-cabecera">
        <div className="today-grid">{children}</div>
      </div>
    </ContentArea>
  )
}

export function TodayGridItem({ wide = false, children }: { wide?: boolean; children?: ReactNode }) {
  return <div className={wide ? 'today-grid__item today-grid__item--wide' : 'today-grid__item'}>{children}</div>
}
