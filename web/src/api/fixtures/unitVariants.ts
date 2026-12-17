/**
 * Checked variants of the real `panel.json` / `analysis.json` that differ only in their Units: a mixed
 * Sold list, and the empty Analysis of a Business with one and with several Product Units. Each one
 * is consistent the way the server is (`fixtureUnits.test.ts` checks it): only Units that sold are in
 * a list, every Unit of a list or a Product row is in `product_units`, and lists and `product_units`
 * follow the Unit enum order `unit, gram, kilogram, liter, milliliter, meter, centimeter`
 * (`app/shared/unit.py`, read by `app/results/domain/period_figures.py`).
 *
 * Tests take a Sold list or `product_units` from here, never from a literal of their own; a refusal
 * test mutates one named field of a clone of a variant.
 */

import type { Analysis } from "../analysis";
import type { PanelAnswer } from "../panel";
import analysisFixture from "./analysis.json";
import panelFixture from "./panel.json";

const MIXED_SOLD = [
  { unit: "unit", quantity: 3 },
  { unit: "kilogram", quantity: 1.5 },
];

/** The legacy scalar is the server's raw sum of two Units (`period_figures.py:405`, summed over the
 * window by `Buckets.quantity_sold`); it stays only until a later part removes the field. */
const MIXED_SCALAR = 4.5;

const MIXED_UNITS = ["unit", "gram", "kilogram"];

const panelBase = panelFixture as PanelAnswer;
const analysisBase = analysisFixture as Analysis;

function mixedPeriod<
  Period extends {
    quantity_sold: number;
    quantity_sold_by_unit: { unit: string; quantity: number }[];
  },
>(period: Period): Period {
  return {
    ...period,
    quantity_sold: MIXED_SCALAR,
    quantity_sold_by_unit: MIXED_SOLD,
  };
}

function emptyPeriod<
  Period extends {
    quantity_sold: number;
    quantity_sold_by_unit: { unit: string; quantity: number }[];
  },
>(period: Period): Period {
  return { ...period, quantity_sold: 0, quantity_sold_by_unit: [] };
}

/** The panel with kilogram 1,5 and unit 3 sold in Today, Week and Month. Gram stays in
 * `product_units` because the stock rows keep their gram Product. */
export const panelMixed: PanelAnswer = {
  ...panelBase,
  periods: {
    today: mixedPeriod(panelBase.periods.today),
    week: mixedPeriod(panelBase.periods.week),
    month: mixedPeriod(panelBase.periods.month),
  },
  product_units: MIXED_UNITS,
};

/** A period (a week or a month row) overlaps the Analysis month when its dates reach into it. */
function overlapsMonth(firstDay: string, lastDay: string): boolean {
  const month = analysisBase.month.month;
  return firstDay.slice(0, 7) <= month && month <= lastDay.slice(0, 7);
}

/** The Analysis month with the same mixed Sold, plus every week and month row that overlaps it. The
 * Product rows are a sample, one kilogram row of 1,25: they do not add up to the month's list. Rows
 * outside the month keep their gram lists. */
export const analysisMixed: Analysis = {
  ...analysisBase,
  month: {
    ...mixedPeriod(analysisBase.month),
    products: analysisBase.month.products
      .slice(0, 1)
      .map((row) => ({ ...row, unit: "kilogram", quantity_sold: 1.25 })),
  },
  weeks: analysisBase.weeks.map((week) =>
    overlapsMonth(week.first_day, week.last_day) ? mixedPeriod(week) : week,
  ),
  months: analysisBase.months.map((row) =>
    overlapsMonth(row.first_day, row.last_day) ? mixedPeriod(row) : row,
  ),
  product_units: MIXED_UNITS,
};

/** The long mixed Sold the narrow-phone check reads: `3 u`, a nine-digit gram amount and `1.250,5 kg`, in
 * `product_units` order. */
const LONG_SOLD = [
  { unit: "unit", quantity: 3 },
  { unit: "gram", quantity: 123456789 },
  { unit: "kilogram", quantity: 1250.5 },
];

/** The legacy scalar of `LONG_SOLD`, the raw sum of its three Units. */
const LONG_SCALAR = 123458042.5;

