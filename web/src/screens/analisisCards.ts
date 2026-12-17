/**
 * The phone's cards as data (`AnalisisTarjeta`): pure functions from the API's rows to what
 * a card draws, in the order of the table row each one replaces. Every label is an existing
 * copy key; every figure and pending text comes from `rowCostParts` / `amountParts`, so a
 * cost the backend says is entirely pending has no figure, only its grams on the pending
 * line. Nothing here adds, compares or sorts an amount (CODING_STANDARDS.md section 10).
 */

import type {
  AnalysisMonthRowView,
  AnalysisWeekView,
  RowCostView,
  VarietyRowView,
} from "../api/analysis";
import {
  ANALYSIS_TEXT,
  COST_OF_GOODS_LABEL,
  SHORTFALL_LABEL,
} from "../copy/analysis";
import { COMMON_TEXT } from "../copy/common";
import type { Sold } from "../domain/sold";
import { formatDateShort, formatMonthLong } from "../format/dates";
import { formatGrams, type MoneyFormatter } from "../format/money";
import { BEST_WEEK_MARK } from "./analisis/marks";
import {
  type AmountParts,
  amountParts,
  giftCostParts,
  productAmountParts,
  reasonCostParts,
  rowCostParts,
} from "./analisisCost";

/** One line of a card that draws an amount: the words before the figure, the figure (the only
 * span that never wraps; `null` when everything behind it is pending), the words after it, and
 * the pending text, which sits on a line of its own under the figure. Copy keys keep their own
 * spaces. */
export type AmountCardRow = {
  kind: "amount";
  before: string;
  figure: string | null;
  after: string;
  pending: string | null;
  /** The "No sales" words in place of the figure; absent on every other row. */
  none?: string;
};

/** The Sold line of a week or month card: the period's `Sold`, which `SoldQuantity` writes. */
export type SoldCardRow = { kind: "sold"; sold: Sold };

export type CardRow = SoldCardRow | AmountCardRow;

export type CardProps = {
  title: string;
  headline: string;
  rows: CardRow[];
  current?: boolean;
  mark?: string;
};

function row(before: string, parts: AmountParts, after = ""): CardRow {
  return {
    kind: "amount",
    before,
    figure: parts.amount,
    after,
    pending: parts.marker === "" ? null : parts.marker,
    ...(parts.none !== null ? { none: parts.none } : {}),
  };
}

const plain = (figure: string, before = "", after = ""): CardRow => ({
  kind: "amount",
  before,
  figure,
  after,
  pending: null,
});

export function varietyCard(
  variety: VarietyRowView,
  money: MoneyFormatter,
): CardProps {
  const rows: CardRow[] = [];
  if (variety.share_percent !== null) {
    rows.push(plain(String(variety.share_percent), "", ANALYSIS_TEXT.delMes));
  }
  rows.push(
    plain(formatGrams(variety.quantity_sold), "", COMMON_TEXT.soldSuffix),
    plain(formatGrams(variety.quantity_gifted), "", ANALYSIS_TEXT.regalados),
    row(
      ANALYSIS_TEXT.costo,
      productAmountParts(variety.cost.costed, variety.cost.pending, money),
    ),
    row(
      ANALYSIS_TEXT.margen,
      productAmountParts(variety.margin.amount, variety.margin.pending, money),
      variety.margin.percent !== null ? ` (${variety.margin.percent}%)` : "",
    ),
  );
  return {
    title: variety.name,
    headline: money.money(variety.sales_without_shipping),
    rows,
  };
}

type Period = AnalysisWeekView | AnalysisMonthRowView;

export type PeriodFigureKind =
  | "averageSale"
  | "sold"
  | "gifted"
  | "costOfGoods"
  | "shortfall"
  | "withdrawal"
  | "expenses"
  | "purchases"
  | "profit"
  | "cash";

/** One figure of a week or month row as the phone card and the computer table both draw it:
 * the words before it, its parts (amount, pending marker, or the "No sales" words) and the
 * words after it. Copy keys keep their own spaces. */
export type AmountFigure = {
  kind: Exclude<PeriodFigureKind, "sold">;
  before: string;
  after: string;
  parts: AmountParts;
};

