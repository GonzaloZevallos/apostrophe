"""The sample app: the built app on its own throwaway database, seeded with a business
like the design's own ("La Huerta"), for the agentic system's UX walkthrough and
screen comparisons (agentic-system ADR-0040).

    scripts/design/sample-app.sh [--port N] [--dir DIR] [--pinned]

Builds nothing itself (the shell wrapper builds `web/` first), starts the server, seeds
it through the API alone, prints the address and the user, and serves until stopped.
`sample.json` in its directory is written only once the seeding is done: a caller that
runs this in the background waits for that file, then reads the address and the ids.

    {"url": ..., "email": ..., "password": ..., "ids": {...},
     "accounts": {"<name>": {"email": ..., "password": ...}},
     "account_kinds": {"<name>": "open" | "ended"}}

The top-level `email`, `password` and `ids` are La Huerta's. `accounts` is always present
(`{}` when both account tuples are empty): one extra business per name, seeded like La
Huerta. An `open` account (`ONBOARDING_ACCOUNTS`) is still in Onboarding, so a screen that
ends the Onboarding ("Listo") can be reached once per business in one run. An `ended`
account (`ENDED_ONBOARDING_ACCOUNTS`) has its Onboarding ended over HTTP, through
`skip-rest`, after it is seeded, for the screens that need a business with its Onboarding
over. `account_kinds` has exactly the keys of `accounts`, and its values are the kinds of
`ACCOUNT_KINDS`, the same list as `account_kinds` in `screens.json`. An account carries no
`ids`: the ids are La Huerta's.
The data goes in over HTTP, never through the front: the front is what this app exists
to compare, so a redesigned screen must never break the seeding. Never touches the
human's own `apostrophe.db` or `.env`.

`--pinned` (screen images, GH-653) makes two runs show the same business on the same day: the
server is `tests.e2e_app:create_mobile_e2e_app` (a module path string handed to uvicorn, never
an import of `tests` from here), whose clock and Telegram adapter are fixed, and the operator
commands run through `python -m tests.e2e_app pinned ...` on the same instant. The seeding
date, and the facts' `today`, are that instant's date, asked of `pinned-date`. Without it
nothing here changes. Every process this file starts takes its argv from a builder below.
"""

from __future__ import annotations

import argparse
import http.cookiejar
import importlib.util
import json
import os
import secrets
import signal
import socket
import sqlite3
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from collections.abc import Callable
from contextlib import closing
from dataclasses import asdict, dataclass
from datetime import date, timedelta
from pathlib import Path
from types import ModuleType
from typing import TYPE_CHECKING, Any, Protocol

if TYPE_CHECKING:
    from sqlalchemy import Engine

REPO = Path(__file__).resolve().parents[2]
EMAIL = "vos@lahuerta.com"
PASSWORD = "muestra-de-la-huerta"
BUSINESS = "La Huerta"
# One extra business per "Listo" row of `screens.json`: reaching "Listo" ends a business's
# Onboarding for good (docs/adr/0036), so each capture of it needs a business of its own.
ONBOARDING_ACCOUNTS = (
    "listo",
    "listo_compu",
    "listo_oscuro",
    "listo_compu_oscuro",
    "listo_texto130",
)
# One extra business per capture whose Onboarding must be over: it is ended, always through
# `POST /onboarding-progress/skip-rest` and never by writing a row (`Inicio*`).
ENDED_ONBOARDING_ACCOUNTS = ("inicio",)
# Every kind the sample can write and the account names of each: `account_kinds` of
# `sample.json` is built from it, and `account_kinds` of `screens.json` must be the same set.
ACCOUNT_KINDS = {
    "open": ONBOARDING_ACCOUNTS,
    "ended": ENDED_ONBOARDING_ACCOUNTS,
}


class Api(Protocol):
    def call(self, method: str, path: str, body: object | None = None) -> Any: ...


