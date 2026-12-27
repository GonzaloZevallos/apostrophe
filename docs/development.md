# Development

How to run apostrophe on your machine, check it and change its schema. This page holds the
operational part of the [root README](../README.md); the rest of the docs start at
[docs/README.md](README.md).

## Run it

Needs [uv](https://docs.astral.sh/uv/) 0.12, and Node 24 for the front in `web/`.

```sh
cp .env.example .env          # then set APOSTROPHE_SECRET_KEY
uv venv --python 3.13
uv sync --locked --extra dev
npm --prefix web ci
npm --prefix web run build    # the front, served by the backend from web/dist
scripts/serve.sh              # http://localhost:8000, and every device on the network
```

Rebuild the front after pulling changes to `web/`. `scripts/serve.sh` refuses to start
without a build; `APOSTROPHE_WEB_DIST` points it elsewhere.

The database is created and migrated on startup (`apostrophe.db` by default). To reach it
from a phone, set `APOSTROPHE_PUBLIC_URL` to the computer's address on the network, for
example `http://192.168.0.10:8000`, so invitation links point there.

Open the first business:

```sh
scripts/invite-business.sh    # prints a link, valid once for 7 days
```

Open the link on the phone or the computer: it asks for the business's name, an email
and a password, and signs you in. From there, "Invitá a un socio" in Negocio makes a
link for a partner.

With `APOSTROPHE_API_DOCS=1`, the API is described at `http://localhost:8000/docs`; the page
is off otherwise. Read the warning in [.env.example](../.env.example) before turning it on.

Cada build escribe además `web/place-tables/<nombre del chunk>.json`, ignorado por git y fuera de
`web/dist`: nunca se sirve. Cada tabla lleva de una posición del código minificado a su
declaración en el fuente, con la forma
`{"places": ["src/api/stock.ts#getStock"], "lines": {"1": [[0, -1], [120, 0]]}}`: las líneas
generadas se cuentan desde 1 y las columnas desde 0, cada par es la columna donde empieza un
tramo y un índice en `places` (`-1` si el código no es de `web/src`), y el código fuera de toda
declaración es `#module`. El build borra las tablas de más de 30 días.

## Check it

```sh
uv run --no-project pytest -n auto
uv run --no-project ruff check .
uv run --no-project mypy app tests
```

The front, from `web/` (`npm ci` first):

```sh
npm --prefix web run typecheck
npm --prefix web run lint
npm --prefix web test
npx --prefix web playwright install chromium   # once
npm --prefix web run e2e                       # the browser against the real backend
```

Each e2e Playwright worker starts its own backend on its own free port, over its own
database (`web/e2e/fixtures.ts`, docs/adr/0040), so two checkouts can run it at the same
time and there is no variable to set. Run only one e2e at a time per checkout, though:
`web/dist` is shared. A port grabbed between picking it and binding it is retried three
times by the fixture; after that, rerun.

All of them run in CI and are what the agentic system runs (`.agentic/stack.yaml`). The guards worth knowing before adding a route or a table:

- `tests/test_gated_routes.py`: every route answers 401 without a session.
- `tests/test_business_isolation.py`: no route reaches another business's records.
- `tests/migrations/test_business_ownership.py`: every table carries `business_id`.
- `tests/architecture/`: the hexagon import rules.
- `tests/migrations/test_schema.py`: the migrations build exactly the declared tables.

### Refresh the e2e times

`scripts/e2e_times.json` holds the measured seconds of the e2e suite, for splitting it
across CI shards. To refresh it, pick a finished push to `master` run: it runs every suite,
while a pull request run may select only some. The run must have a single attempt
(`run_attempt` is 1), because a re-run mixes attempts, and no retried e2e test.

List its jobs, then download the log of every `e2e-shard (N)` job into a directory outside
the checkout. Logs are never committed.

```sh
gh api --paginate repos/GonzaloZevallos/apostrophe/actions/runs/<id>/jobs
gh api --allow-escape-sequences repos/GonzaloZevallos/apostrophe/actions/jobs/<job id>/logs > <log>
uv run --no-project python -m scripts.e2e_times --run <id> <log> [<log> ...]
```

Read what the command prints:

- `retried:` a test was retried, and the file was written all the same. Restore the file with
  git and use another run.
- `dropped:` a key of the old file is not in the new one. Check that each one is expected.

A newer run's times win: the command replaces the whole file, which is never merged or
edited by hand. Playwright prints minutes with one decimal, so a phone standard test is
known only to within 3 s. The docstring of `scripts/e2e_times.py` says what the command
refuses.

## Changing the schema

Declare the table in its capability's `adapters/tables.py` (listed in `app/tables.py`),
then generate the revision against a scratch database brought to the current head:

```sh
export APOSTROPHE_DATABASE_URL=sqlite:////tmp/apostrophe-schema.db
rm -f /tmp/apostrophe-schema.db
uv run --no-project alembic upgrade head
uv run --no-project alembic revision --autogenerate --rev-id 0002 -m "what it adds"
uv run --no-project ruff format app/migrations/versions
```

Read the generated file before committing it: autogenerate misses some changes.
