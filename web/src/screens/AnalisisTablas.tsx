/**
 * The computer's three tables (variety, week, month) and the cost sub-row under each week
 * and month (`AnalisisCompu.dc.html`). Rendered only at computer width, chosen once by
 * `useViewport()` in `AnalisisContenido`; the phone renders cards instead.
 */

import { Fragment, type ReactNode } from "react";
import type { AnalysisView } from "../api/analysis";
import { formatDateShort, formatMonthLong } from "../format/dates";
import { formatGrams } from "../format/money";
import { useMoney } from "../format/moneyContext";
import { ANALYSIS_TEXT } from "../copy/analysis";
import { COMMON_TEXT } from "../copy/common";
import { SoldQuantity } from "../results/SoldQuantity";
import { BEST_WEEK_TABLE_MARK } from "./analisis/marks";
import AmountRow from "./analisis/AmountRow";
import {
  isAmountFigure,
  type PeriodFigure,
  type PeriodFigureKind,
  periodFigures,
  withNoSales,
} from "./analisisCards";
import { productPendingMark } from "./analisis/pendingSuffix";
import NoBestWeekLine from "./analisis/NoBestWeekLine";

/** The week and month tables' figure columns after the Period one, in the order of the row
 * (`AnalisisCompu.dc.html`). Every cell is the `periodFigures` entry of its kind: the table
 * only lays the figures out. */
const PERIOD_COLUMNS: readonly { kind: PeriodFigureKind; header: string }[] = [
  { kind: "averageSale", header: ANALYSIS_TEXT.ventaPromedio },
  { kind: "sold", header: ANALYSIS_TEXT.vendido },
  { kind: "gifted", header: ANALYSIS_TEXT.regalaste },
  { kind: "expenses", header: COMMON_TEXT.expenses },
  { kind: "purchases", header: ANALYSIS_TEXT.compras },
  { kind: "profit", header: COMMON_TEXT.profit },
  { kind: "cash", header: COMMON_TEXT.cash },
];

const COST_KINDS: readonly PeriodFigureKind[] = [
  "costOfGoods",
  "shortfall",
  "withdrawal",
];

/** The Sales column, which comes first after the Period one and is the card's headline. */
const SALES_HEADER = COMMON_TEXT.sales;

function PeriodHeaders({ periodHeader }: { periodHeader: string }) {
  return (
    <tr>
      <th className="analisis__celda-periodo">{periodHeader}</th>
      <th className="analisis__num">{SALES_HEADER}</th>
      {PERIOD_COLUMNS.map((column) => (
        <th key={column.kind} className="analisis__num">
          {column.header}
        </th>
      ))}
    </tr>
  );
}

/** One figure cell: the amount, or the "No sales" words, then the pending marker. */
function FigureCell({
  figure,
  children,
}: {
  figure: PeriodFigure | undefined;
  children?: ReactNode;
}) {
  if (figure?.kind === "sold") {
    return (
      <td className="analisis__num cifra-n">
        <SoldQuantity
          sold={figure.sold}
          zero="collapsed"
          amountClassName="cifra-n"
        />
        {children}
      </td>
    );
  }
  return (
    <td className="analisis__num cifra-n">
      {figure?.parts.amount}
      {figure?.parts.none}
      {figure?.parts.marker}
      {children}
    </td>
  );
}

/** The Sales cell and every figure cell of a week or month row. */
function PeriodCells({
  sales,
  figures,
  best = false,
}: {
  sales: string;
  figures: PeriodFigure[];
  best?: boolean;
}) {
  return (
    <>
      <td className="analisis__num cifra-n">{sales}</td>
      {PERIOD_COLUMNS.map((column) => (
        <FigureCell
          key={column.kind}
          figure={figures.find((entry) => entry.kind === column.kind)}
        >
          {column.kind === "profit" && best && (
            <span className="analisis__etiqueta-mejor">
              {BEST_WEEK_TABLE_MARK}
            </span>
          )}
        </FigureCell>
      ))}
    </>
  );
}

/** The computer tables' sub-row under a week or month: the same cost figures the phone's
 * card shows, spanning the row's columns (`AnalisisCompu.dc.html`). The cell is never sticky;
 * the block inside it is. */
function CostSubRow({
  figures,
  current,
  labelId,
}: {
  figures: PeriodFigure[];
  current: boolean;
  /** The id of the date cell of the row above: it names this group. */
  labelId: string;
}) {
  return (
    <tr
      className={
        current
          ? "analisis__fila-costos analisis__fila-actual"
          : "analisis__fila-costos"
      }
    >
      <td colSpan={PERIOD_COLUMNS.length + 2}>
        <div
          role="group"
          aria-labelledby={labelId}
          className="analisis__costos"
        >
          {figures
            .filter(isAmountFigure)
            .filter((entry) => COST_KINDS.includes(entry.kind))
            .map((entry, index) => (
              <AmountRow
                key={index}
                variant="compact"
                label={entry.before.trimEnd()}
                value={entry.parts}
              />
            ))}
        </div>
      </td>
    </tr>
  );
}