def payment_of(api: Api, word: str) -> dict[str, object]:
    """The sale's `payment` for a word: `owing`, or paid with the business's method of that name."""
    if word == "owing":
        return {"kind": "owing"}
    methods = api.call("GET", "/api/payment-methods")
    chosen = next(method for method in methods if method["name"].lower() == word)
    return {"kind": "paid", "payment_method_id": chosen["id"]}


@dataclass(frozen=True)
class Line:
    variety: int
    quantity: str
    gift: bool = False


@dataclass(frozen=True)
class Account:
    """The sign-in of one extra business, written to `sample.json`'s `accounts`."""

    email: str
    password: str


@dataclass(frozen=True)
class Sample:
    """The ids a comparison needs to reach a screen showing one record."""

    debtor: int
    owing_sale: int
    vip: int
    sold_out: int
    low: int
    no_entries: int
    withdrawal: int
    entry: int
    archived: int


def seed(api: Api, today: date) -> Sample:
    """Every state the design's screens show: sales today and earlier, a gift, a VIP,
    a sale without a customer, two customers owing, a later payment, a variety sold
    out, one under its threshold, one never entered, expenses in two categories and a
    purchase this week, stock withdrawals of each reason (one past every lot of its
    variety, so it carries pending cost). Week-dependent figures sit on `today`, so the
    week is never empty whatever weekday it runs on."""

    def ago(days: int) -> str:
        return (today - timedelta(days=days)).isoformat()

    def this_month(days: int) -> str:
        # Gastos shows one month: an expense must never fall into the previous one.
        return (today - timedelta(days=min(days, today.day - 1))).isoformat()

    # A new business starts with both pricing rules off (docs/adr/0034); the design shows
    # a bulk price and a VIP customer, so the sample switches both on before any price
    # entry (an entry stores nothing for a rule that is off) and gives each bulk-priced
    # variety VIP price = bulk price, as the migration did for existing businesses.
    api.call("PUT", "/pricing-settings", {"is_bulk_pricing": True, "is_vip_customers": True})
    # The VIP type is made only by the migration and the import (docs/adr/0070), never over
    # the API, so the seed asks its runner to make it the import's way and then puts Mica in it.
    vip_type = ensure_vip_type(api)

    def variety(name: str, list_price: int, bulk: int | None = None) -> int:
        made: int = api.call("POST", "/api/products", {"name": name})["id"]
        api.call(
            "POST",
            f"/api/products/{made}/prices",
            {
                "effective_from": ago(40),
                "list_price": list_price,
                "bulk_price": bulk,
                "bulk_minimum": 5 if bulk is not None else None,
                "vip_price": bulk,
            },
        )
        return made

    gold = variety("24K Gold", 12_000, 10_000)
    cookies = variety("Golden Cookies", 14_000, 12_000)
    jack = variety("Sir Jack", 11_000)
    mango = variety("Mango Bomb", 15_000)

    def entry(when: str, variety_id: int, origin: str, quantity: str, cost: int | None) -> int:
        made: int = api.call(
            "POST",
            "/stock/entries",
            {
                "date": when,
                "product_id": variety_id,
                "origin": origin,
                "quantity": quantity,
                "total_cost": cost,
                "note": None,
            },
        )["id"]
        return made

    first_entry = entry(ago(40), gold, "purchase", "120", 600_000)
    entry(ago(40), cookies, "purchase", "40", 280_000)
    entry(ago(40), jack, "harvest", "10", None)
    entry(ago(0), gold, "purchase", "30", 150_000)
    # A negative adjustment (GH-70): 24K Gold goes to 133 g, its 2 g costed at
    # $ 10.000 from the same $ 5.000/g lots above — Inicio's Faltante de stock row
    # and Ganancia now carry this, and Stock shows the Ajuste entry.
    entry(ago(0), gold, "adjustment", "-2", None)
    api.call("PUT", f"/stock/products/{cookies}/threshold", {"quantity": "20"})

    def customer(name: str, phone: str, customer_type_id: int | None = None) -> int:
        made: int = api.call(
            "POST",
            "/customers",
            {
                "name": name,
                "phone": phone,
                "phone_country": "AR",
                "customer_type_id": customer_type_id,
            },
        )["id"]
        return made

    nico = customer("Nico Parra", "11 5555-0101")
    tincho = customer("Tincho Aguirre", "11 5555-0102")
    mica = customer("Mica Solano", "11 6033-7725", customer_type_id=vip_type)
    lu = customer("Lu Fernández", "11 5555-0104")

    def sale(
        when: str,
        customer_id: int | None,
        payment: str,
        lines: list[Line],
        shipping: int = 0,
        note: str | None = None,
    ) -> int:
        made: int = api.call(
            "POST",
            "/sales",
            {
                "date": when,
                "customer_id": customer_id,
                "shipping_charged": shipping,
                "note": note,
                "payment": payment_of(api, payment),
                "lines": [
                    {
                        "product_id": line.variety,
                        "quantity": line.quantity,
                        "gift": line.gift,
                        "special_price": None,
                    }
                    for line in lines
                ],
            },
        )["id"]
        return made

    owing = sale(ago(19), nico, "owing", [Line(gold, "2")], shipping=1_000)
    sale(ago(19), nico, "cash", [Line(cookies, "1")])
    sale(ago(12), tincho, "cash", [Line(cookies, "8")])
    sale(ago(10), lu, "transfer", [Line(jack, "3")])
    sale(ago(5), None, "cash", [Line(jack, "5")], note="Pasó por el local")
    sale(ago(3), None, "cash", [Line(cookies, "9")])
    sale(ago(1), tincho, "owing", [Line(jack, "1")], shipping=1_000)
    sale(
        ago(0),
        mica,
        "transfer",
        [Line(gold, "10"), Line(cookies, "2"), Line(jack, "1", gift=True)],
        shipping=6_000,
    )
    sale(ago(0), None, "cash", [Line(gold, "3")])
    sale(ago(0), lu, "cash", [Line(cookies, "2")])

    def withdrawal(
        when: str, reason: str, lines: list[tuple[int, str]], note: str | None = None
    ) -> int:
        reason_ids = {r["name"]: r["id"] for r in api.call("GET", "/api/withdrawal-reasons")}
        made: int = api.call(
            "POST",
            "/stock/withdrawals",
            {
                "date": when,
                "reason_id": reason_ids[reason],
                "note": note,
                "lines": [{"product_id": v, "quantity": quantity} for v, quantity in lines],
            },
        )["id"]
        return made

    # Stock withdrawals (GH-83): Golden Cookies, the variety the comparisons open, gets a
    # promotion and an own use today, costed from its lot at $ 7.000/g, and an older
    # promotion so its "Ver todas" has more than three rows; it stays under its threshold.
    # Sir Jack is already sold out, so the own-use gram taken from it is beyond every lot:
    # pending cost. Today is in this week and this month whatever weekday it runs on.
    promotion = withdrawal(ago(0), "Marketing", [(cookies, "3")], note="Fiesta de Caro")
    withdrawal(ago(2), "Marketing", [(cookies, "2")])
    withdrawal(ago(0), "Own use", [(cookies, "2"), (jack, "1")])

    api.call(
        "POST",
        f"/customers/{nico}/payments",
        {
            "paid_on": ago(2),
            "amount": 5_000,
            "payment_method_id": payment_of(api, "cash")["payment_method_id"],
        },
    )

    def category(name: str) -> int:
        # A new business starts with its default categories; only a missing one is made.
        for existing in api.call("GET", "/expense-categories"):
            if existing["name"].casefold() == name.casefold():
                found: int = existing["id"]
                return found
        made: int = api.call("POST", "/expense-categories", {"name": name})["id"]
        return made

    packaging = category("Packaging")
    shipping_category = category("Envíos")
    api.call(
        "POST",
        "/expenses",
        {"spent_on": ago(0), "category_id": packaging, "amount": 8_000, "detail": "Bolsitas zip"},
    )
    api.call(
        "POST",
        "/expenses",
        {
            "spent_on": this_month(2),
            "category_id": shipping_category,
            "amount": 4_500,
            "detail": "Cadete a Caballito",
        },
    )

    for variety_id, emoji, indica, aroma in (
        (gold, "🌟", 60, "Cítrico y dulce"),
        (cookies, "🍪", 70, "Galletita y vainilla"),
        (jack, "🌲", 30, "Pino y limón"),
    ):
        api.call(
            "PUT",
            f"/catalog/products/{variety_id}",
            {"shown": True, "emoji": emoji, "indica_share": indica, "aroma": aroma},
        )

    # The one archived variety (GH-131), last: its catalog attributes are read-only once it
    # is archived. Hidden, with a price, a threshold and a single opening-stock entry with
    # no cost on the day the sample's history starts, so no period figure moves.
    archived = variety("Blue Dream", 13_000)
    api.call(
        "PUT",
        f"/catalog/products/{archived}",
        {"shown": False, "emoji": "🫐", "indica_share": 40, "aroma": "Frutos rojos"},
    )
    api.call("PUT", f"/stock/products/{archived}/threshold", {"quantity": "15"})
    entry(ago(40), archived, "opening_stock", "25", None)
    api.call("POST", f"/api/products/{archived}/archive")

    return Sample(
        debtor=nico,
        owing_sale=owing,
        vip=mica,
        sold_out=jack,
        low=cookies,
        no_entries=mango,
        withdrawal=promotion,
        entry=first_entry,
        archived=archived,
    )


