/**
 * The pure core of the Stock entry's quantity (GH-1647 part A), no React. Every function takes the
 * Unit (or `null`) and the floor as arguments and derives neither: the screen computes them once per
 * render (`quantityUnitOf` checked with `isUnit`, `floorFor(origin)`) and nothing here falls back to
 * gram. A text is read only by `parseQuantityInput`, sent only by `quantityToWire` and seeded only
 * through `hundredthsOfWire` and `formatQuantityFigure`. Nothing returns an API detail.
 */

import { quantityRefusal } from "../copy/readers/quantityRefusal";
import type { QuantityFloor } from "../domain/stepQuantity";
import { hundredthsOfWire, type Hundredths } from "../domain/stockUnit";
import { isUnit, type Unit } from "../domain/units";
import {
  formatQuantityFigure,
  parseQuantityInput,
  quantityToWire,
} from "../format/quantity";
import { instanceText } from "../i18n/instanceText";
import type { QuantityUnit } from "./stockEntryChoice";

/** The refusal when there is no Unit to judge a quantity in: the shared generic one, in the field's own module. */
export function genericRefusal(): string {
  return instanceText("refusals:generic");
}

/** The server codes that mean "the quantity itself was refused". */
const QUANTITY_SERVER_CODES: readonly string[] = [
  "quantity.too_many_decimals",
  "stock.grams_invalid",
];

/** The text the field opens with for an entry's quantity: `''` when absent or off the hundredths grid. */
export function seedText(initialQuantity?: number): string {
  if (initialQuantity === undefined) return "";
  const hundredths = hundredthsOfWire(initialQuantity);
  return hundredths === null ? "" : formatQuantityFigure(hundredths);
}

/** What refuses `text` before saving, or `null` when it can be sent; no Unit is the generic refusal. */
export function refusalBeforeSave(
  text: string,
  unit: Unit | null,
  floor: QuantityFloor,
): string | null {
  if (unit === null) return genericRefusal();
  return quantityRefusal(parseQuantityInput(text, unit), unit, floor);
}

/** The string the API takes, only with a Unit and an accepted parse; `null` builds no body. */
export function wireQuantity(
  text: string,
  unit: Unit | null,
  floor: QuantityFloor,
): string | null {
  if (unit === null) return null;
  const parse = parseQuantityInput(text, unit);
  if (quantityRefusal(parse, unit, floor) !== null || parse.kind !== "value")
    return null;
  return quantityToWire(parse.value);
}

/** The parsed hundredths when above 0 (what a cost line reads), otherwise `null`. */
export function costHundredths(
  text: string,
  unit: Unit | null,
): Hundredths | null {
  if (unit === null) return null;
  const parse = parseQuantityInput(text, unit);
  return parse.kind === "value" && parse.value > 0 ? parse.value : null;
}

export function isQuantityDirty(text: string, seed: string): boolean {
  return text !== seed;
}

/**
 * The field's own words for a server refusal of the quantity, in the Unit and floor of the render:
 * `null` for any other code, the generic refusal with no Unit. The API's detail is never read.
 */
export function quantityServerRefusal(
  code: string,
  unit: Unit | null,
  floor: QuantityFloor,
): string | null {
  if (!QUANTITY_SERVER_CODES.includes(code)) return null;
  if (unit === null) return genericRefusal();
  return quantityRefusal(
    { kind: "too_many_decimals", decimals: 0 },
    unit,
    floor,
  );
}

/** What `formSlotRefusal` reads: the form's Unit state, whether the field is checked and the two refusals. */
export interface FormSlotInput {
  quantityUnitKind: QuantityUnit["kind"];
  unit: Unit | null;
  /** Whether the field shows its own refusal (it has been checked: blurred or a save was tried). */
  checked: boolean;
  /** The refusal the quantity hook computed for the form's slot. */
  hookRefusal: string | null;
  /** What refuses the typed text before saving, as `refusalBeforeSave` gives it. */
  refusalBeforeSave: string | null;
}

/**
 * The refusal the form's slot shows for the quantity, or `null`. Nothing while the Unit loads, and
 * nothing when the field already shows its own refusal (checked, with a Unit, and the text refused
 * before saving), so one message is shown. Otherwise the hook's refusal.
 */
export function formSlotRefusal(input: FormSlotInput): string | null {
  if (input.quantityUnitKind === "loading") return null;
  if (input.checked && input.unit !== null && input.refusalBeforeSave !== null)
    return null;
  return input.hookRefusal;
}

/**
 * The help line's quantity (hundredths of a Product row), only when the stock list is settled
 * (`idle`), the row's Unit passes `isUnit` and equals the Unit the field is ready with. It builds no
 * text, and a missing Unit is never gram.
 */
export function productStockHelp(
  stockFetchStatus: "fetching" | "paused" | "idle",
  rowUnit: unknown,
  rowQuantity: number,
  quantityUnit: QuantityUnit,
): Hundredths | null {
  if (stockFetchStatus !== "idle") return null;
  if (!isUnit(rowUnit)) return null;
  if (quantityUnit.kind !== "ready" || quantityUnit.unit !== rowUnit)
    return null;
  return hundredthsOfWire(rowQuantity);
}
