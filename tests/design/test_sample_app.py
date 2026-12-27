"""The sample app's data (agentic-system ADR-0040): seeded through the API alone, never
through the front it exists to compare, so a redesigned screen cannot break it. Every
state the design's screens show has to exist after seeding."""

import ast
import importlib.util
import io
import json
import os
import sqlite3
import subprocess
import sys
import threading
import time
import urllib.request
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
from types import ModuleType, SimpleNamespace
from typing import Any, cast

import pytest
import uvicorn
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.db import make_engine
from app.front_header import FRONT_HEADER_NAME, FRONT_HEADER_VALUE
from app.main import create_app
from app.settings import Settings
from tests.conftest import FRONT_HEADERS, NOW, PASSWORD, TEST_HASHER, TODAY, MovableClock
from tests.fakes.telegram import FakeTelegram

SCRIPT = Path(__file__).resolve().parents[2] / "scripts" / "design" / "sample_app.py"


def load_script() -> ModuleType:
    spec = importlib.util.spec_from_file_location("sample_app", SCRIPT)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    # Registered first: a dataclass resolves its annotations through `sys.modules`.
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


class ClientApi:
    """The seed's `Api` over a signed-in TestClient."""

    def __init__(self, client: TestClient) -> None:
        self.client = client

    def call(self, method: str, path: str, body: object | None = None) -> Any:
        response = self.client.request(method, path, json=body)
        assert response.is_success, f"{method} {path}: {response.status_code} {response.text}"
        return response.json() if response.content else None

    def ensure_vip_type(self) -> int:
        """The VIP type, made the import's way: the API never makes one (docs/adr/0070)."""
        return int(
            load_script().ensure_vip_type_on(cast(FastAPI, self.client.app).state.engine, self)
        )


def test_the_http_seed_sends_the_front_header_on_a_write_and_not_on_a_read() -> None:
    sent: list[urllib.request.Request] = []

    def record(request: urllib.request.Request) -> io.BytesIO:
        sent.append(request)
        return io.BytesIO()

    api = load_script().HttpApi("http://sample.test")
    api.opener = SimpleNamespace(open=record)

    api.call("POST", "/customers", {"name": "Ana"})
    api.call("GET", "/customers")

    write, read = sent
    # `Request` keeps its header names capitalized.
    name = FRONT_HEADER_NAME.capitalize()
    assert write.get_header(name) == FRONT_HEADER_VALUE
    assert read.get_header(name) is None


def test_the_sample_business_has_every_state_the_design_shows(client: TestClient) -> None:
    sample = load_script().seed(ClientApi(client), TODAY)

    debtors = client.get("/payments/debtors").json()
    names = {d["customer"]["name"] for d in debtors["debtors"]}
    assert {"Nico Parra", "Tincho Aguirre"} <= names

    week = client.get("/panel").json()["periods"]["week"]
    assert week["sales_count"] >= 3
    # The sample's Gift is drawn from a Harvest Lot that cost $0: costed, not pending.
    assert week["gift_cost"] == {"amount": 0, "any_pending": False, "all_pending": False}
    assert week["expenses"] > 0
    assert week["purchases"] > 0

    owing = client.get(f"/sales/{sample.owing_sale}").json()
    assert owing["still_owing"] is True
    assert owing["customer"]["name"] == "Nico Parra"
    assert client.get(f"/customers/{sample.debtor}").json()["name"] == "Nico Parra"

    stock = {row["product_id"]: row["status"] for row in client.get("/stock").json()["products"]}
    assert stock[sample.sold_out] == "sold_out"
    assert stock[sample.low] == "low"
    assert stock[sample.no_entries] == "no_entries"

    # Stock withdrawals: both reasons this week and month, one with pending cost, on the
    # variety the comparisons open, which stays under its threshold.
    periods = client.get("/panel").json()["periods"]
    for name in ("week", "month"):
        assert [w["name"] for w in periods[name]["withdrawals"]] == ["Marketing", "Own use"]
    assert [w["pending"] for w in periods["week"]["withdrawals"]] == [False, True]
    assert (
        client.get(f"/stock/withdrawals/{sample.withdrawal}").json()["reason_name"] == "Marketing"
    )
    movements = client.get(f"/stock/products/{sample.low}/movements").json()
    assert len(movements) > 3
    assert {m["reason_name"] for m in movements if m["kind"] == "withdrawal"} == {
        "Marketing",
        "Own use",
    }
    analysis = client.get("/analysis").json()
    since = {w["name"]: w for w in analysis["since_first_record"]["withdrawals"]}
    assert since["Marketing"]["amount"] is not None
    assert since["Own use"]["pending_quantity_by_unit"] != []

    expenses = client.get("/expenses").json()
    assert expenses["total"] > 0
    assert len(expenses["categories"]) >= 2


