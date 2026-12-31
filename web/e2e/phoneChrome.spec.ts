/**
 * The phone's fixed chrome and the keyboard, in a real browser (GH-319, GH-727): at 320, 360 and 390 px
 * the bar and its + stay inside the viewport at the top, middle and bottom of every screen that
 * shows the bar, with the last row above them; a card keeps the bar and its +; a form has neither.
 * On Customers, a keyboard (a lowered viewport with the search focused) hides both, and bringing the
 * height back returns them with the typed text and the scroll position unchanged. An Android-sized scroll keeps the bar in view.
 */

import {
  ANALYSIS,
  CUSTOMERS,
  EXPENSES,
  HOME,
  SALE_NEW,
  SALES,
  VARIETIES,
} from "../src/routes.js";
import { expect, test } from "./fixtures.js";
import type { Page } from "@playwright/test";
import { signUpNewBusiness } from "./helpers/signup.js";
import { uniqueTag } from "./helpers/unique.js";
import {
  anyNewSaleButton,
  BOTTOM_BAR,
  bottomBar,
  NEW_SALE_BUTTON,
} from "./helpers/chrome.js";
import { seedLedger } from "./helpers/ledger.js";
import { bringRowIntoView, slideAndCollect } from "./helpers/slideRow.js";

const WIDTHS = [320, 360, 390] as const;
const HEIGHT = 560;

interface Edges {
  bar: { top: number; bottom: number } | null;
  button: { top: number; bottom: number } | null;
  /** The top of the + (it stands above the bar's top edge), or null when there is none. */
  plusTop: number | null;
  lastRowBottom: number;
  viewport: number;
}

async function edges(page: Page): Promise<Edges> {
  return page.evaluate(
    (selectors) => {
      const box = (selector: string) => {
        const element = document.querySelector(selector);
        if (element === null) return null;
        const { top, bottom } = element.getBoundingClientRect();
        return { top, bottom };
      };
      const plus = box(selectors.button);
      const children = [
        ...document.querySelectorAll(".columna-principal *"),
      ].filter(
        (element) =>
          element.closest(selectors.chrome) === null &&
          element.children.length === 0 &&
          element.getBoundingClientRect().height > 0,
      );
      return {
        bar: box(selectors.bar),
        button: box(selectors.button),
        plusTop: plus === null ? null : plus.top,
        lastRowBottom: Math.max(
          0,
          ...children.map((element) => element.getBoundingClientRect().bottom),
        ),
        viewport: window.innerHeight,
      };
    },
    {
      bar: BOTTOM_BAR,
      button: `a${NEW_SALE_BUTTON}`,
      chrome: BOTTOM_BAR,
    },
  );
}

async function scrollTo(
  page: Page,
  where: "top" | "middle" | "bottom",
): Promise<void> {
  await page.evaluate((at) => {
    const room = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo(0, at === "top" ? 0 : at === "middle" ? room / 2 : room);
  }, where);
}

test("the bar and the + stay in view on every screen that shows the bar, with the last row above them; a form shows neither", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: HEIGHT });
  await signUpNewBusiness(page, {
    businessName: `Flores Fijas ${uniqueTag()}`,
    email: `duena-fijas-${uniqueTag()}@example.com`,
  });

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: HEIGHT });
    for (const root of [
      HOME,
      SALES,
      CUSTOMERS,
      VARIETIES,
      EXPENSES,
      ANALYSIS,
    ]) {
      await page.goto(root);
      await expect(bottomBar(page)).toBeVisible();
      for (const where of ["top", "middle", "bottom"] as const) {
        await scrollTo(page, where);
        const found = await edges(page);
        const at = `${root} at ${width}, ${where}`;
        expect(found.bar, `${at}: bar`).not.toBeNull();
        expect(found.bar?.top ?? -1, `${at}: bar top`).toBeGreaterThanOrEqual(
          0,
        );
        expect(
          found.bar?.bottom ?? Infinity,
          `${at}: bar bottom`,
        ).toBeLessThanOrEqual(found.viewport);
        if (found.button !== null) {
          expect(found.button.top, `${at}: button top`).toBeGreaterThanOrEqual(
            0,
          );
          expect(
            found.button.bottom,
            `${at}: the + inside the viewport`,
          ).toBeLessThanOrEqual(found.viewport);
          expect(
            found.button.top,
            `${at}: the + stands at or above the bar's top edge`,
          ).toBeLessThanOrEqual(found.bar?.top ?? 0);
        }
      }
      await scrollTo(page, "bottom");
      const end = await edges(page);
      expect(
        end.lastRowBottom,
        `${root} at ${width}: last row above the chrome`,
      ).toBeLessThanOrEqual((end.plusTop ?? end.bar?.top ?? 0) + 0.5);
    }
  }

  await page.setViewportSize({ width: 360, height: HEIGHT });
  await page.goto(SALE_NEW);
  await expect(page.locator(".encabezado-fila")).toBeVisible();
  await expect(bottomBar(page)).toHaveCount(0);
  await expect(anyNewSaleButton(page)).toHaveCount(0);
});

