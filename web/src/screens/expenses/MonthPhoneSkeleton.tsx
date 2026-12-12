/**
 * `MonthPhoneSkeleton`: Expenses' loading state below 900 px, shaped like what replaces it: one
 * shape as tall as the summary card and four as tall as a latest-expenses row. The heights are the
 * two custom properties the real card and `.fila-gasto` use for their `min-height`, so the swap
 * shifts the content as little as the rows' own content allows. The one announced state is
 * `LoadingAnuncio`; the shapes are `aria-hidden`, with no role, no digit, no symbol and no word.
 */

import { LoadingAnuncio } from '../../components/Loading'

const ROWS = [0, 1, 2, 3]

export default function MonthPhoneSkeleton() {
  return (
    <div className="gastos__esqueleto">
      <LoadingAnuncio />
      <span aria-hidden="true" className="gastos__esqueleto-tarjeta" />
      {ROWS.map((row) => (
        <span key={row} aria-hidden="true" className="gastos__esqueleto-fila" />
      ))}
    </div>
  )
}