const longPeriod = <
  Period extends {
    quantity_sold: number;
    quantity_sold_by_unit: { unit: string; quantity: number }[];
  },
>(
  period: Period,
): Period =>
  period.quantity_sold_by_unit === MIXED_SOLD
    ? {
        ...period,
        quantity_sold: LONG_SCALAR,
        quantity_sold_by_unit: LONG_SOLD,
      }
    : period;

/** `analysisMixed` with the Sold of every mixed period set to the long reading `3 u · 123.456.789 g · 1.250,5 kg`. */
export const analysisMixedLong: Analysis = {
  ...analysisMixed,
  month: longPeriod(analysisMixed.month),
  weeks: analysisMixed.weeks.map(longPeriod),
  months: analysisMixed.months.map(longPeriod),
};

function analysisEmpty(productUnits: string[]): Analysis {
  return {
    ...analysisBase,
    month: { ...emptyPeriod(analysisBase.month), products: [] },
    weeks: analysisBase.weeks.map(emptyPeriod),
    months: analysisBase.months.map(emptyPeriod),
    product_units: productUnits,
  };
}

/** Every period empty, a Business whose Products are all in gram: the zero is `0 g`. */
export const analysisEmptyOneUnit: Analysis = analysisEmpty(["gram"]);

/** Every period empty, a Business with gram and kilogram Products: the zero follows both. */
export const analysisEmptySeveralUnits: Analysis = analysisEmpty([
  "gram",
  "kilogram",
]);

/** Every period empty, a Business with no Product: no Unit, so no quantity part. */
export const analysisEmptyNoUnits: Analysis = analysisEmpty([]);

/** `analysisMixed` with the last week and the last month row that overlap the Analysis month set to an
 * empty period, and the week and the month row just before them set to the mixed Sold, so one reading holds
 * an empty card next to a mixed one; `product_units` stays the mixed list, so each empty period reads one
 * zero per Unit. */
export const analysisMixedWithEmptyPeriods: Analysis = {
  ...analysisMixed,
  weeks: analysisMixed.weeks.map((week, index, weeks) =>
    index === weeks.length - 1
      ? emptyPeriod(week)
      : index === weeks.length - 2
        ? mixedPeriod(week)
        : week,
  ),
  months: analysisMixed.months.map((row, index, rows) =>
    index === rows.length - 1
      ? emptyPeriod(row)
      : index === rows.length - 2
        ? mixedPeriod(row)
        : row,
  ),
};

/** `analysis.json` with its first week set to an empty period: a gram Business with a week that sold nothing. */
export const analysisGramWithEmptyWeek: Analysis = {
  ...analysisBase,
  weeks: analysisBase.weeks.map((week, index) =>
    index === 0 ? emptyPeriod(week) : week,
  ),
};

/** The panel with no Sale in Today, Week or Month: the Sold list is empty and the period reads one zero per
 * entry of `productUnits`. Only the sales figures that the subtitle reads are emptied. */
function panelEmpty(productUnits: string[]): PanelAnswer {
  const empty = <
    Period extends {
      quantity_sold: number;
      quantity_sold_by_unit: { unit: string; quantity: number }[];
      sales: number;
      sales_count: number;
      average_sale: number | null;
    },
  >(
    period: Period,
  ): Period => ({
    ...emptyPeriod(period),
    sales: 0,
    sales_count: 0,
    average_sale: null,
  });
  return {
    ...panelBase,
    periods: {
      today: empty(panelBase.periods.today),
      week: empty(panelBase.periods.week),
      month: empty(panelBase.periods.month),
    },
    product_units: productUnits,
  };
}

/** Every panel period empty, a Business whose Products are all in gram: the zero is `0 g`. */
export const panelEmptyOneUnit: PanelAnswer = panelEmpty(["gram"]);

/** Every panel period empty, a Business with gram and kilogram Products: one zero each, in this order. */
export const panelEmptySeveralUnits: PanelAnswer = panelEmpty([
  "gram",
  "kilogram",
]);

/** Every panel period empty, a Business with no Product: no Unit, so no quantity part. */
export const panelEmptyNoUnits: PanelAnswer = panelEmpty([]);
