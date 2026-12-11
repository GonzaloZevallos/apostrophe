/**
 * The type name of a line priced by a Customer type, in a browser: a Customer in a type with a
 * 40-character name, in New sale's preview and in the Sale detail, at 320 px and 246 px wide. The
 * page must not scroll sideways, and the figures beside the name stay on one line. In New sale the
 * badge truncates with an ellipsis while its text is the whole name (`sales.md`, invariant "the
 * type-name badge truncates with an ellipsis, and its full name stays its DOM text"); in the Sale
 * detail that invariant does not apply: nothing is shortened, so the type word and the product
 * name are whole, take more than one line (they wrap, never an ellipsis or a clip) and stay
 * inside the page.
 *
 * The backend cannot make a type of this shape through the built front (the VIP type is made
 * by the upgrade or the import), so the records are the real ones a seller makes (a priced
 * product, a Customer, a Sale) and the four answers that carry the type are patched in
 * flight: the switch, the types list, the Customer's type and the product's type price. The
 * Sale detail answers the saved line as a `type` line with the name copy.
 */

import type { Page, Route } from "@playwright/test";
import { CUSTOMER, SALE, pathTo } from "../src/routes.js";
import { expect, test } from "./fixtures.js";
import { signUp, seedRecords } from "./helpers/seed.js";
import { fillSaleLine } from "./helpers/sale.js";

const TYPE_ID = 9;
// Forty wide letters: wider than the phone however the row is laid out.
const TYPE_NAME = "MWMWMWMWMWMWMWMWMWMWMWMWMWMWMWMWMWMWMWMW";
const CUSTOMER_NAME = "Marta Quispe";
// Sixty-odd characters with spaces: wider than the phone on one line, so the name must wrap.
const LONG_PRODUCT_NAME =
  "Rosa de invernadero de la variedad extra grande de pétalos largos";
const SIZES = [
  { width: 320, height: 568 },
  { width: 246, height: 437 },
] as const;

type Json = Record<string, unknown>;

/** Answers the fetch for real, then hands its JSON body to `patch` and sends back the result. */
async function patched(
  route: Route,
  patch: (body: unknown) => unknown,
): Promise<void> {
  const response = await route.fetch();
  await route.fulfill({ response, json: patch(await response.json()) });
}

function withCustomerType(body: unknown): unknown {
  const give = (customer: Json): Json => ({
    ...customer,
    customer_type_id: TYPE_ID,
  });
  return Array.isArray(body)
    ? body.map((customer) => give(customer as Json))
    : give(body as Json);
}

function withTypePrice(body: unknown): unknown {
  if (!Array.isArray(body)) return body;
  return body.map((product) => {
    const price = (product as Json).current_price as Json | null;
    return price === null
      ? product
      : {
          ...(product as Json),
          current_price: {
            ...price,
            type_prices: [{ customer_type_id: TYPE_ID, price: 800 }],
          },
        };
  });
}

function withTypeLine(body: unknown): unknown {
  const sale = body as Json & { lines: Json[] };
  const line = {
    ...sale.lines[0],
    product_name: LONG_PRODUCT_NAME,
    pricing_rule: "type",
    customer_type_name: TYPE_NAME,
    price_per_gram: 800,
  };
  return { ...sale, lines: [line, ...sale.lines.slice(1)] };
}

async function carryTheType(page: Page, saleId: number): Promise<void> {
  await page.route("**/*", async (route) => {
    const request = route.request();
    if (request.resourceType() !== "fetch" || request.method() !== "GET")
      return route.fallback();
    const path = new URL(request.url()).pathname;
    if (path === "/pricing-settings") {
      return patched(route, (body) => ({
        ...(body as Json),
        is_vip_customers: true,
      }));
    }
    if (path === "/api/customer-types") {
      return route.fulfill({
        json: [{ id: TYPE_ID, name: TYPE_NAME, icon: "star", is_vip: true }],
      });
    }
    if (path === "/api/products") return patched(route, withTypePrice);
    if (path === "/customers" || /^\/customers\/\d+$/.test(path))
      return patched(route, withCustomerType);
    if (path === `/sales/${saleId}`) return patched(route, withTypeLine);
    return route.fallback();
  });
}

/** The badge fits its row at the page's width: no sideways scroll, an ellipsis on the name, the
 * whole name as its text, and the figures beside it each on one line. */
