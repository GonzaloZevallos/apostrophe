/**
 * The New sale register's layout contract, read as raw CSS: the total and Collect stay pinned at the
 * bottom of the panel, the Products search stays sticky, only two areas scroll and the page never does.
 */

import { describe, expect, test } from "vitest";
import css from "./NewSaleRegister.css?raw";

const STRIPPED = css.replace(/\/\*[\s\S]*?\*\//g, "");

const FRAME = ".pantalla.nv-register";
const SHELL_FRAME = ".disposicion .pantalla.nv-register";
const BODY = ".pantalla.nv-register > .cuerpo";
const PANEL = ".nv-register__panel";
const HEAD = ".nv-register__head";
const BAR = ".nv-register__bar";
const SCROLL = ".nv-register__scroll";
const PRODUCTS = ".nv-register__products";
const LABEL = ".nv-register .prt__label";
const LINE_TOTAL = ".nv-register__line-total";
const BLOCK = "--nv-register-search-block";

/** Every declaration body written for exactly `selector`, in any rule list, joined. */
function bodiesOf(source: string, selector: string): string {
  const bodies: string[] = [];
  for (const rule of source.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors = (rule[1] ?? "").split(",").map((part) => part.trim());
    if (selectors.includes(selector)) bodies.push(rule[2] ?? "");
  }
  return bodies.join("\n");
}

/** What the register's rules fail to say, as a list of problems. */
function layoutProblems(source: string): string[] {
  const problems: string[] = [];
  const expectIn = (selector: string, pattern: RegExp, what: string) => {
    if (!pattern.test(bodiesOf(source, selector)))
      problems.push(`${selector}: ${what}`);
  };
  if (/@(media|supports|container)\b/.test(source))
    problems.push("a conditional at-rule wraps a rule");
  if (/(^|[^d])100vh\b/.test(source)) problems.push("100vh is used");
  for (const selector of [FRAME, SHELL_FRAME]) {
    expectIn(
      selector,
      /box-sizing:\s*border-box/,
      "has no box-sizing: border-box",
    );
    expectIn(selector, /\b100dvh\b/, "has no 100dvh");
    expectIn(selector, /overflow:\s*clip/, "is not overflow: clip");
  }
  expectIn(
    SHELL_FRAME,
    /height:\s*calc\(100dvh - var\(--inset-arriba\) - var\(--inset-abajo\)\)/,
    "height does not leave out both insets",
  );
  expectIn(SHELL_FRAME, /min-height:\s*0\b/, "has no min-height: 0");
  expectIn(SHELL_FRAME, /padding:\s*0\s*;/, "has no padding: 0");
  expectIn(SHELL_FRAME, /flex:\s*none/, "has no flex: none");
  expectIn(BODY, /display:\s*grid/, "is not a grid");
  expectIn(BODY, /flex:\s*1\s*;/, "has no flex: 1");
  expectIn(BODY, /min-height:\s*0\b/, "has no min-height: 0");
  expectIn(BODY, /overflow:\s*clip/, "is not overflow: clip");
  if (/display:\s*grid/.test(bodiesOf(source, ".nv-register")))
    problems.push(".nv-register is a grid again");
  for (const selector of [PANEL, SCROLL, PRODUCTS]) {
    expectIn(selector, /min-height:\s*0\b/, "has no min-height: 0");
  }
  for (const selector of [HEAD, BAR])
    expectIn(selector, /flex-shrink:\s*0\b/, "shrinks");
  for (const selector of [SCROLL, PRODUCTS]) {
    expectIn(selector, /overflow-y:\s*auto/, "does not scroll");
    expectIn(
      selector,
      /overscroll-behavior:\s*contain/,
      "has no overscroll-behavior: contain",
    );
  }
  const autos = source.match(/overflow-y:\s*auto/g)?.length ?? 0;
  if (autos !== 2)
    problems.push(`overflow-y: auto occurs ${autos} times, not 2`);
  expectIn(SCROLL, /flex:\s*1\s*;/, "has no flex: 1");
  expectIn(
    SCROLL,
    /padding:\s*0 var\(--espacio-lg\) var\(--espacio-lg\)\s*;/,
    "has no bottom padding",
  );
  expectIn(PRODUCTS, /padding-inline:/, "has no padding-inline");
  expectIn(LINE_TOTAL, /white-space:\s*nowrap/, "can wrap inside the figure");
  expectIn(
    FRAME,
    new RegExp(`${BLOCK}:\\s*var\\(--alto-boton\\)`),
    `does not declare ${BLOCK}`,
  );
  expectIn(
    PRODUCTS,
    new RegExp(`scroll-padding-top:\\s*var\\(${BLOCK}\\)`),
    `scroll-padding-top does not use ${BLOCK}`,
  );
  expectIn(
    LABEL,
    new RegExp(`min-height:\\s*var\\(${BLOCK}\\)`),
    `min-height does not use ${BLOCK}`,
  );
  expectIn(LABEL, /position:\s*sticky/, "is not sticky");
  expectIn(LABEL, /top:\s*0\b/, "has no top: 0");
  expectIn(LABEL, /box-sizing:\s*border-box/, "has no box-sizing: border-box");
  return problems;
}

describe("New sale register CSS", () => {
  test("the shipped stylesheet pins the bar, keeps the search sticky and scrolls only two areas", () => {
    expect(layoutProblems(STRIPPED)).toEqual([]);
  });

  // The bar is pinned at the panel's bottom, so a frame that only leaves out the top inset puts Collect
  // over the home bar.
  test("refuses a frame that reaches into the bottom inset", () => {
    const topOnly = STRIPPED.replace(" - var(--inset-abajo)", "");
    expect(layoutProblems(topOnly)).toEqual([
      `${SHELL_FRAME}: height does not leave out both insets`,
    ]);
  });

  test("refuses a viewport-height frame, a third scroller, a media query and a missing search block", () => {
    const bad = `
      @media (min-width: 800px) { .x { color: red; } }
      .nv-register { display: grid; }
      .pantalla.nv-register { height: 100vh; }
      .disposicion .pantalla.nv-register { height: 100dvh; }
      .pantalla.nv-register > .cuerpo { overflow: auto; }
      .nv-register__panel { display: flex; }
      .nv-register__scroll { overflow-y: auto; }
      .nv-register__products { overflow-y: auto; scroll-padding-top: 56px; }
      .nv-register__bar { overflow-y: auto; }
      .nv-register__line-total { white-space: normal; }
      .nv-register .prt__label { position: relative; min-height: 56px; }
    `;
    expect(layoutProblems(bad)).toEqual(
      expect.arrayContaining([
        "a conditional at-rule wraps a rule",
        "100vh is used",
        ".nv-register is a grid again",
        `${FRAME}: has no box-sizing: border-box`,
        `${FRAME}: is not overflow: clip`,
        `${FRAME}: does not declare ${BLOCK}`,
        `${SHELL_FRAME}: height does not leave out both insets`,
        `${SHELL_FRAME}: has no flex: none`,
        `${BODY}: is not a grid`,
        `${BODY}: is not overflow: clip`,
        `${PANEL}: has no min-height: 0`,
        `${SCROLL}: has no overscroll-behavior: contain`,
        `${SCROLL}: has no flex: 1`,
        `${SCROLL}: has no bottom padding`,
        `${HEAD}: shrinks`,
        `${BAR}: shrinks`,
        "overflow-y: auto occurs 3 times, not 2",
        `${PRODUCTS}: has no padding-inline`,
        `${PRODUCTS}: scroll-padding-top does not use ${BLOCK}`,
        `${LABEL}: min-height does not use ${BLOCK}`,
        `${LABEL}: is not sticky`,
        `${LABEL}: has no top: 0`,
        `${LABEL}: has no box-sizing: border-box`,
        `${LINE_TOTAL}: can wrap inside the figure`,
      ]),
    );
  });
});