def test_reset_token_opens_a_live_reset_link(tmp_path: Path) -> None:
    # The token the comparisons use is minted by the real operator command against the
    # sample's own database, then must open a link the app answers 204 for.
    sample_app = load_script()
    url = f"sqlite:///{tmp_path / 'sample.db'}"
    env = {
        **{k: v for k, v in os.environ.items() if not k.startswith("APOSTROPHE_")},
        "APOSTROPHE_SECRET_KEY": "sample-secret",
        "APOSTROPHE_DATABASE_URL": url,
        "APOSTROPHE_PUBLIC_URL": "http://127.0.0.1:9",
    }
    invite = sample_app.new_business_token(env)
    app = create_app(
        Settings("sample-secret", url),
        engine=make_engine(url),
        hasher=TEST_HASHER,
        telegram=FakeTelegram(),
        upkeep_ticker=False,
        clock=MovableClock(NOW),
    )
    with TestClient(app, headers=FRONT_HEADERS) as web:
        accepted = web.post(
            f"/invitations/{invite}/accept",
            json={"email": sample_app.EMAIL, "password": PASSWORD, "business_name": "La Huerta"},
        )
        assert accepted.status_code == 201

        token = sample_app.reset_token(env, sample_app.EMAIL)

        assert web.get(f"/reset-links/{token}").status_code == 204


@contextmanager
def running_sample(tmp_path: Path) -> Iterator[tuple[ModuleType, dict[str, str], str]]:
    """The sample app's own arrangement in miniature: a real server on a real port over a
    database file, and the env the operator CLI needs to mint invitations against it."""
    sample_app = load_script()
    url = f"sqlite:///{tmp_path / 'sample.db'}"
    port = sample_app.free_port()
    base = f"http://127.0.0.1:{port}"
    env = {
        **{k: v for k, v in os.environ.items() if not k.startswith("APOSTROPHE_")},
        "APOSTROPHE_SECRET_KEY": "sample-secret",
        "APOSTROPHE_DATABASE_URL": url,
        "APOSTROPHE_PUBLIC_URL": base,
    }
    app = create_app(
        Settings("sample-secret", url),
        engine=make_engine(url),
        hasher=TEST_HASHER,
        telegram=FakeTelegram(),
        clock=MovableClock(NOW),
        upkeep_ticker=False,
    )
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=port, log_level="error"))
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()
    try:
        while not server.started:
            assert thread.is_alive(), "the test server stopped before it started"
            time.sleep(0.05)
        yield sample_app, env, base
    finally:
        server.should_exit = True
        thread.join(timeout=10)


def sign_in(sample_app: ModuleType, base: str, email: str, password: str) -> Any:
    api = sample_app.HttpApi(base)
    api.call("POST", "/auth/login", {"email": email, "password": password})
    return api