WORST = 999_999_999
# One word with no break and no trailing space: a name cut at 60 never loses a character.
LONG_NAME = "Larguísimo" * 6


def stretch(api: Api, today: date) -> None:
    """The phone check's worst case on top of `seed` (GH-80): a 60-character business,
    customer, variety and category, a sale of $ 999.999.999, and the month's Ganancia and
    Caja both reading -$ 999.999.999. Only `scripts/design/mobile_seed.py` calls it:
    `main` never does, so the design comparisons keep their own data."""

    def named(prefix: str) -> str:
        return (prefix + " " + LONG_NAME)[:60]

    assert len(named("Cliente")) == 60 == len(LONG_NAME)
    api.call("PATCH", "/business", {"name": named("Negocio")})
    category: int = api.call("POST", "/expense-categories", {"name": named("Categoría")})["id"]
    variety: int = api.call("POST", "/api/products", {"name": named("Variedad")})["id"]
    api.call(
        "POST",
        f"/api/products/{variety}/prices",
        {
            "effective_from": (today - timedelta(days=40)).isoformat(),
            "list_price": WORST,
            "bulk_price": None,
            "bulk_minimum": None,
        },
    )
    when = today.isoformat()
    api.call(
        "POST",
        "/stock/entries",
        {
            "date": when,
            "product_id": variety,
            "origin": "purchase",
            "quantity": "1",
            "total_cost": 1,
            "note": None,
        },
    )
    customer: int = api.call(
        "POST",
        "/customers",
        {
            "name": named("Cliente"),
            "phone": "11 5555-0199",
            "phone_country": "AR",
            "channel": None,
            "vip": False,
        },
    )["id"]
    api.call(
        "POST",
        "/sales",
        {
            "date": when,
            "customer_id": customer,
            "shipping_charged": 0,
            "note": None,
            "payment": payment_of(api, "cash"),
            "lines": [
                {"product_id": variety, "quantity": "1", "gift": False, "special_price": None}
            ],
        },
    )

    def month() -> dict[str, int]:
        found: dict[str, int] = api.call("GET", "/panel")["periods"]["month"]
        return found

    before = month()
    # Profit = sales - cost - expenses; cash = collected - expenses - purchases. One
    # expense lands the profit, one purchase of a variety nobody sells lands the cash.
    expense = before["profit"] + WORST
    api.call(
        "POST",
        "/expenses",
        {"spent_on": when, "category_id": category, "amount": expense, "detail": "Todo el negocio"},
    )
    purchase = before["cash"] - before["profit"]
    if purchase > 0:
        spare: int = api.call("POST", "/api/products", {"name": "Variedad sin ventas"})["id"]
        api.call(
            "POST",
            "/stock/entries",
            {
                "date": when,
                "product_id": spare,
                "origin": "purchase",
                "quantity": "1",
                "total_cost": purchase,
                "note": None,
            },
        )


