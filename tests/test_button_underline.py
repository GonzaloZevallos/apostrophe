"""An action is never drawn as a link (`icon-and-text-rule.md`), and a text link has one look
(`shared-controls.md`, "Enlaces de texto"): the only line outside a real link is the search
match mark, and `a.boton--enlace` is the only rule that draws, removes or moves the line of a
link-variant control. A `Boton variant="link"` renders a button, so it never gets one.

It reads `web/src/styles/app.css` and the `.tsx` call sites as text. jsdom does not compute
the cascade, so the real-browser half of this guard is `web/e2e/navigation.spec.ts`, which
asks the browser for the computed style. It reads selectors,
not the cascade: a rule that reaches an anchor through another class would pass it.
"""

from __future__ import annotations

import re
from collections.abc import Iterator
from pathlib import Path

import pytest

from tests.test_design_contrast import Rule, css_rules

WEB_SRC = Path(__file__).resolve().parents[1] / "web" / "src"
APP_CSS = WEB_SRC / "styles" / "app.css"

_LINK_RULE = "a.boton--enlace"
_BASE_RULE = ".boton--enlace"
_LINK_CLASS = re.compile(r"\.boton--enlace(?![\w-])")
_LAST_COMPOUND = re.compile(r"[^\s>+~]+$")
_BARE_ANCHOR = re.compile(r"^a(?![\w-])[^.#]*$")
_PSEUDO_ELEMENT = re.compile(r"::?(before|after)\b")
_ONE_PIXEL_UNDERLINE = re.compile(r"^0\s+1px\s+0(\s|$)")
_BOTON_LINK_TAG = re.compile(r"<BotonLink\b")
_BACK_OR_UNDO = re.compile(r"""\bvariant=\{?\s*['"](back|undo)['"]""")

# A selector allowed to underline although it is not the link rule, with the reason.
UNDERLINE_EXCEPTIONS: dict[str, str] = {
    ".customer-search__mark": (
        "the matched part of a customer name or phone in the customer search Sheet: a "
        "non-interactive <mark> inside a row, never a control; the owner decided to keep "
        "the brief's accent underline (GH-1008)"
    ),
}


def draws_underline(rule: Rule) -> bool:
    for name, value in rule.declarations:
        if name == "text-decoration" and "underline" in value:
            return True
        if name == "text-decoration-line" and "underline" in value:
            return True
    return draws_a_shadow_line(rule)


def draws_a_shadow_line(rule: Rule) -> bool:
    return any(
        name == "box-shadow"
        and any(_ONE_PIXEL_UNDERLINE.match(layer.strip()) for layer in value.split(","))
        for name, value in rule.declarations
    )


def touches_the_decoration(rule: Rule) -> bool:
    return any(
        name.startswith("text-decoration") or name == "text-underline-offset"
        for name, _ in rule.declarations
    )


def cancels_the_line(rule: Rule) -> bool:
    return any(
        name in ("text-decoration", "text-decoration-line") and "underline" not in value
        for name, value in rule.declarations
    )


def draws_a_pseudo_line(rule: Rule) -> bool:
    return any(
        (name in ("height", "block-size") and value in ("1px", "2px"))
        or (name.startswith(("border-top", "border-bottom", "border-block")) and value != "0")
        for name, value in rule.declarations
    )


def breaks_the_link_style(selector: str, rule: Rule) -> bool:
    if selector == _LINK_RULE:
        return cancels_the_line(rule) or draws_a_shadow_line(rule)
    match = _LAST_COMPOUND.search(selector)
    compound = match.group(0) if match else selector
    if _LINK_CLASS.search(compound):
        if _PSEUDO_ELEMENT.search(compound) and draws_a_pseudo_line(rule):
            return True
        base_reset = selector == _BASE_RULE and all(
            (name, value) == ("text-decoration", "none")
            for name, value in rule.declarations
            if name.startswith("text-decoration") or name == "text-underline-offset"
        )
        if touches_the_decoration(rule) and not base_reset:
            return True
    elif compound != selector and _BARE_ANCHOR.match(compound) and touches_the_decoration(rule):
        return True
    return draws_underline(rule) and selector not in UNDERLINE_EXCEPTIONS