def test_onboarding_accounts_are_isolated_businesses_still_in_onboarding(tmp_path: Path) -> None:
    with running_sample(tmp_path) as (sample_app, env, base):
        # La Huerta, as `main()` opens it, seeded and with its own onboarding open.
        token = sample_app.new_business_token(env)
        huerta = sample_app.HttpApi(base, env["APOSTROPHE_DATABASE_URL"])
        huerta.call(
            "POST",
            f"/invitations/{token}/accept",
            {
                "email": sample_app.EMAIL,
                "password": sample_app.PASSWORD,
                "business_name": sample_app.BUSINESS,
            },
        )
        huerta.call(
            "POST", "/auth/login", {"email": sample_app.EMAIL, "password": sample_app.PASSWORD}
        )
        sample_app.seed(huerta, TODAY)
        huerta_customers = {c["id"] for c in huerta.call("GET", "/customers")}

        accounts = sample_app.onboarding_accounts(env, base, TODAY)

        assert set(accounts) == set(sample_app.ONBOARDING_ACCOUNTS)
        assert len(accounts) >= 2
        optional_steps = {"bot", "partner", "categories", "header_footer"}
        apis = {
            name: sign_in(sample_app, base, account.email, account.password)
            for name, account in accounts.items()
        }
        for name, account in accounts.items():
            api = apis[name]
            progress = api.call("GET", "/onboarding-progress")
            assert progress["offered"] is True
            assert progress["over"] is False
            assert progress["resume"] in optional_steps
            assert api.call("GET", "/auth/me")["email"] == account.email
            mine = {c["id"] for c in api.call("GET", "/customers")}
            assert mine
            assert mine.isdisjoint(huerta_customers)

        # Ending one account's Onboarding leaves La Huerta's and the other account's open.
        first, *others = list(apis)
        assert apis[first].call("POST", "/onboarding-progress/skip-rest")["over"] is True
        assert apis[first].call("GET", "/onboarding-progress")["over"] is True
        for other in others:
            assert apis[other].call("GET", "/onboarding-progress")["over"] is False
        assert huerta.call("GET", "/onboarding-progress")["over"] is False


def test_a_business_opened_as_an_ended_account_has_its_onboarding_over_beside_la_huerta(
    tmp_path: Path,
) -> None:
    with running_sample(tmp_path) as (sample_app, env, base):
        huerta = sample_app.HttpApi(base, env["APOSTROPHE_DATABASE_URL"])
        huerta.call(
            "POST",
            f"/invitations/{sample_app.new_business_token(env)}/accept",
            {
                "email": sample_app.EMAIL,
                "password": sample_app.PASSWORD,
                "business_name": sample_app.BUSINESS,
            },
        )
        huerta.call(
            "POST", "/auth/login", {"email": sample_app.EMAIL, "password": sample_app.PASSWORD}
        )
        sample_app.seed(huerta, TODAY)

        def accept_invitation(api: Any) -> Any:
            account = sample_app.Account(email="ended@lahuerta.com", password=sample_app.PASSWORD)
            api.call(
                "POST",
                f"/invitations/{sample_app.new_business_token(env)}/accept",
                {
                    "email": account.email,
                    "password": account.password,
                    "business_name": sample_app.BUSINESS,
                },
            )
            return account

        account = sample_app.open_ended_account(
            sample_app.HttpApi(base, env["APOSTROPHE_DATABASE_URL"]), accept_invitation, TODAY
        )

        ended = sign_in(sample_app, base, account.email, account.password)
        assert ended.call("GET", "/onboarding-progress")["over"] is True
        first_run = ended.call("GET", "/first-run")
        assert first_run["kind"] == "none"
        assert first_run["import_notice"] is False
        assert ended.call("GET", "/api/products")

        progress = huerta.call("GET", "/onboarding-progress")
        assert progress["over"] is False
        assert progress["count"] == 2
        assert len(progress["steps"]) == 6