def ensure_vip_type(api: Api) -> int:
    """The id of the signed-in business's VIP type, made if it has none. The runner's `Api`
    provides `ensure_vip_type()` (it holds the way to the database); one without it cannot seed."""
    ensure = getattr(api, "ensure_vip_type", None)
    if not callable(ensure):
        raise SystemExit("sample-app: this Api cannot make the business's VIP type")
    made: int = ensure()
    return made


def ensure_vip_type_on(engine: Engine, api: Api) -> int:
    """The VIP type of the business `api` is signed in to, through the import's own port
    (`VipTypeImport.ensure_vip_type`, docs/adr/0070) on `engine`'s database."""
    if str(REPO) not in sys.path:
        sys.path.insert(0, str(REPO))
    from sqlalchemy import text
    from sqlalchemy.orm import Session

    importlib.import_module("app.tables")  # every table on the metadata, as the app has it
    from app.customer_types.adapters.import_port import VipTypeImport

    email = api.call("GET", "/auth/me")["email"]
    with Session(engine) as session:
        business = session.scalar(
            text("SELECT business_id FROM app_user WHERE email = :email"), {"email": email}
        )
        if business is None:
            raise SystemExit("sample-app: the signed-in account has no business")
        return VipTypeImport(session, business).ensure_vip_type(session)