export function TablaVariedades({
  products,
}: {
  products: AnalysisView["month"]["products"];
}) {
  const money = useMoney();
  return (
    <div className="analisis__tabla-contenedor analisis__tabla-contenedor--variedades">
      <table className="analisis__tabla">
        <thead>
          <tr>
            <th>{COMMON_TEXT.variety}</th>
            <th className="analisis__num">{COMMON_TEXT.sales}</th>
            <th className="analisis__num">{ANALYSIS_TEXT.parte}</th>
            <th className="analisis__num">{COMMON_TEXT.grams}</th>
            <th className="analisis__num">{ANALYSIS_TEXT.gramosRegalo}</th>
            <th className="analisis__num">{ANALYSIS_TEXT.costLabel}</th>
            <th className="analisis__num">{ANALYSIS_TEXT.margen2}</th>
          </tr>
        </thead>
        <tbody>
          {products.map((variety) => (
            <tr key={variety.product_id}>
              <td>{variety.name}</td>
              <td className="analisis__num cifra-n">
                {money.money(variety.sales_without_shipping)}
              </td>
              <td className="analisis__num cifra-n">
                {variety.share_percent !== null
                  ? `${variety.share_percent}%`
                  : ""}
              </td>
              <td className="analisis__num cifra-n">
                {formatGrams(variety.quantity_sold)}
              </td>
              <td className="analisis__num cifra-n">
                {formatGrams(variety.quantity_gifted)}
              </td>
              <td className="analisis__num cifra-n">
                {money.money(variety.cost.costed)}
                {productPendingMark(variety.cost.pending)}
              </td>
              <td className="analisis__num analisis__celda-margen cifra-n">
                <span className="cifra-n">
                  {money.money(variety.margin.amount)}
                  {productPendingMark(variety.margin.pending)}
                </span>
                {variety.margin.percent !== null && (
                  <span className="cifra-n">{variety.margin.percent}%</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function TablaSemanas({
  weeks,
  ids,
  noSales,
}: {
  weeks: AnalysisView["weeks"];
  ids: string;
  noSales: string;
}) {
  const money = useMoney();
  return (
    <div className="analisis__tabla-contenedor analisis__tabla-contenedor--semanas">
      <table className="analisis__tabla analisis__tabla--periodos">
        <thead>
          <PeriodHeaders periodHeader={COMMON_TEXT.week} />
        </thead>
        <tbody>
          {weeks.map((week, index) => {
            const figures = withNoSales(periodFigures(week, money), noSales);
            const current = index === weeks.length - 1;
            return (
              <Fragment key={week.first_day}>
                <tr className={current ? "analisis__fila-actual" : undefined}>
                  <td
                    id={`${ids}-wt-${week.first_day}`}
                    className="analisis__celda-periodo"
                  >
                    {formatDateShort(week.first_day)}
                  </td>
                  <PeriodCells
                    sales={money.money(week.sales)}
                    figures={figures}
                    best={week.best}
                  />
                </tr>
                <CostSubRow
                  figures={figures}
                  current={current}
                  labelId={`${ids}-wt-${week.first_day}`}
                />
              </Fragment>
            );
          })}
        </tbody>
      </table>
      <NoBestWeekLine weeks={weeks} />
    </div>
  );
}

export function TablaMeses({
  months,
  ids,
  noSales,
}: {
  months: AnalysisView["months"];
  ids: string;
  noSales: string;
}) {
  const money = useMoney();
  return (
    <div className="analisis__tabla-contenedor analisis__tabla-contenedor--meses">
      <table className="analisis__tabla analisis__tabla--periodos">
        <thead>
          <PeriodHeaders periodHeader={COMMON_TEXT.month} />
        </thead>
        <tbody>
          {months.map((row) => {
            const figures = withNoSales(periodFigures(row, money), noSales);
            return (
              <Fragment key={row.month}>
                <tr>
                  <td
                    id={`${ids}-mt-${row.month}`}
                    className="analisis__celda-periodo"
                  >
                    {formatMonthLong(row.month)}
                  </td>
                  <PeriodCells
                    sales={money.money(row.sales)}
                    figures={figures}
                  />
                </tr>
                <CostSubRow
                  figures={figures}
                  current={false}
                  labelId={`${ids}-mt-${row.month}`}
                />
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
