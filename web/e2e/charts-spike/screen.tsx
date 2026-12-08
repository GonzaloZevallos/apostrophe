/**
 * The spike's one screen: a stacked bar in a `ChartBox` from constant fixture data, with HTML
 * labels. The bar's chunk is reached only through `loadCharts()`, so Vite splits it out and
 * the page shows `ChartBox busy` until it arrives. Every word comes from the Copy module.
 */

import { lazy, Suspense } from 'react'
import ChartBox from '../../src/components/charts/ChartBox.tsx'
import { loadCharts } from '../../src/components/charts/load.ts'
import { ANALYSIS_TEXT, COST_OF_GOODS_LABEL, SHORTFALL_LABEL } from '../../src/copy/analysis.ts'
import { SPIKE_PADDING } from './shared.tsx'

type StackedBarComponent = Awaited<ReturnType<typeof loadCharts>>['StackedBar']

interface Row {
  readonly name: string
  readonly amount: number
  readonly share: number
}

const FIXTURE: readonly Row[] = [
  { name: COST_OF_GOODS_LABEL, amount: 600, share: 60 },
  { name: SHORTFALL_LABEL, amount: 300, share: 30 },
  { name: ANALYSIS_TEXT.porVariedad, amount: 100, share: 10 },
]

function Chart({ bar: Bar }: { readonly bar: StackedBarComponent }) {
  return (
    <ChartBox>
      <Bar segments={FIXTURE} />
    </ChartBox>
  )
}

const LoadedChart = lazy(async () => {
  const { StackedBar } = await loadCharts()
  return { default: () => <Chart bar={StackedBar} /> }
})

export default function Screen() {
  return (
    <main style={{ padding: SPIKE_PADDING }}>
      <h1 className="titulo" style={{ margin: 0, paddingBlockEnd: SPIKE_PADDING }}>
        {ANALYSIS_TEXT.porVariedad}
      </h1>
      <Suspense fallback={<ChartBox busy />}>
        <LoadedChart />
      </Suspense>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {FIXTURE.map((row) => (
          <li key={row.name} className="rotulo" style={{ paddingBlock: '8px' }}>
            {row.name} {row.amount} {row.share}%
          </li>
        ))}
      </ul>
      <p className="pie" style={{ margin: 0 }}>
        {ANALYSIS_TEXT.delMes}
      </p>
    </main>
  )
}