class HttpApi:
    """The seed's `Api` over the running server, keeping its session cookie. `database_url`
    (default: `APOSTROPHE_DATABASE_URL`) is the server's database, where the VIP type is made."""

    def __init__(self, base: str, database_url: str | None = None) -> None:
        self.base = base
        self.database_url = database_url
        self.jar = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar))

    def call(self, method: str, path: str, body: object | None = None) -> Any:
        if str(REPO) not in sys.path:
            sys.path.insert(0, str(REPO))
        from app.front_header import FRONT_HEADER_NAME, FRONT_HEADER_VALUE

        data = None if body is None else json.dumps(body).encode()
        headers = {"Content-Type": "application/json"}
        if method != "GET":
            headers[FRONT_HEADER_NAME] = FRONT_HEADER_VALUE
        request = urllib.request.Request(
            self.base + path, data=data, method=method, headers=headers
        )
        try:
            with self.opener.open(request) as response:
                raw = response.read()
        except urllib.error.HTTPError as refused:
            detail = refused.read().decode(errors="replace")
            raise SystemExit(f"sample-app: {method} {path} -> {refused.code} {detail}") from refused
        return json.loads(raw) if raw else None

    def ensure_vip_type(self) -> int:
        url = self.database_url or os.environ.get("APOSTROPHE_DATABASE_URL")
        if url is None:
            raise SystemExit("sample-app: no database to make the VIP type in")
        if str(REPO) not in sys.path:
            sys.path.insert(0, str(REPO))
        from sqlalchemy import create_engine

        engine = create_engine(url)
        try:
            return ensure_vip_type_on(engine, self)
        finally:
            engine.dispose()


# The argv of every process this file starts, one pure builder each (`pinned` selects the fixed
# calendar). A call site of `subprocess.run` or `subprocess.Popen` never writes a list of its own.
PINNED_FACTORY = "tests.e2e_app:create_mobile_e2e_app"
PINNED_MODULE = "tests.e2e_app"


def server_command(pinned: bool, port: int) -> list[str]:
    """The uvicorn that serves the sample. Pinned, the factory is the phone check's app, named
    as a string: uvicorn imports it, this file never does."""
    return [
        "uv",
        "run",
        "--no-project",
        "uvicorn",
        PINNED_FACTORY if pinned else "app.main:create_app",
        "--factory",
        "--host",
        "127.0.0.1",
        "--port",
        str(port),
        "--no-access-log",
    ]


