/**
 * The pure core of the Stock entry's quantity (GH-1647 part A): every function takes the Unit (or
 * null) and the floor, and derives neither.
 */

import { describe, expect, test } from "vitest";
import { quantityRefusal } from "../copy/readers/quantityRefusal";
import { GENERIC_REFUSAL_MESSAGE } from "../copy/settings";
import type { QuantityFloor } from "../domain/stepQuantity";
import type { Hundredths } from "../domain/stockUnit";
import type { Unit } from "../domain/units";
import type { QuantityUnit } from "./stockEntryChoice";
import {
  costHundredths,
  formSlotRefusal,
  isQuantityDirty,
  productStockHelp,
  quantityServerRefusal,
  refusalBeforeSave,
  seedText,
  wireQuantity,
} from "./stockEntryQuantity";

const FLOORS: QuantityFloor[] = ["none", "zero", "positive"];
const ABOVE_ZERO = "Enter a quantity above 0.";
const OTHER_THAN_ZERO = "Enter a quantity other than 0.";

describe("seedText", () => {
  test('a 1,25 kg entry seeds "1,25", whose wire value is "1.25"', () => {
    const seed = seedText(1.25);
    expect(seed).toBe("1,25");
    expect(wireQuantity(seed, "kilogram", "positive")).toBe("1.25");
  });

  test("an absent or unreadable quantity seeds an empty text", () => {
    expect(seedText(undefined)).toBe("");
    expect(seedText(1e21)).toBe("");
    expect(seedText(1.234)).toBe("");
  });
});

describe("refusalBeforeSave and wireQuantity", () => {
  test("2,5 is refused for unit, in the Unit’s own words; 1,25 is accepted for kilogram", () => {
    expect(refusalBeforeSave("2,5", "unit", "positive")).toBe(
      "Units take whole numbers only.",
    );
    expect(wireQuantity("2,5", "unit", "positive")).toBeNull();
    expect(refusalBeforeSave("1,25", "kilogram", "positive")).toBeNull();
    expect(wireQuantity("1,25", "kilogram", "positive")).toBe("1.25");
  });

  test('gram is no special case: 12,5 is accepted and sent as "12.5"; 12,505 is refused in gram’s own words', () => {
    expect(refusalBeforeSave("12,5", "gram", "positive")).toBeNull();
    expect(wireQuantity("12,5", "gram", "positive")).toBe("12.5");
    expect(refusalBeforeSave("12,505", "gram", "positive")).toBe(
      "Grams allow up to 2 decimals.",
    );
    expect(wireQuantity("12,505", "gram", "positive")).toBeNull();
  });

  test.each(FLOORS)("zero is refused under floor %s", (floor) => {
    expect(refusalBeforeSave("0", "kilogram", floor)).not.toBeNull();
    expect(wireQuantity("0", "kilogram", floor)).toBeNull();
  });

  test("a negative is accepted only under floor none", () => {
    expect(refusalBeforeSave("-2", "kilogram", "none")).toBeNull();
    expect(wireQuantity("-2", "kilogram", "none")).toBe("-2");
    expect(refusalBeforeSave("-2", "kilogram", "zero")).toBe(ABOVE_ZERO);
    expect(refusalBeforeSave("-2", "kilogram", "positive")).toBe(ABOVE_ZERO);
    expect(wireQuantity("-2", "kilogram", "zero")).toBeNull();
    expect(wireQuantity("-2", "kilogram", "positive")).toBeNull();
    expect(refusalBeforeSave("0", "kilogram", "none")).toBe(OTHER_THAN_ZERO);
  });

  test("with no Unit the refusal is the generic one and there is no wire value", () => {
    for (const floor of FLOORS) {
      expect(refusalBeforeSave("1,25", null, floor)).toBe(
        GENERIC_REFUSAL_MESSAGE,
      );
      expect(wireQuantity("1,25", null, floor)).toBeNull();
    }
  });

  test("an empty text is refused and has no wire value", () => {
    expect(refusalBeforeSave("", "kilogram", "positive")).toBe(ABOVE_ZERO);
    expect(wireQuantity("", "kilogram", "positive")).toBeNull();
  });
});