def repeated_link_rules(rules: list[Rule]) -> list[str]:
    """One rule may style the link line: a later one, in a media query or not, overrides it."""
    styling = [
        rule
        for rule in rules
        if _LINK_RULE in rule.selectors
        and (touches_the_decoration(rule) or draws_a_shadow_line(rule))
    ]
    return [_LINK_RULE] * len(styling[1:])


def underline_offenders(rules: list[Rule]) -> list[str]:
    offenders = [
        selector
        for rule in rules
        for selector in rule.selectors
        if breaks_the_link_style(selector, rule)
    ]
    return offenders + repeated_link_rules(rules)


def link_rule_draws_the_underline(rules: list[Rule]) -> bool:
    return any(
        rule.selectors == (_LINK_RULE,) and ("text-decoration", "underline") in rule.declarations
        for rule in rules
    )


def base_boton_sets_no_decoration(rules: list[Rule]) -> bool:
    return any(
        rule.selectors == (".boton",) and ("text-decoration", "none") in rule.declarations
        for rule in rules
    )


def _boton_link_tags(source: str) -> Iterator[str]:
    """Each `<BotonLink ...>` opening tag: up to the first `>` outside `{}`."""
    for match in _BOTON_LINK_TAG.finditer(source):
        depth = 0
        for index in range(match.end(), len(source)):
            char = source[index]
            if char == "{":
                depth += 1
            elif char == "}":
                depth -= 1
            elif char == ">" and depth == 0:
                yield source[match.start() : index + 1]
                break


def back_or_undo_links(sources: dict[str, str]) -> list[str]:
    """The files that draw a back or undo control as an anchor, which would underline it."""
    return [
        path
        for path, source in sources.items()
        if any(_BACK_OR_UNDO.search(tag) for tag in _boton_link_tags(source))
    ]


def test_only_real_links_draw_a_line() -> None:
    assert underline_offenders(css_rules(APP_CSS.read_text())) == []


def test_the_link_rule_draws_the_underline() -> None:
    assert link_rule_draws_the_underline(css_rules(APP_CSS.read_text()))


def test_no_boton_link_is_drawn_as_back_or_undo() -> None:
    sources = {
        str(path.relative_to(WEB_SRC)): path.read_text()
        for path in sorted(WEB_SRC.rglob("*.tsx"))
        if not path.name.endswith(".test.tsx")
    }
    assert back_or_undo_links(sources) == []


def test_the_base_boton_rule_sets_no_text_decoration() -> None:
    assert base_boton_sets_no_decoration(css_rules(APP_CSS.read_text()))


def test_the_guard_rejects_an_underlined_action() -> None:
    css = """
    .boton { text-decoration: underline; }
    .tarjeta .boton--enlace { box-shadow: 0 1px 0 var(--acento); }
    .boton--enlace { box-shadow: 0 1px 0 var(--acento); }
    .pildora { box-shadow: 0 1px 0 var(--acento), inset 0 0 0 1px red; }
    @media (max-width: 10px) { .boton-nueva-venta:hover { text-decoration: underline; } }
    .nueva-venta__cliente-cambiar { box-shadow: 0 1px 0 var(--acento); }
    .enlace-texto { text-decoration: underline; }
    .ok { box-shadow: 0 2px 0 var(--tinta); }
    """
    assert underline_offenders(css_rules(css)) == [
        ".boton",
        ".tarjeta .boton--enlace",
        ".boton--enlace",
        ".pildora",
        ".boton-nueva-venta:hover",
        ".nueva-venta__cliente-cambiar",
        ".enlace-texto",
    ]


def test_the_guard_rejects_a_rule_that_removes_or_moves_the_link_line() -> None:
    css = """
    .a .boton--enlace { text-decoration: none; }
    .b > .boton--enlace { text-underline-offset: 4px; }
    .boton--enlace:hover { text-decoration-thickness: 3px; }
    .c a { text-decoration: none; }
    .d > a:hover { text-underline-offset: 1px; }
    """
    assert underline_offenders(css_rules(css)) == [
        ".a .boton--enlace",
        ".b > .boton--enlace",
        ".boton--enlace:hover",
        ".c a",
        ".d > a:hover",
    ]