def test_end_onboarding_refuses_an_onboarding_the_app_leaves_open() -> None:
    sample_app = load_script()

    class StillOpen:
        def call(self, method: str, path: str, body: object | None = None) -> Any:
            return {"over": False}

    with pytest.raises(SystemExit) as refused:
        sample_app.end_onboarding(StillOpen())

    assert str(refused.value) == "sample-app: the Onboarding did not end"


def test_end_onboarding_refuses_a_business_that_still_shows_a_first_run_element() -> None:
    sample_app = load_script()

    class ShowsChecklist:
        def call(self, method: str, path: str, body: object | None = None) -> Any:
            if path == "/first-run":
                return {"kind": "checklist", "import_notice": False}
            return {"over": True}

    with pytest.raises(SystemExit) as refused:
        sample_app.end_onboarding(ShowsChecklist())

    assert str(refused.value) == "sample-app: the ended account still shows a first-run element"


def test_the_ended_and_the_onboarding_accounts_share_no_name() -> None:
    sample_app = load_script()

    assert sample_app.ENDED_ONBOARDING_ACCOUNTS
    assert set(sample_app.ENDED_ONBOARDING_ACCOUNTS).isdisjoint(sample_app.ONBOARDING_ACCOUNTS)


def test_no_account_name_has_two_kinds() -> None:
    sample_app = load_script()
    groups = (sample_app.ONBOARDING_ACCOUNTS, sample_app.ENDED_ONBOARDING_ACCOUNTS)

    names = [name for group in groups for name in group]
    assert len(names) == len(set(names))
    assert set(sample_app.ACCOUNT_KINDS) == {"open", "ended"}


def test_the_kinds_the_sample_can_write_are_the_account_kinds_of_screens_json() -> None:
    sample_app = load_script()
    registry = json.loads((SCRIPT.parent / "screens.json").read_text(encoding="utf-8"))

    assert set(registry["account_kinds"]) == set(sample_app.ACCOUNT_KINDS)
    assert len(registry["account_kinds"]) == len(set(registry["account_kinds"]))
    # Every kind is written for at least one account name, and no name has two kinds.
    assert all(sample_app.ACCOUNT_KINDS.values())


def test_the_vip_type_is_made_from_a_fresh_interpreter_that_loaded_no_app_module(
    tmp_path: Path,
) -> None:
    # `mobile_seed.py` runs as its own process: it reaches the database through the import
    # port only, so the helper itself must register every table the port's foreign keys name.
    sample_app = load_script()
    url = f"sqlite:///{tmp_path / 'sample.db'}"
    env = {
        **{k: v for k, v in os.environ.items() if not k.startswith("APOSTROPHE_")},
        "APOSTROPHE_SECRET_KEY": "sample-secret",
        "APOSTROPHE_DATABASE_URL": url,
        "APOSTROPHE_PUBLIC_URL": "http://127.0.0.1:9",
    }
    invite = sample_app.new_business_token(env)
    app = create_app(
        Settings("sample-secret", url),
        engine=make_engine(url),
        hasher=TEST_HASHER,
        telegram=FakeTelegram(),
        upkeep_ticker=False,
        clock=MovableClock(NOW),
    )
    with TestClient(app, headers=FRONT_HEADERS) as web:
        accepted = web.post(
            f"/invitations/{invite}/accept",
            json={"email": sample_app.EMAIL, "password": PASSWORD, "business_name": "La Huerta"},
        )
        assert accepted.status_code == 201

    program = (
        "import importlib.util, sys\n"
        f"spec = importlib.util.spec_from_file_location('sample_app', {str(SCRIPT)!r})\n"
        "module = importlib.util.module_from_spec(spec)\n"
        "sys.modules['sample_app'] = module\n"
        "spec.loader.exec_module(module)\n"
        "class Api:\n"
        "    def call(self, method, path, body=None):\n"
        f"        return {{'email': {sample_app.EMAIL!r}}}\n"
        "api = Api()\n"
        "api.database_url = None\n"
        "http = module.HttpApi('http://unused', sys.argv[1])\n"
        "http.call = api.call\n"
        "first = http.ensure_vip_type()\n"
        "assert http.ensure_vip_type() == first\n"
        "print(first)\n"
    )
    done = subprocess.run(
        [sys.executable, "-c", program, url],
        cwd=SCRIPT.parents[2] / "scripts",
        env={**os.environ},
        capture_output=True,
        text=True,
    )

    assert done.returncode == 0, done.stderr
    with sqlite3.connect(tmp_path / "sample.db") as conn:
        rows = conn.execute("SELECT id, name, is_vip FROM customer_type").fetchall()
    assert rows == [(int(done.stdout), "VIP", 1)]