describe("costHundredths", () => {
  test("the parsed hundredths when above 0, else null", () => {
    expect(costHundredths("1,25", "kilogram")).toBe(125);
    expect(costHundredths("0", "kilogram")).toBeNull();
    expect(costHundredths("-2", "kilogram")).toBeNull();
    expect(costHundredths("", "kilogram")).toBeNull();
    expect(costHundredths("2,5", "unit")).toBeNull();
    expect(costHundredths("1,25", null)).toBeNull();
  });
});

describe("isQuantityDirty", () => {
  test("the same text is clean and a different one is dirty", () => {
    expect(isQuantityDirty("1,25", "1,25")).toBe(false);
    expect(isQuantityDirty("1,3", "1,25")).toBe(true);
    expect(isQuantityDirty("", "")).toBe(false);
  });
});

describe("quantityServerRefusal", () => {
  const CODES = ["quantity.too_many_decimals", "stock.grams_invalid"];

  test.each(CODES)(
    "%s gives the field’s own words for the Unit and floor",
    (code) => {
      expect(quantityServerRefusal(code, "unit", "positive")).toBe(
        "Units take whole numbers only.",
      );
      expect(quantityServerRefusal(code, "gram", "positive")).toBe(
        "Grams allow up to 2 decimals.",
      );
    },
  );

  test.each(CODES)("%s with no Unit gives the generic refusal", (code) => {
    expect(quantityServerRefusal(code, null, "positive")).toBe(
      GENERIC_REFUSAL_MESSAGE,
    );
  });

  test("any other code gives null, and no API detail ever travels", () => {
    expect(
      quantityServerRefusal("stock.other", "kilogram", "positive"),
    ).toBeNull();
    expect(quantityServerRefusal("", null, "none")).toBeNull();
    const detail = "Quantity must have at most 3 decimals (api detail)";
    for (const code of [...CODES, `${CODES[0]} ${detail}`, detail]) {
      for (const unit of ["unit", "gram", null] as const) {
        const text = quantityServerRefusal(code, unit, "positive");
        expect(text === null || !text.includes("api detail")).toBe(true);
      }
    }
  });
});

const KINDS: QuantityUnit["kind"][] = [
  "loading",
  "none",
  "notFound",
  "failed",
  "ready",
];
const HOOK = "hook refusal";
const OWN = "own refusal";