/** The Sold figure of a period: its `Sold`, written only by `SoldQuantity`; it has no parts. */
export type SoldFigure = { kind: "sold"; sold: Sold };

export type PeriodFigure = SoldFigure | AmountFigure;

/** The one guard over `PeriodFigure`: whoever reads `parts` narrows with it first. It reads `kind` only. */
export const isAmountFigure = (entry: PeriodFigure): entry is AmountFigure =>
  entry.kind !== "sold";

const figure = (
  kind: AmountFigure["kind"],
  before: string,
  parts: AmountParts,
  after = "",
): AmountFigure => ({ kind, before, after, parts });

/** The one display model of a week or month row, after the Sales headline: Average sale, Sold,
 * You gave away, the cost lines, Expenses, Purchases, Profit, Cash. A null Average sale has no
 * amount; `withNoSales` fills in its words. Every figure is the API's; nothing is computed. */
export function periodFigures(
  period: Period,
  money: MoneyFormatter,
): PeriodFigure[] {
  const optional = (
    kind: "shortfall",
    label: string,
    cost: RowCostView | null,
  ): AmountFigure[] =>
    cost === null ? [] : [figure(kind, `${label} `, rowCostParts(cost, money))];
  return [
    figure(
      "averageSale",
      `${ANALYSIS_TEXT.ventaPromedio} `,
      period.average_sale === null
        ? { amount: null, marker: "", none: null }
        : amountParts(period.average_sale, [], money),
    ),
    { kind: "sold", sold: period.sold },
    figure(
      "gifted",
      `${ANALYSIS_TEXT.regalaste} `,
      giftCostParts(period.gift_cost, money),
    ),
    figure(
      "costOfGoods",
      `${COST_OF_GOODS_LABEL} `,
      rowCostParts(period.cost_of_goods, money),
    ),
    ...optional("shortfall", SHORTFALL_LABEL, period.shortfall),
    ...period.withdrawals.map((line) =>
      figure("withdrawal", `${line.name} `, reasonCostParts(line, money)),
    ),
    figure(
      "expenses",
      ANALYSIS_TEXT.gastos,
      amountParts(period.expenses, [], money),
    ),
    figure(
      "purchases",
      `${ANALYSIS_TEXT.compras} `,
      amountParts(period.purchases, [], money),
    ),
    figure(
      "profit",
      ANALYSIS_TEXT.ganancia,
      amountParts(period.profit.amount, period.profit.pending_by_unit, money),
    ),
    figure("cash", ANALYSIS_TEXT.caja, amountParts(period.cash, [], money)),
  ];
}

/** The only place the "No sales" words are put on a figure: the Average sale entry the API
 * left empty (null amount) gets `noSales`; every other entry is returned as it came. */
export function withNoSales(
  figures: PeriodFigure[],
  noSales: string,
): PeriodFigure[] {
  return figures.map((entry) =>
    isAmountFigure(entry) &&
    entry.kind === "averageSale" &&
    entry.parts.amount === null
      ? { ...entry, parts: { ...entry.parts, none: noSales } }
      : entry,
  );
}

function periodRows(figures: PeriodFigure[]): CardRow[] {
  return figures.map((entry) =>
    isAmountFigure(entry)
      ? row(entry.before, entry.parts, entry.after)
      : { kind: "sold", sold: entry.sold },
  );
}

/** `current` is the position of the week in the list (the last one), which the screen
 * knows; `best` is the backend's answer. */
export function weekCard(
  week: AnalysisWeekView,
  figures: PeriodFigure[],
  current: boolean,
  money: MoneyFormatter,
): CardProps {
  return {
    title: formatDateShort(week.first_day),
    headline: money.money(week.sales),
    rows: periodRows(figures),
    current,
    ...(week.best ? { mark: BEST_WEEK_MARK } : {}),
  };
}

export function monthCard(
  month: AnalysisMonthRowView,
  figures: PeriodFigure[],
  money: MoneyFormatter,
): CardProps {
  return {
    title: formatMonthLong(month.month),
    headline: money.money(month.sales),
    rows: periodRows(figures),
  };
}