def test_the_argv_builders_without_pinned_are_today_s_argv() -> None:
    sample_app = load_script()
    repo = sample_app.REPO

    assert sample_app.server_command(False, 8123) == [
        "uv",
        "run",
        "--no-project",
        "uvicorn",
        "app.main:create_app",
        "--factory",
        "--host",
        "127.0.0.1",
        "--port",
        "8123",
        "--no-access-log",
    ]
    assert sample_app.operator_command(False, "reset-password", "a@b.c") == [
        "uv",
        "run",
        "--no-project",
        "python",
        "-m",
        "app.accounts.adapters.cli",
        "reset-password",
        "a@b.c",
    ]
    assert sample_app.import_command(False, 7, Path("/w/x.xlsx"), dry_run=True) == [
        str(repo / "scripts" / "import-spreadsheet.sh"),
        "7",
        "/w/x.xlsx",
        "--dry-run",
    ]
    assert sample_app.import_command(False, 7, Path("/w/x.xlsx"), dry_run=False) == [
        str(repo / "scripts" / "import-spreadsheet.sh"),
        "7",
        "/w/x.xlsx",
    ]


def test_the_argv_builders_with_pinned_name_the_factory_and_the_pinned_command_line() -> None:
    sample_app = load_script()

    server = sample_app.server_command(True, 8123)
    assert "tests.e2e_app:create_mobile_e2e_app" in server
    assert "app.main:create_app" not in server
    assert sample_app.operator_command(True, "invite-business")[3:] == [
        "python",
        "-m",
        "tests.e2e_app",
        "pinned",
        "invite-business",
    ]
    pinned_import = sample_app.import_command(True, 7, Path("/w/x.xlsx"), dry_run=True)
    assert pinned_import[3:] == [
        "python",
        "-m",
        "tests.e2e_app",
        "pinned-import",
        "7",
        "/w/x.xlsx",
        "--dry-run",
    ]
    assert sample_app.pinned_date_command()[3:] == ["python", "-m", "tests.e2e_app", "pinned-date"]


BUILDERS = {"server_command", "operator_command", "import_command", "pinned_date_command"}


def starts_without_a_builder(source: str) -> list[int]:
    """The lines of `subprocess.run` / `subprocess.Popen` calls whose argv is not the result
    of a builder (called there, or assigned from one in the same function)."""
    tree = ast.parse(source)
    functions = [n for n in ast.walk(tree) if isinstance(n, ast.FunctionDef)]

    def from_builder(value: ast.expr) -> bool:
        return (
            isinstance(value, ast.Call)
            and isinstance(value.func, ast.Name)
            and (value.func.id in BUILDERS)
        )

    refused: list[int] = []
    for node in ast.walk(tree):
        if not (
            isinstance(node, ast.Call)
            and isinstance(node.func, ast.Attribute)
            and isinstance(node.func.value, ast.Name)
            and node.func.value.id == "subprocess"
            and node.func.attr in {"run", "Popen"}
        ):
            continue
        argument = node.args[0]
        if isinstance(argument, ast.Name):
            scope = next(f for f in functions if f.lineno <= node.lineno <= (f.end_lineno or 0))
            assigned = [
                n.value
                for n in ast.walk(scope)
                if isinstance(n, ast.Assign)
                and any(isinstance(t, ast.Name) and t.id == argument.id for t in n.targets)
            ]
            if assigned and all(from_builder(v) for v in assigned):
                continue
        elif from_builder(argument):
            continue
        refused.append(node.lineno)
    return refused