test("a card keeps the bar and its + inside the viewport; a sheet shows neither", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: HEIGHT });
  await signUpNewBusiness(page, {
    businessName: `Flores Ficha ${uniqueTag()}`,
    email: `duena-ficha-${uniqueTag()}@example.com`,
  });
  const name = `Ficha ${uniqueTag()}`;
  await seedLedger(page, name, 1);

  // seedLedger ends on the customer's card.
  await expect(page.locator(".ficha-cliente__pie")).toBeVisible();
  for (const where of ["top", "middle", "bottom"] as const) {
    await scrollTo(page, where);
    const found = await edges(page);
    expect(found.bar, `card, ${where}: bar`).not.toBeNull();
    expect(
      found.bar?.top ?? -1,
      `card, ${where}: bar top`,
    ).toBeGreaterThanOrEqual(0);
    expect(
      found.bar?.bottom ?? Infinity,
      `card, ${where}: bar bottom`,
    ).toBeLessThanOrEqual(found.viewport);
  }
  await expect(anyNewSaleButton(page)).toHaveCount(1);

  // Collect from the customers list opens a sheet on the phone.
  await page.goto(CUSTOMERS);
  await bringRowIntoView(page.getByRole("link", { name: new RegExp(`^${name}`) }));
  await slideAndCollect(page, name);
  await expect(page.locator(".sheet")).toBeVisible();
  await expect(bottomBar(page)).toHaveCount(0);
  await expect(anyNewSaleButton(page)).toHaveCount(0);
});

test("on Customers a keyboard hides the bar and its +; they come back with the text and the scroll as they were", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 700 });
  await signUpNewBusiness(page, {
    businessName: `Flores Teclado ${uniqueTag()}`,
    email: `duena-teclado-${uniqueTag()}@example.com`,
  });
  await page.goto(CUSTOMERS);
  const search = page
    .getByRole("searchbox")
    .or(page.getByRole("textbox"))
    .first();
  await expect(search).toBeVisible();
  // A new business has an empty list: give the page room to scroll, so the position is not 0.
  await page.evaluate((bar) => {
    const room = document.createElement("div");
    room.style.height = "2000px";
    document.querySelector(bar)?.before(room);
  }, BOTTOM_BAR);
  await search.fill("Ana");
  await search.focus();
  await page.evaluate(() => window.scrollTo(0, 150));
  const scrollY = await page.evaluate(() => window.scrollY);
  expect(scrollY).toBeGreaterThan(0);

  // The keyboard takes room: the viewport shrinks by more than 120 px with the field focused.
  await page.setViewportSize({ width: 360, height: 400 });
  await expect(page.locator(".disposicion")).toHaveAttribute(
    "data-teclado",
    "abierto",
  );
  await expect(bottomBar(page)).toBeHidden();
  await expect(anyNewSaleButton(page)).toBeHidden();

  await search.blur();
  await page.setViewportSize({ width: 360, height: 700 });
  await expect(page.locator(".disposicion")).not.toHaveAttribute(
    "data-teclado",
    "abierto",
  );
  await expect(bottomBar(page)).toBeVisible();
  await expect(anyNewSaleButton(page)).toBeVisible();
  await expect(search).toHaveValue("Ana");
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollY);
});

test("scrolling an Android-sized viewport keeps the bar visible", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await signUpNewBusiness(page, {
    businessName: `Flores Android ${uniqueTag()}`,
    email: `duena-android-${uniqueTag()}@example.com`,
  });
  await page.goto(HOME);
  for (const where of ["middle", "bottom", "top"] as const) {
    await scrollTo(page, where);
    const found = await edges(page);
    expect(
      found.bar?.bottom ?? Infinity,
      `bar at ${where}`,
    ).toBeLessThanOrEqual(found.viewport);
    await expect(bottomBar(page)).toBeInViewport();
  }
});