describe("formSlotRefusal", () => {
  const rowsOfTable = KINDS.flatMap((quantityUnitKind) =>
    [null, "kilogram" as const].flatMap((unit) =>
      [false, true].flatMap((checked) =>
        [null, OWN].map((refusal) => ({
          quantityUnitKind,
          unit,
          checked,
          refusalBeforeSave: refusal,
        })),
      ),
    ),
  );

  test.each(rowsOfTable)(
    "%o gives null while loading or when the field shows its own, else the hook refusal",
    (row) => {
      const fieldShows =
        row.checked && row.unit !== null && row.refusalBeforeSave !== null;
      const expected =
        row.quantityUnitKind === "loading" || fieldShows ? null : HOOK;
      expect(formSlotRefusal({ ...row, hookRefusal: HOOK })).toBe(expected);
    },
  );

  test("a null hook refusal stays null whatever else holds", () => {
    for (const row of rowsOfTable)
      expect(formSlotRefusal({ ...row, hookRefusal: null })).toBeNull();
  });

  test("for every row the result is null, or the field shows nothing of its own", () => {
    for (const row of rowsOfTable) {
      const result = formSlotRefusal({ ...row, hookRefusal: HOOK });
      expect(
        result === null ||
          row.refusalBeforeSave === null ||
          !row.checked ||
          row.unit === null,
      ).toBe(true);
    }
  });

  test("the slot is null while loading, with a Unit or without, checked or not", () => {
    for (const unit of [null, "gram" as const]) {
      for (const checked of [false, true]) {
        expect(
          formSlotRefusal({
            quantityUnitKind: "loading",
            unit,
            checked,
            hookRefusal: HOOK,
            refusalBeforeSave: null,
          }),
        ).toBeNull();
      }
    }
  });

  test("with no Unit the slot shows the hook refusal even when checked and refused before save", () => {
    expect(
      formSlotRefusal({
        quantityUnitKind: "notFound",
        unit: null,
        checked: true,
        hookRefusal: GENERIC_REFUSAL_MESSAGE,
        refusalBeforeSave: GENERIC_REFUSAL_MESSAGE,
      }),
    ).toBe(GENERIC_REFUSAL_MESSAGE);
  });

  describe.each(["zero", "negative"] as const)("floor %s", (name) => {
    const floor: QuantityFloor = name === "zero" ? "positive" : "zero";
    const text = name === "zero" ? "0" : "-2";
    const unit: Unit = "kilogram";

    test.each(["field", "before save", "server"] as const)(
      "the field’s refusal and the slot’s never both show (%s)",
      (source) => {
        const before = refusalBeforeSave(text, unit, floor);
        const server = quantityServerRefusal(
          "quantity.too_many_decimals",
          unit,
          floor,
        );
        const hookRefusal = source === "server" ? server : before;
        for (const checked of [false, true]) {
          const slot = formSlotRefusal({
            quantityUnitKind: "ready",
            unit,
            checked,
            hookRefusal,
            refusalBeforeSave: source === "server" ? null : before,
          });
          const fieldShows = checked && before !== null && source !== "server";
          expect(fieldShows && slot !== null).toBe(false);
          if (source === "field") expect(slot).toBe(checked ? null : before);
          if (source === "server") expect(slot).toBe(server);
        }
      },
    );

    test("a server refusal’s text equals quantityRefusal for the current Unit and floor", () => {
      for (const u of ["unit", "gram", "kilogram"] as const) {
        expect(quantityServerRefusal("stock.grams_invalid", u, floor)).toBe(
          quantityRefusal({ kind: "too_many_decimals", decimals: 0 }, u, floor),
        );
      }
    });
  });
});

describe("productStockHelp", () => {
  const ready: QuantityUnit = { kind: "ready", unit: "kilogram" };

  test("a settled row in the ready Unit gives its hundredths, typed Hundredths | null", () => {
    const help: Hundredths | null = productStockHelp(
      "idle",
      "kilogram",
      1.25,
      ready,
    );
    expect(help).toBe(125);
  });

  test.each(["fetching", "paused"] as const)(
    "a stale row (%s) gives null",
    (status) => {
      expect(productStockHelp(status, "kilogram", 1.25, ready)).toBeNull();
    },
  );

  test("an unknown Unit gives null, never gram", () => {
    for (const rowUnit of ["yard", undefined, null, "constructor", 5]) {
      expect(productStockHelp("idle", rowUnit, 1.25, ready)).toBeNull();
    }
  });

  test("mismatched Units give null", () => {
    expect(productStockHelp("idle", "gram", 1.25, ready)).toBeNull();
  });

  test.each<QuantityUnit>([
    { kind: "loading" },
    { kind: "none" },
    { kind: "notFound" },
    { kind: "failed" },
  ])("a Unit that is not ready (%o) gives null", (quantityUnit) => {
    expect(productStockHelp("idle", "kilogram", 1.25, quantityUnit)).toBeNull();
  });

  test("a quantity off the hundredths grid or not finite gives null", () => {
    expect(productStockHelp("idle", "kilogram", 1.234, ready)).toBeNull();
    expect(productStockHelp("idle", "kilogram", Number.NaN, ready)).toBeNull();
    expect(productStockHelp("idle", "kilogram", 1e21, ready)).toBeNull();
  });
});
