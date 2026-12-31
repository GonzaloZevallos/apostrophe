# apostrophe

**English** · [Español](README.es.md)

[![CI](https://github.com/GonzaloZevallos/apostrophe/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/GonzaloZevallos/apostrophe/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
![Python 3.13](https://img.shields.io/badge/python-3.13-blue.svg)
![React 19](https://img.shields.io/badge/react-19-blue.svg)
[![Built by agentic-system](https://img.shields.io/badge/built%20by-agentic--system-1f6f4a.svg)](https://github.com/GonzaloZevallos/agentic-system)

A phone-first sales CRM for small businesses: customers, sales, who owes you what, stock,
expenses and results. I don't write most of its code. My multi-agent system,
[agentic-system](https://github.com/GonzaloZevallos/agentic-system), does: it takes a GitHub
issue and turns it into a reviewed, tested pull request.

<table>
  <tr>
    <td><img src="docs/design/redesign/01-hoy.png" alt="Today: sales, money in, orders, who owes you" width="190"></td>
    <td><img src="docs/design/redesign/07-nueva-venta.png" alt="New sale" width="190"></td>
    <td><img src="docs/design/redesign/09-clientes-te-deben.png" alt="Customers who owe you, by age" width="190"></td>
    <td><img src="docs/design/redesign/13-hoy-oscuro.png" alt="Today, dark mode" width="190"></td>
  </tr>
  <tr>
    <td colspan="4"><img src="docs/design/redesign/compu/01-hoy.png" alt="Today on the computer" width="784"></td>
  </tr>
</table>

<sub>These are the approved redesign screens (phone at 390 px, computer at 1440 px, light
and dark), drawn in Spanish with example data. The system is building them now, in epic
[#494](https://github.com/GonzaloZevallos/apostrophe/issues/494). Heads up: the app today
is in English and doesn't look like this yet. Spanish as a second language is
[#317](https://github.com/GonzaloZevallos/apostrophe/issues/317).</sub>

## Why it exists

It started with a friend's small shop. It sells products by unit and by weight to a few
dozen regular customers, who order over Telegram or WhatsApp. The owner needed four things
that are easy to get wrong and cost money when they are:

- Payments that keep their date, partial ones included.
- One record per customer, so one person never turns into two debtors.
- One sale per order, however many products it has.
- Profit that holds the week new stock comes in.

From there it grew into a sales CRM: each customer's history and balance, sales, stock,
expenses and results in one place. One install runs several businesses and their data
never mixes. I build it for the owner, on the phone, between orders. It works on a computer
too, but when there's a trade-off, the phone wins.

## What it does

Shipped:

- **Sales.** Record an order in a few taps: products, quantities, customer, how they paid.
  Each line is priced from that day's prices and keeps that price, so a later change never
  rewrites what you charged.
- **Money owed and payments.** Partial or full payments, on the day or weeks later, with
  the payment methods the business actually takes. Each customer has a balance and an
  "owing since" date.
- **Customers.** Identified by phone number within the business, found by name or number.
- **Stock.** Purchases, own production and counts per product, with cost, and a warning before
  something runs out.
- **Expenses and results.** Sales, cost, expenses, profit and actual cash for a day, a
  week or a month, side by side. An analysis screen shows what makes money over time.
- **Pricing.** Price history per product, plus optional rules like bulk and VIP prices.
- **Catalog.** A price list built from today's prices and stock, ready to share. Each
  business can have its own Telegram bot that keeps the catalog pinned in its chat, after
  a test send to the owner.
- **Multi-business isolation.** Sign-in by invitation only. No user, link or error reveals
  another business's data, or even that it exists. Tests check this on every route.
- **No assumptions about the business.** Units, currency symbol, decimals and payment
  methods are settings with neutral defaults. No hard-coded business type.
- **Onboarding.** A short guided setup.
- **Light and dark**, following the phone's setting.

Planned (open issues): the full redesign above ([#494](https://github.com/GonzaloZevallos/apostrophe/issues/494)),
order states ([#326](https://github.com/GonzaloZevallos/apostrophe/issues/326)),
promotions ([#411](https://github.com/GonzaloZevallos/apostrophe/issues/411)),
a customizable analysis on a reports module ([#321](https://github.com/GonzaloZevallos/apostrophe/issues/321)),
customers ordering from a Telegram Mini App ([#325](https://github.com/GonzaloZevallos/apostrophe/issues/325)),
Spanish ([#317](https://github.com/GonzaloZevallos/apostrophe/issues/317)) and putting it
online ([#12](https://github.com/GonzaloZevallos/apostrophe/issues/12)).

Left out on purpose: roles inside a business, card payments, invoices and taxes.


## Built by agents

This repo is the second product of [agentic-system](https://github.com/GonzaloZevallos/agentic-system),
a development system I'm building on LangGraph and the Claude Agent SDK. How a change gets in:

1. A capability starts as a GitHub issue labelled `agentic`. I write it, or the system's
   PM role proposes it.
2. The system picks it up. Product roles write the spec (jobs, edge cases, screens), a
   Tech Lead splits it into subtasks, Developers implement them in parallel, and the Tech
   Lead reviews each one against the spec and the repo's standards. When it touches UI, the
   built screens are captured next to the design and compared.
3. It opens a pull request from an `agentic/<issue>` branch. CI has to be green on the
   reviewed head before it merges.
4. I step in for product decisions and escalations. The rules I set along the way are
   written down as owner's decisions, so the system applies them next time.

```mermaid
flowchart LR
  I["GitHub issue<br/>label: agentic"] --> P["Product roles<br/>spec, flows, screens"]
  P --> T["Tech Lead<br/>plan + subtasks"]
  T --> D["Developers<br/>in parallel"]
  D --> R["Tech Lead review<br/>+ design comparison"]
  R -->|changes| D
  R --> PR["Pull request<br/>agentic/&lt;issue&gt;"]
  PR --> CI["CI: ci-ok"]
  CI --> M["merge to master"]
  P -.->|questions| O(("me"))
  R -.->|escalations| O
```

The numbers, as of **2026-11-19** (first commit 2026-10-02):

| | |
|---|---|
| Pull requests merged | **344**, of which **329** (96%) came from `agentic/*` branches |
| Issues closed as completed | **361**, of which **358** carry the `agentic` label |
| Commits on `master` | **4,137**, of which **3,674** (89%) are authored by `agentic-system` |
| Architecture decision records | **94** in [`docs/adr/`](docs/adr/) |
| Tests | **7,354** pytest, **3,914** Vitest, **52** Playwright spec files |

<sub>How they were counted: merged PRs from `gh api repos/GonzaloZevallos/apostrophe/pulls?state=closed`
(filtered by `merged_at` and head branch); issues from `gh api …/issues?state=closed`
(excluding PRs, `state_reason == completed`); commits with `git log origin/master --format=%an`;
tests with `pytest --collect-only`, `vitest list` and the files in `web/e2e/`.</sub>

The hard part, and where most of my work on the system went: keeping the agents on the
spec, getting review to find real problems with evidence, keeping the tests fast enough that
they aren't the bottleneck, and keeping the UI on the approved design.

## Stack and architecture

- **Backend:** Python 3.13, FastAPI, SQLAlchemy 2, Alembic, Pydantic. SQLite locally.
  libSQL (Turso) is the plan for hosting.
- **Frontend:** React 19, Vite, TanStack Query, React Router, i18next. Phone first.
- **Shape:** one hexagon per capability under `app/` (`domain`, `application`, `adapters`),
  with the import rules enforced by tests in `tests/architecture/`.

```mermaid
flowchart LR
  U["Owner<br/>phone or computer"] --> W["React SPA<br/>web/"]
  W -->|JSON API| A["FastAPI<br/>app/"]
  subgraph A2 ["one hexagon per capability"]
    S["sales · payments · customers · stock<br/>expenses · results · catalog · accounts …"]
  end
  A --> A2
  A2 --> DB[("SQLite / libSQL<br/>every row has business_id")]
  A2 --> TG["Telegram Bot API<br/>pinned catalog"]
```

More in [docs/architecture/](docs/architecture/README.md) (Spanish).

## Quality bar

CI runs all of this on every pull request, and one job, `ci-ok`, gates the merge:

- `ruff` and strict `mypy` on the backend, typecheck and lint on the frontend. Nothing is
  silenced: the system refuses edits that add `# type: ignore`, `noqa` or `@ts-ignore`.
- pytest, Vitest and Playwright end-to-end tests against the real backend, with coverage.
- A scan of the change's commits for leaked keys and of the npm dependencies it brings in for high or critical advisories, repeated every week over master's history.
- Know these before adding a route or a table:
  - `tests/test_gated_routes.py`: every route answers 401 without a session.
  - `tests/test_business_isolation.py`: no route reaches another business's records.
  - `tests/migrations/test_business_ownership.py`: every table carries `business_id`.
  - `tests/architecture/`: the hexagon import rules.
  - `tests/migrations/test_schema.py`: the migrations build exactly the declared tables.
- Docs checks: generated architecture docs and API reference, link checks, and every doc
  page within two clicks of [docs/README.md](docs/README.md).
- Design fidelity: [design capture](docs/product/design-capture.md) shoots the design file
  and the built app side by side for each registered screen.

## Run it locally

Needs [uv](https://docs.astral.sh/uv/) 0.12 and Node 24.

```sh
cp .env.example .env          # then set APOSTROPHE_SECRET_KEY
uv venv --python 3.13
uv sync --locked --extra dev
npm --prefix web ci
npm --prefix web run build    # the front, served by the backend from web/dist
scripts/serve.sh              # http://localhost:8000
scripts/invite-business.sh    # prints a one-time link to open the first business
scripts/list-errors.sh        # lists recorded errors, grouped by kind and place
```

A successful `scripts/list-errors.sh` does not mean there are no errors: read what it prints.

Before updating: if your `APOSTROPHE_TRUSTED_PROXIES` trusts every address, correct it
(see `.env.example`), or the app will not start.

The API documentation (`/docs`, `/redoc` and `/openapi.json`) is off. `APOSTROPHE_API_DOCS=1`
turns it on. Warning: anyone who can reach the app then sees it, without signing in, through
a tunnel too.

Each Error record names the release that was running: the git commit the code was at when the
app started. `scripts/serve.sh` takes it from git, so `APOSTROPHE_RELEASE` is normally left
unset: git's answer wins over it, and a value left by hand goes stale at the next update. A
record says `unknown` when git could not answer, or the app was started another way, and no
valid value (7 to 40 lowercase hex characters) was given. The records are kept in
`APOSTROPHE_ERROR_RECORDS_DIR`, by default `~/apostrophe-error-records`; only one running app
may use a directory.

The full guide (reaching it from a phone, running every check, changing the schema) is in
[docs/development.md](docs/development.md).

It isn't online yet ([#12](https://github.com/GonzaloZevallos/apostrophe/issues/12)). The
encrypted daily copy exists as a command the owner runs or schedules; Render, Turso and
UptimeRobot are the planned hosting. Both are written up in
[deploy/README.md](deploy/README.md).

## Reach it from outside through a Cloudflare Tunnel

The home network over plain http and a Cloudflare Tunnel over https work at the same time.
`cloudflared` runs on the same computer and system as the app:

```sh
cloudflared tunnel --url http://localhost:8000
```

Set these two in `.env`, the second to the tunnel's https address, and restart the app:

```sh
APOSTROPHE_TRUSTED_PROXIES=127.0.0.1/32
APOSTROPHE_PUBLIC_URL=https://<the tunnel's address>
```

Never use that proxy value on the published install, and never list your home network.

- **Quick tunnel** (a new address on every restart of `cloudflared`): signing in needs no
  edit after a restart. Sellers sign in again at the new address, and unopened links with
  the old address must be issued again.
  Before issuing new links, set `APOSTROPHE_PUBLIC_URL` to the new address and restart the app.
- **Named tunnel**: the address is set once, so neither cost applies.
- Opening a new link needs the tunnel up, even at home.
- Home devices are covered at addresses in `10.0.0.0/8`, `172.16.0.0/12` and `192.168.0.0/16`. On the computer itself, use its network address instead of `localhost`.

Check it by hand:

1. Sign in through the tunnel: the browser's developer tools show the session cookie as
   `Secure`.
2. From one network (mobile data, say) fail to sign in 20 times with made-up emails, then
   sign in from another network: it still works. The first one stays locked for 15 minutes.

## Docs

- [BRIEF.md](BRIEF.md): what it is and who it's for.
- [CONTEXT.md](CONTEXT.md): the domain language, mandatory in code and issues.
- [CODING_STANDARDS.md](CODING_STANDARDS.md), [DESIGN_STANDARDS.md](DESIGN_STANDARDS.md),
  [WRITING_STANDARDS.md](WRITING_STANDARDS.md).
- [docs/README.md](docs/README.md): how each capability behaves (`docs/product/`), the
  architecture and the ADRs. Most of it is in Spanish.

## About me

I'm Gonzalo Zevallos ([@GonzaloZevallos](https://github.com/GonzaloZevallos)). I design and
build agentic development systems and use them to ship real products, like this one. I'm
open to AI / agentic engineering roles.

## License

[MIT](LICENSE)