def operator_command(pinned: bool, *command: str) -> list[str]:
    """The operator's accounts command line; pinned, the same one on the pinned instant."""
    if pinned:
        return ["uv", "run", "--no-project", "python", "-m", PINNED_MODULE, "pinned", *command]
    return ["uv", "run", "--no-project", "python", "-m", "app.accounts.adapters.cli", *command]


def import_command(pinned: bool, business: int, workbook: Path, *, dry_run: bool) -> list[str]:
    """The Spreadsheet import. Unpinned, `scripts/import-spreadsheet.sh`. Pinned, the same
    importer module with the same arguments on the pinned instant, without that script's
    `.env` sourcing: a pinned run never reads `.env`."""
    if pinned:
        command = ["uv", "run", "--no-project", "python", "-m", PINNED_MODULE, "pinned-import"]
    else:
        command = [str(REPO / "scripts" / "import-spreadsheet.sh")]
    command += [str(business), str(workbook)]
    if dry_run:
        command.append("--dry-run")
    return command


def pinned_date_command() -> list[str]:
    """Prints the pinned instant's date, the one `tests.e2e_app` declares."""
    return ["uv", "run", "--no-project", "python", "-m", PINNED_MODULE, "pinned-date"]


def sample_today(env: dict[str, str], pinned: bool) -> date:
    """The day the sample is seeded on: the machine's, or, pinned, the pinned instant's."""
    if not pinned:
        return date.today()
    out = subprocess.run(
        pinned_date_command(), cwd=REPO, env=env, check=True, capture_output=True, text=True
    ).stdout
    return date.fromisoformat(out.strip())


def token_from(url: str) -> str:
    """An invitation's token: the last segment of the link the app prints or answers."""
    return url.rstrip("/").rsplit("/", 1)[-1]


def operator_link(env: dict[str, str], *command: str, pinned: bool = False) -> str:
    """The token of a link minted by the operator's own command
    (`app.accounts.adapters.cli`), run the way `scripts/invite-business.sh` and
    `scripts/reset-password.sh` run it: never a row inserted by hand."""
    first_line = subprocess.run(
        operator_command(pinned, *command),
        cwd=REPO,
        env=env,
        check=True,
        capture_output=True,
        text=True,
    ).stdout.split("\n")[0]
    return token_from(first_line)


def new_business_token(env: dict[str, str], *, pinned: bool = False) -> str:
    """A new-business invitation, issued the way `scripts/invite-business.sh` does."""
    return operator_link(env, "invite-business", pinned=pinned)


def reset_token(env: dict[str, str], email: str, *, pinned: bool = False) -> str:
    """A reset link for `email`, issued the way `scripts/reset-password.sh` does."""
    return operator_link(env, "reset-password", email, pinned=pinned)


def onboarding_accounts(
    env: dict[str, str], base: str, today: date, *, pinned: bool = False
) -> dict[str, Account]:
    """One extra business per `ONBOARDING_ACCOUNTS` name, each opened the way a new user
    opens one (the operator's invitation, then accepting it over HTTP), seeded exactly like
    La Huerta, and left with its Onboarding open. Each signs in on its own `HttpApi`, so
    its session cookie never mixes with another business's."""
    accounts: dict[str, Account] = {}
    for name in ONBOARDING_ACCOUNTS:
        account = Account(email=name.replace("_", "-") + "@lahuerta.com", password=PASSWORD)
        api = HttpApi(base, env.get("APOSTROPHE_DATABASE_URL"))
        api.call(
            "POST",
            f"/invitations/{new_business_token(env, pinned=pinned)}/accept",
            {"email": account.email, "password": account.password, "business_name": BUSINESS},
        )
        api.call("POST", "/auth/login", {"email": account.email, "password": account.password})
        seed(api, today)
        accounts[name] = account
    return accounts