@pytest.mark.parametrize(
    "second",
    [
        "@media (max-width: 30em) { a.boton--enlace { text-decoration: none; } }",
        "a.boton--enlace { text-underline-offset: 6px; }",
        "a.boton--enlace { box-shadow: 0 1px 0 var(--acento); }",
        "a.otro, a.boton--enlace { text-decoration-thickness: 3px; }",
    ],
)
def test_the_guard_rejects_a_second_link_rule_that_touches_the_line(second: str) -> None:
    css = "a.boton--enlace { text-decoration: underline; }\n" + second
    assert "a.boton--enlace" in underline_offenders(css_rules(css))


def test_the_guard_rejects_a_link_rule_that_doubles_its_own_line() -> None:
    css = "a.boton--enlace { text-decoration: underline; box-shadow: 0 1px 0 var(--acento); }"
    assert underline_offenders(css_rules(css)) == ["a.boton--enlace"]


@pytest.mark.parametrize("cancel", ["text-decoration-line: none", "text-decoration: none"])
def test_the_guard_rejects_a_link_rule_that_cancels_its_own_line(cancel: str) -> None:
    css = f"a.boton--enlace {{ text-decoration: underline; {cancel}; }}"
    assert underline_offenders(css_rules(css)) == ["a.boton--enlace"]


def test_the_guard_allows_a_second_link_rule_that_leaves_the_line_alone() -> None:
    css = """
    a.boton--enlace { text-decoration: underline; }
    @media (max-width: 30em) { a.boton--enlace { padding-inline: 0; } }
    """
    assert underline_offenders(css_rules(css)) == []


def test_the_guard_rejects_a_line_drawn_with_a_pseudo_element() -> None:
    css = """
    .e .boton--enlace::after { content: ''; height: 1px; background: var(--acento); }
    .boton--enlace::before { content: ''; border-bottom: 1px solid var(--acento); }
    """
    assert underline_offenders(css_rules(css)) == [
        ".e .boton--enlace::after",
        ".boton--enlace::before",
    ]


def test_the_guard_allows_the_link_rule_the_base_reset_and_inset_rings() -> None:
    css = """
    .boton--enlace { text-decoration: none; }
    a.boton--enlace { text-decoration: underline; text-underline-offset: 3px; }
    .f .boton--enlace { box-shadow: inset 0 0 0 1px var(--linea); }
    .boton--enlace:active { box-shadow: inset 0 0 0 3px var(--papel); }
    .g a { color: var(--acento); }
    """
    assert underline_offenders(css_rules(css)) == []


def test_the_guard_rejects_a_link_rule_without_the_underline() -> None:
    assert not link_rule_draws_the_underline(css_rules("a.boton--enlace { color: red; }"))
    assert not link_rule_draws_the_underline(
        css_rules(".boton--enlace { text-decoration: underline; }")
    )


def test_the_guard_rejects_a_boton_link_drawn_as_back_or_undo() -> None:
    sources = {
        "Back.tsx": '<BotonLink\n  to={HOME}\n  onClick={() => go()}\n  variant="back"\n>',
        "Undo.tsx": "<BotonLink to={HOME} variant={'undo'}>",
        "Link.tsx": '<BotonLink to={HOME} variant="link">x</BotonLink><Boton variant="back">',
    }
    assert back_or_undo_links(sources) == ["Back.tsx", "Undo.tsx"]


def test_the_guard_rejects_a_base_boton_without_text_decoration_none() -> None:
    assert not base_boton_sets_no_decoration(css_rules(".boton { color: red; }"))
    assert not base_boton_sets_no_decoration(css_rules(".boton { text-decoration: underline; }"))
    assert base_boton_sets_no_decoration(css_rules(".boton { text-decoration: none; }"))


def test_the_mark_exception_does_not_exempt_a_control_in_the_same_sheet() -> None:
    css = """
    .customer-search__mark { text-decoration: underline; }
    .customer-search .boton { text-decoration: underline; }
    .customer-search__row { box-shadow: 0 1px 0 var(--acento); }
    .customer-search .boton--enlace { text-decoration: underline; }
    """
    assert underline_offenders(css_rules(css)) == [
        ".customer-search .boton",
        ".customer-search__row",
        ".customer-search .boton--enlace",
    ]