def test_every_process_the_sample_starts_takes_its_argv_from_a_builder() -> None:
    source = SCRIPT.read_text(encoding="utf-8")

    assert starts_without_a_builder(source) == []
    assert source.count("subprocess.run(") + source.count("subprocess.Popen(") == 3


def test_the_builder_guard_refuses_a_list_literal_and_an_unbuilt_name() -> None:
    literal = 'import subprocess\nsubprocess.run(["uv", "run"])\n'
    unbuilt = "def f():\n    cmd = ['uv']\n    subprocess.Popen(cmd)\n"
    built = "def f():\n    cmd = server_command(True, 1)\n    subprocess.Popen(cmd)\n"

    assert starts_without_a_builder(literal) == [2]
    assert starts_without_a_builder(unbuilt) == [3]
    assert starts_without_a_builder(built) == []


def test_the_pinned_today_is_the_pinned_instant_s_date() -> None:
    from tests.e2e_app import PINNED_INSTANT

    sample_app = load_script()
    env = {k: v for k, v in os.environ.items() if not k.startswith("APOSTROPHE_")}

    assert sample_app.sample_today(env, True) == PINNED_INSTANT.date()


def test_the_server_env_names_its_own_variables_inside_the_workdir(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    sample_app = load_script()
    for name in [name for name in os.environ if name.startswith("APOSTROPHE_")]:
        monkeypatch.delenv(name)
    monkeypatch.setenv("APOSTROPHE_SECRET_KEY", "inherited-secret")
    workdir = tmp_path.resolve() / "sample"

    env = sample_app.server_env("http://127.0.0.1:9", workdir)

    ours = {name: value for name, value in env.items() if name.startswith("APOSTROPHE_")}
    # Compared apart, so that a failure never prints the generated secret.
    fresh = ours.pop("APOSTROPHE_SECRET_KEY", "") not in ("", "inherited-secret")
    assert fresh
    assert ours == {
        "APOSTROPHE_DATABASE_URL": f"sqlite:///{workdir / 'sample.db'}",
        "APOSTROPHE_ERROR_RECORDS_DIR": str(workdir / "error-records"),
        "APOSTROPHE_PUBLIC_URL": "http://127.0.0.1:9",
        "APOSTROPHE_WEB_DIST": "web/dist",
    }
    assert not workdir.exists()


def test_the_server_env_keeps_no_apostrophe_variable_of_the_shell(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("APOSTROPHE_ERROR_RECORDS_DIR", "/inherited/records")
    monkeypatch.setenv("APOSTROPHE_TRUSTED_PROXIES", "127.0.0.1/32")
    monkeypatch.setenv("SAMPLE_UNRELATED", "kept")

    env = load_script().server_env("http://127.0.0.1:9", tmp_path)

    assert env["APOSTROPHE_ERROR_RECORDS_DIR"] == str(tmp_path.resolve() / "error-records")
    assert "APOSTROPHE_TRUSTED_PROXIES" not in env
    assert env["SAMPLE_UNRELATED"] == "kept"


def test_the_server_env_of_a_relative_workdir_names_absolute_paths_inside_it(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.chdir(tmp_path)

    env = load_script().server_env("http://127.0.0.1:9", Path("sample"))

    records = Path(env["APOSTROPHE_ERROR_RECORDS_DIR"])
    database = Path(env["APOSTROPHE_DATABASE_URL"].removeprefix("sqlite:///"))
    assert records.is_absolute()
    assert records.parent == tmp_path.resolve() / "sample"
    assert database.parent == records.parent