def business_id_of(db_path: Path, email: str) -> int:
    """The id of the business `email` belongs to, read from the sample's own database.
    Read-only: the connection is opened for reading and never writes."""
    with closing(sqlite3.connect(f"{db_path.as_uri()}?mode=ro", uri=True, timeout=30)) as conn:
        found = conn.execute(
            "SELECT business_id FROM app_user WHERE email = ?", (email,)
        ).fetchone()
    if found is None:
        raise SystemExit("sample-app: an account has no business in the sample's database")
    business: int = found[0]
    return business


def load_import_workbook() -> ModuleType:
    """The sibling `import_workbook.py`, loaded by its path: this file runs as a script
    (`scripts/design/` is then on `sys.path`) and is also loaded by path by its tests."""
    path = Path(__file__).with_name("import_workbook.py")
    spec = importlib.util.spec_from_file_location("import_workbook", path)
    if spec is None or spec.loader is None:
        raise SystemExit("sample-app: import_workbook.py cannot be loaded")
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


# What the import's report prints when something is wrong or left out, as `report.py`
# writes it. The sample looks for these headings and never echoes the report.
REPORT_PROBLEM_HEADINGS = (
    "Blocking problems:",
    "Left out as unfinished:",
    "Total mismatches (sheet vs. recomputed):",
)


def end_onboarding(api: Api) -> None:
    """Ends the signed-in business's Onboarding through the app's own skip-rest, then checks
    that the app agrees: over, and no first-run element. Any other answer stops the sample
    run, with a message that holds no data."""
    if api.call("POST", "/onboarding-progress/skip-rest").get("over") is not True:
        raise SystemExit("sample-app: the Onboarding did not end")
    if api.call("GET", "/onboarding-progress").get("over") is not True:
        raise SystemExit("sample-app: the Onboarding did not end")
    shown = api.call("GET", "/first-run")
    if shown.get("kind") != "none" or shown.get("import_notice") is not False:
        raise SystemExit("sample-app: the ended account still shows a first-run element")


def open_ended_account(api: Api, open_business: Callable[[Api], Account], today: date) -> Account:
    """A business opened by `open_business` (the invitation accepted over `api`), signed in,
    seeded exactly like La Huerta and, last, with its Onboarding ended."""
    account = open_business(api)
    api.call("POST", "/auth/login", {"email": account.email, "password": account.password})
    seed(api, today)
    end_onboarding(api)
    return account


def ended_onboarding_accounts(
    env: dict[str, str], base: str, today: date, *, pinned: bool = False
) -> dict[str, Account]:
    """One extra business per `ENDED_ONBOARDING_ACCOUNTS` name, opened the way a new user
    opens one, seeded exactly like La Huerta and left with its Onboarding ended. Each signs
    in on its own `HttpApi`, so its session cookie never mixes with another business's."""
    accounts: dict[str, Account] = {}
    for name in ENDED_ONBOARDING_ACCOUNTS:

        def accept_invitation(api: Api, name: str = name) -> Account:
            account = Account(email=name.replace("_", "-") + "@lahuerta.com", password=PASSWORD)
            api.call(
                "POST",
                f"/invitations/{new_business_token(env, pinned=pinned)}/accept",
                {
                    "email": account.email,
                    "password": account.password,
                    "business_name": BUSINESS,
                },
            )
            return account

        accounts[name] = open_ended_account(
            HttpApi(base, env.get("APOSTROPHE_DATABASE_URL")), accept_invitation, today
        )
    return accounts


def free_port() -> int:
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        port: int = probe.getsockname()[1]
        return port


def wait_until_up(base: str, server: subprocess.Popen[bytes]) -> None:
    for _ in range(120):
        if server.poll() is not None:
            raise SystemExit("sample-app: the server exited before answering /health")
        try:
            with urllib.request.urlopen(base + "/health"):
                return
        except OSError:
            time.sleep(0.5)
    raise SystemExit("sample-app: /health never answered")