async function expectBadgeFits(page: Page): Promise<void> {
  const badge = page.getByText(TYPE_NAME, { exact: true }).first();
  await expect(badge).toBeVisible();
  await expect(badge).toHaveText(TYPE_NAME);

  const measured = await badge.evaluate((element) => {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    const figures = Array.from(element.parentElement?.children ?? [])
      .filter((sibling) => sibling !== element)
      .map((sibling) => {
        const siblingStyle = getComputedStyle(sibling);
        return (
          sibling.getBoundingClientRect().height <
          parseFloat(siblingStyle.fontSize) * 2.2
        );
      });
    return {
      textOverflow: style.textOverflow,
      cut: element.scrollWidth > element.clientWidth,
      right: rect.right,
      pageWidth: document.documentElement.scrollWidth,
      viewport: window.innerWidth,
      figuresOnOneLine: figures,
    };
  });

  expect(measured.pageWidth).toBeLessThanOrEqual(measured.viewport);
  expect(measured.right).toBeLessThanOrEqual(measured.viewport);
  expect(measured.textOverflow).toBe("ellipsis");
  expect(measured.cut).toBe(true);
  expect(measured.figuresOnOneLine.every(Boolean)).toBe(true);
}

/** One text of the Sale detail at the page's width: it is whole (its DOM text), it takes more than
 * one line (it wraps), no line is cut by an ellipsis or a clip, and every line is inside the page. */
async function expectWholeAndWrapped(page: Page, text: string): Promise<void> {
  const element = page.getByText(text, { exact: true }).first();
  await expect(element).toBeVisible();
  await expect(element).toHaveText(text);

  const measured = await element.evaluate((node) => {
    const style = getComputedStyle(node);
    const rects = Array.from(node.getClientRects());
    const box = node.getBoundingClientRect();
    return {
      textOverflow: style.textOverflow,
      overflow: style.overflow,
      wrapped: box.height > parseFloat(style.fontSize) * 1.8,
      cut: node.scrollWidth > node.clientWidth && node.clientWidth > 0,
      left: Math.min(...rects.map((rect) => rect.left)),
      right: Math.max(...rects.map((rect) => rect.right)),
      viewport: window.innerWidth,
    };
  });

  expect(measured.wrapped).toBe(true);
  expect(measured.textOverflow).not.toBe("ellipsis");
  expect(measured.overflow).toBe("visible");
  expect(measured.cut).toBe(false);
  expect(measured.left).toBeGreaterThanOrEqual(0);
  expect(measured.right).toBeLessThanOrEqual(measured.viewport);
}

/** The Sale detail's type word and product name at the page's width: both whole and wrapping, the
 * page without sideways scroll, and the figures of the line (total, quantity × price) on one line. */
async function expectTypeWordWraps(page: Page): Promise<void> {
  await expectWholeAndWrapped(page, TYPE_NAME);
  await expectWholeAndWrapped(page, LONG_PRODUCT_NAME);

  // The line's other texts (the total and "quantity × price"): each stays on one line.
  const figures = await page
    .getByRole("listitem")
    .filter({ hasText: TYPE_NAME })
    .evaluate(
      (item, names) =>
        Array.from(item.querySelectorAll("*"))
          .filter(
            (node) =>
              node.children.length === 0 &&
              !names.includes(node.textContent ?? ""),
          )
          .map(
            (node) =>
              node.getBoundingClientRect().height <
              parseFloat(getComputedStyle(node).fontSize) * 2.2,
          ),
      [TYPE_NAME, LONG_PRODUCT_NAME],
    );
  expect(figures.length).toBeGreaterThan(0);
  expect(figures.every(Boolean)).toBe(true);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
}

test("a line priced by a customer type shows its long name with an ellipsis in New sale and whole, wrapping, in the Sale detail, at 320 px and 246 px", async ({
  page,
}) => {
  await signUp(page, "tipo");
  const records = await seedRecords(page, CUSTOMER_NAME);
  await carryTheType(page, records.sale);

  await page.goto(pathTo(CUSTOMER, { id: records.customer }));
  await page
    .getByRole("link", { name: `New sale to ${CUSTOMER_NAME}` })
    .click();
  await fillSaleLine(page, 1, { variety: "Rosa", grams: "5" });
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await expectBadgeFits(page);
  }

  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(pathTo(SALE, { id: records.sale }));
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await expectTypeWordWraps(page);
  }
});