def server_env(base: str, workdir: Path) -> dict[str, str]:
    """The environment of the sample's server and of its operator commands: the shell's own
    without any `APOSTROPHE_*`, plus the sample's. The workdir is made absolute because the
    server runs from the repository, where a relative path would name another directory."""
    workdir = workdir.resolve()
    return {
        **{k: v for k, v in os.environ.items() if not k.startswith("APOSTROPHE_")},
        "APOSTROPHE_SECRET_KEY": secrets.token_hex(16),
        "APOSTROPHE_DATABASE_URL": f"sqlite:///{workdir / 'sample.db'}",
        "APOSTROPHE_ERROR_RECORDS_DIR": str(workdir / "error-records"),
        "APOSTROPHE_PUBLIC_URL": base,
        "APOSTROPHE_WEB_DIST": "web/dist",
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="sample-app")
    parser.add_argument("--port", type=int, default=0, help="default: a free one")
    parser.add_argument("--dir", type=Path, default=None, help="default: a new temp dir")
    parser.add_argument(
        "--pinned",
        action="store_true",
        help="serve the phone check's app on its pinned instant, so two runs show the same day",
    )
    args = parser.parse_args(argv)
    names = tuple(ACCOUNT_KINDS.values())
    if len({name for group in names for name in group}) != sum(len(group) for group in names):
        raise SystemExit("sample-app: an account has more than one kind")

    workdir = Path(args.dir or tempfile.mkdtemp(prefix="apostrophe-sample-")).resolve()
    workdir.mkdir(parents=True, exist_ok=True)
    port = args.port or free_port()
    base = f"http://127.0.0.1:{port}"
    env = server_env(base, workdir)
    pinned: bool = args.pinned
    server = subprocess.Popen(
        server_command(pinned, port),
        cwd=REPO,
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=(workdir / "server.log").open("wb"),
    )

    def stop(*_: object) -> None:
        server.terminate()
        server.wait(timeout=10)
        sys.exit(0)

    signal.signal(signal.SIGTERM, stop)
    signal.signal(signal.SIGINT, stop)
    try:
        wait_until_up(base, server)
        token = new_business_token(env, pinned=pinned)
        api = HttpApi(base, env.get("APOSTROPHE_DATABASE_URL"))
        api.call(
            "POST",
            f"/invitations/{token}/accept",
            {"email": EMAIL, "password": PASSWORD, "business_name": BUSINESS},
        )
        api.call("POST", "/auth/login", {"email": EMAIL, "password": PASSWORD})
        today = sample_today(env, pinned)
        sample = seed(api, today)
        links = {
            # Unused, so their screens can be compared: one opens a new business, the
            # other joins La Huerta.
            "new_business_token": new_business_token(env, pinned=pinned),
            # Pinned, the server's clock is the pinned one, so this token is pinned too.
            "join_token": token_from(api.call("POST", "/invitations")["url"]),
            # A live reset link for the sample's user, so the reset screen can be compared.
            "reset_token": reset_token(env, EMAIL, pinned=pinned),
        }
        open_accounts = onboarding_accounts(env, base, today, pinned=pinned)
        ended_accounts = ended_onboarding_accounts(env, base, today, pinned=pinned)
    except BaseException:
        server.terminate()
        raise

    accounts = {**open_accounts, **ended_accounts}
    facts = {
        "url": base,
        "email": EMAIL,
        "password": PASSWORD,
        # The day the sample is seeded on: the capture's fake clock reads it, never the wall clock.
        "today": today.isoformat(),
        "ids": {**asdict(sample), **links},
        "accounts": {name: asdict(account) for name, account in accounts.items()},
        "account_kinds": {
            name: kind
            for kind, group in ACCOUNT_KINDS.items()
            for name in group
            if name in accounts
        },
    }
    (workdir / "sample.json").write_text(json.dumps(facts, indent=2), encoding="utf-8")
    print(f"url: {base}")
    print(f"email: {EMAIL}")
    print(f"password: {PASSWORD}")
    print(f"facts: {workdir / 'sample.json'}", flush=True)
    server.wait()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
