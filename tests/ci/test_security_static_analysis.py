"""The Semgrep module, with a fake runner. `semgrep_report.json` is the report of a real run over
two invented files, with every text the module does not read replaced."""

from __future__ import annotations

import copy
import json
import tomllib
from collections.abc import Callable, Mapping, Sequence
from pathlib import Path
from typing import Any

import pytest

from scripts.security.exceptions import CodeLocation, Tool
from scripts.security.judge import Finding
from scripts.security.process import ProcessResult, ToolFailureError
from scripts.security.static_analysis import (
    PARSED_IN_PART,
    Analysis,
    CommitScan,
    analyze,
    build_command,
    scan_base,
    scan_head,
)

REPO_ROOT = Path(__file__).resolve().parents[2]
RECORDED: dict[str, Any] = json.loads(
    (Path(__file__).parent / "semgrep_report.json").read_text(encoding="utf-8")
)
PYTHON_RULE = "python.lang.security.insecure-hash-algorithm-md5"
SOCKET_RULE = "javascript.lang.security.detect-insecure-websocket"
DIGEST = "pkg/digest.py"
SOCKET = "web/socket.ts"
FILES = {
    DIGEST: "import hashlib\n\n\ndef checksum(payload):\n    return hashlib.md5(payload).x\n",
    SOCKET: 'const channel = new WebSocket("ws://example.invalid/feed");\nconst = = ;\n',
}
# Stands for what a child might print: no message may carry it.
CHILD_OUTPUT = "what-the-child-printed"

Change = Callable[[dict[str, Any]], object]


def _report(*changes: Change) -> str:
    """The recorded report, changed."""
    document = copy.deepcopy(RECORDED)
    for change in changes:
        change(document)
    return json.dumps(document)


class FakeSemgrep:
    """Writes `report` where the command says, and keeps what it was run on."""

    def __init__(self, report: str | None = None, exit_code: int = 0) -> None:
        self.report = _report() if report is None else report
        self.exit_code = exit_code
        self.commands: list[list[str]] = []
        self.tree: dict[str, bytes] = {}
        self.rules: list[str] = []

    def __call__(self, command: Sequence[str], cwd: Path) -> ProcessResult:
        self.commands.append(list(command))
        self.tree = {
            path.relative_to(cwd).as_posix(): path.read_bytes()
            for path in cwd.rglob("*")
            if path.is_file()
        }
        rules = cwd.parent / "rules"
        assert not rules.is_symlink()
        self.rules = [path.relative_to(rules).as_posix() for path in rules.rglob("*.yaml")]
        output = next(each for each in command if each.startswith("--output="))
        Path(output.removeprefix("--output=")).write_text(self.report, encoding="utf-8")
        return ProcessResult(self.exit_code, CHILD_OUTPUT, CHILD_OUTPUT)


@pytest.fixture
def tools(tmp_path: Path) -> Path:
    binary = tmp_path / "semgrep-env/bin/semgrep"
    rule = tmp_path / "semgrep-rules/python/rule.yaml"
    for path in (binary, rule):
        path.parent.mkdir(parents=True)
        path.write_text("invented\n")
    return tmp_path


def test_the_whole_command() -> None:
    command = build_command(Path("/tools/bin/semgrep"), Path("/work"), ["a.py", "b/c.mts.ts"])

    assert command == [
        "env",
        "-u",
        "PYTHONPATH",
        "-u",
        "PYTHONHOME",
        "SEMGREP_SETTINGS_FILE=/work/settings.yml",
        "SEMGREP_LOG_FILE=/work/semgrep.log",
        "/tools/bin/semgrep",
        "scan",
        "--legacy",
        "--oss-only",
        "--json",
        "--output=/work/report.json",
        "--metrics=off",
        "--disable-version-check",
        "--max-target-bytes=0",
        "--timeout=0",
        "--disable-" + "no" + "sem",
        "--config",
        "../rules",
        "a.py",
        "b/c.mts.ts",
    ]


def test_the_recorded_report_gives_findings_parse_errors_and_nothing_unscanned(
    tools: Path,
) -> None:
    fake = FakeSemgrep()

    analysis = analyze(FILES, tools, fake)

    # The text comes from the file, not from `lines`, and here the two differ.
    assert RECORDED["results"][0]["extra"]["lines"] == "requires login"
    assert analysis == Analysis(
        findings=(
            Finding(
                Tool.SEMGREP,
                PYTHON_RULE,
                CodeLocation(DIGEST, "return hashlib.md5(payload).x"),
                line=5,
            ),
            Finding(
                Tool.SEMGREP,
                SOCKET_RULE,
                CodeLocation(SOCKET, 'const channel = new WebSocket("ws://example.invalid/feed");'),
                line=1,
            ),
        ),
        parse_errors=(SOCKET,),
        unscanned=(),
    )
    assert fake.rules == ["python/rule.yaml"]
    assert fake.commands[0][-2:] == [DIGEST, SOCKET]


def test_a_requested_path_the_report_does_not_list_as_scanned_is_returned(tools: Path) -> None:
    fake = FakeSemgrep(_report(lambda r: r["paths"]["scanned"].remove(DIGEST)))

    analysis = analyze({**FILES, "empty.py": ""}, tools, fake)

    assert analysis.unscanned == ("empty.py", DIGEST)


def test_no_files_returns_nothing_and_starts_nothing(tmp_path: Path) -> None:
    fake = FakeSemgrep()

    assert analyze({}, tmp_path, fake) == Analysis()
    assert fake.commands == []


def test_files_are_written_as_utf_8_with_their_own_newlines(tools: Path) -> None:
    fake = FakeSemgrep()

    analyze({**FILES, "notes.py": "a = 'é'\r\nb = 1\r"}, tools, fake)

    assert fake.tree["notes.py"] == b"a = '\xc3\xa9'\r\nb = 1\r"


def test_lines_are_split_on_newlines_only(tools: Path) -> None:
    text = "a = '\x0c '\n\n\n\n    hashlib.md5(x)\n"

    analysis = analyze({**FILES, DIGEST: text}, tools, FakeSemgrep())

    assert analysis.findings[0].location == CodeLocation(DIGEST, "hashlib.md5(x)")


@pytest.mark.parametrize("name", ["lib/x.mts", "lib/x.d.mts", "lib/x.cts"])
def test_a_module_typescript_file_is_scanned_as_ts_and_reported_under_its_own_name(
    tools: Path, name: str
) -> None:
    mapped = f"{name}.ts"
    text = FILES[SOCKET]

    def rename(report: dict[str, Any]) -> None:
        report["results"] = report["results"][1:]
        report["results"][0]["path"] = mapped
        report["errors"][0]["path"] = mapped
        report["paths"]["scanned"] = [mapped]

    fake = FakeSemgrep(_report(rename))

    analysis = analyze({name: text}, tools, fake)

    assert list(fake.tree) == [mapped]
    assert fake.commands[0][-1] == mapped
    assert analysis.findings[0].location == CodeLocation(name, text.split("\n")[0])
    assert (analysis.parse_errors, analysis.unscanned) == ((name,), ())


@pytest.mark.parametrize("kind", ["Syntax error", ["PartialParsing", []]])
def test_each_observed_shape_of_a_parse_error_names_its_path(tools: Path, kind: object) -> None:
    fake = FakeSemgrep(_report(lambda r: r["errors"][0].update(type=kind)))

    assert analyze(FILES, tools, fake).parse_errors == (SOCKET,)


@pytest.mark.parametrize(
    "path",
    [
        "/etc/passwd",
        "",
        "a//b.py",
        "a/",
        "./a.py",
        "a/../b.py",
        "..",
        "-config.py",
        ".semgrepignore",
        "a/.semgrepignore",
    ],
)
def test_a_path_that_is_not_plain_and_relative_is_refused_before_anything_runs(
    tools: Path, path: str
) -> None:
    fake = FakeSemgrep()

    with pytest.raises(ToolFailureError) as raised:
        analyze({**FILES, path: CHILD_OUTPUT}, tools, fake)

    assert str(raised.value) == (
        "semgrep failed: a requested path cannot be scanned under its own name"
    )
    assert fake.commands == []


def _first_result(**fields: object) -> Change:
    return lambda r: r["results"][0].update(fields)


def _first_error(**fields: object) -> Change:
    return lambda r: r["errors"][0].update(fields)


NOT_PARSE = "the report holds an error that is not a parse error"
NO_FILE = "a parse error names no requested file"
UNMAPPED = "the report names a file that was not requested"
STRUCTURE = "the report does not have the expected structure"
BAD_LINE = "a finding's line is out of range or blank"


@pytest.mark.parametrize(
    ("report", "exit_code", "message"),
    [
        (None, 2, "unexpected exit status (exit code 2)"),
        (None, 126, "unexpected exit status (exit code 126)"),
        (None, 127, "unexpected exit status (exit code 127)"),
        (CHILD_OUTPUT, 0, "the report is missing or unreadable"),
        ("[]", 0, STRUCTURE),
        (_report(lambda r: r.pop("errors")), 0, STRUCTURE),
        (_report(lambda r: r["paths"].pop("scanned")), 0, STRUCTURE),
        (_report(_first_result(start={"line": "5"})), 0, STRUCTURE),
        (_report(_first_result(check_id=None)), 0, STRUCTURE),
        (_report(lambda r: r["errors"].append(CHILD_OUTPUT)), 0, STRUCTURE),
        (_report(_first_error(type="Timeout")), 0, NOT_PARSE),
        (_report(_first_error(type=[CHILD_OUTPUT])), 0, NOT_PARSE),
        (_report(_first_error(type={"PartialParsing": []})), 0, NOT_PARSE),
        (_report(_first_error(path=None)), 0, NO_FILE),
        (_report(_first_error(path=CHILD_OUTPUT)), 0, NO_FILE),
        (_report(_first_result(path=CHILD_OUTPUT)), 0, UNMAPPED),
        (_report(lambda r: r["paths"]["scanned"].append(CHILD_OUTPUT)), 0, UNMAPPED),
        (_report(_first_result(check_id=PYTHON_RULE)), 0, "a rule id lacks the rules. prefix"),
        (_report(_first_result(start={"line": 0})), 0, BAD_LINE),
        (_report(_first_result(start={"line": 7})), 0, BAD_LINE),
        (_report(_first_result(start={"line": 2})), 0, BAD_LINE),
    ],
)
def test_a_run_that_cannot_be_trusted_is_a_failure_that_quotes_nothing(
    tools: Path, report: str | None, exit_code: int, message: str
) -> None:
    with pytest.raises(ToolFailureError) as raised:
        analyze(FILES, tools, FakeSemgrep(report, exit_code))

    assert str(raised.value) == f"semgrep failed: {message}"
    assert raised.value.__cause__ is None
    assert raised.value.__context__ is None
    for text in (CHILD_OUTPUT, "Timeout", *FILES[DIGEST].split()):
        assert text not in str(raised.value)


INSTALL = "install it with scripts/security/install.sh"


@pytest.mark.parametrize(
    ("missing", "message"),
    [
        ("semgrep-env/bin/semgrep", f"no binary in the tools directory, {INSTALL}"),
        ("semgrep-rules/python/rule.yaml", f"no rules in the tools directory, {INSTALL}"),
    ],
)
def test_a_tool_that_is_not_installed_is_a_failure(tools: Path, missing: str, message: str) -> None:
    (tools / missing).unlink()
    fake = FakeSemgrep()

    with pytest.raises(ToolFailureError) as raised:
        analyze(FILES, tools, fake)

    assert str(raised.value) == f"semgrep failed: {message}"
    assert fake.commands == []


@pytest.mark.parametrize(
    ("files", "message"),
    [
        (
            {"x.mts": "a", "x.mts.ts": "b"},
            "two requested paths take the same name in the scan tree",
        ),
        ({"a": "x = 1", "a/b.py": "y = 2"}, "could not write the rules and the files to scan"),
        ({"a.py": "\udcff"}, "could not write the rules and the files to scan"),
    ],
)
def test_files_that_cannot_all_be_written_are_a_failure(
    tools: Path, files: Mapping[str, str], message: str
) -> None:
    fake = FakeSemgrep()

    with pytest.raises(ToolFailureError) as raised:
        analyze(files, tools, fake)

    assert str(raised.value) == f"semgrep failed: {message}"
    assert raised.value.__context__ is None
    assert fake.commands == []


def test_the_recorded_version_is_the_pinned_one() -> None:
    project = REPO_ROOT / "scripts/security/tools/semgrep/pyproject.toml"
    pinned = tomllib.loads(project.read_text(encoding="utf-8"))["project"]["dependencies"]

    assert f"semgrep=={RECORDED['version']}" in pinned


LISTED = "ls-tree -r -z HEAD -- app scripts deploy web/src web/scripts"


class FakeRepository:
    """A commit holding `files`, each a mode and a text. It hands Semgrep's command on."""

    def __init__(
        self,
        files: Mapping[str, str],
        semgrep: FakeSemgrep,
        modes: Mapping[str, str] | None = None,
        listing: str | None = None,
    ) -> None:
        self.semgrep = semgrep
        self.git: list[str] = []
        self.blobs: dict[str, str] = {}
        entries: list[str] = []
        for number, (path, text) in enumerate(files.items()):
            oid = f"{number:040x}"
            self.blobs[oid] = text
            mode = (modes or {}).get(path, "100644")
            kind = "commit" if mode == "160000" else "blob"
            entries.append(f"{mode} {kind} {oid}\t{path}\0")
        self.listing = "".join(entries) if listing is None else listing

    def __call__(self, command: Sequence[str], cwd: Path) -> ProcessResult:
        if command[0] != "git":
            return self.semgrep(command, cwd)
        self.git.append(" ".join(command[1:]))
        if command[1] == "ls-tree":
            return ProcessResult(0, self.listing, "")
        assert list(command[1:3]) == ["cat-file", "blob"]
        return ProcessResult(0, self.blobs[command[3]], "")


def _clean(*scanned: str) -> FakeSemgrep:
    """A run that finds nothing and says it scanned `scanned`."""

    def change(report: dict[str, Any]) -> None:
        report["results"] = []
        report["errors"] = []
        report["paths"]["scanned"] = list(scanned)

    return FakeSemgrep(_report(change))


def _no_errors(report: dict[str, Any]) -> None:
    report["errors"] = []


APP_FILES = {DIGEST: FILES[DIGEST], SOCKET: FILES[SOCKET]}


def test_head_scans_the_blobs_of_the_listing_and_returns_the_findings(tools: Path) -> None:
    semgrep = FakeSemgrep(_report(_no_errors))
    repository = FakeRepository(APP_FILES, semgrep)

    scan = scan_head(Path("/repo"), tools, "HEAD", repository)

    assert scan == CommitScan(analyze(APP_FILES, tools, semgrep).findings, ())
    assert repository.git == [
        LISTED,
        f"cat-file blob {0:040x}",
        f"cat-file blob {1:040x}",
    ]
    assert semgrep.tree == {path: text.encode() for path, text in APP_FILES.items()}


def test_head_scans_regular_source_files_that_are_not_tests(tools: Path) -> None:
    kept = [
        *(f"app/a.{each}" for each in ("py", "ts", "tsx", "mts", "cts")),
        *(f"web/src/b.{each}" for each in ("js", "jsx", "mjs", "cjs", "d.ts")),
        "scripts/run.py",
        "app/test_orders.py",
        "app/testing/clock.py",
        "app/fixtures.py",
        "web/scripts/test/build.ts",
    ]
    left_out = [
        "app/readme.md",
        "deploy/run.sh",
        "app/a.pyc",
        "web/src/a.test.ts",
        "web/src/a.spec.tsx",
        "web/scripts/a.test.mjs",
        "web/src/test/setup.ts",
        "web/src/test/deep/helper.ts",
        "app/fixtures/data.py",
        "scripts/x/fixtures/deep/data.py",
    ]
    files = {path: "" for path in [*kept, *left_out, "app/link.py", "app/module.py"]}
    modes = {"app/link.py": "120000", "app/module.py": "160000", "scripts/run.py": "100755"}
    scanned = [f"{path}.ts" if path.endswith(("mts", "cts")) else path for path in kept]
    semgrep = _clean(*scanned)

    scan_head(Path("/repo"), tools, "a" * 40, FakeRepository(files, semgrep, modes))

    assert sorted(semgrep.tree) == sorted(scanned)


@pytest.mark.parametrize(
    "commit",
    ["", "main", "HEAD~1", "HEAD\n", "a" * 39, "a" * 41, "A" * 40, "g" * 40, "--output=x"],
)
def test_a_commit_that_is_not_head_or_a_full_id_is_refused_before_git_runs(
    tools: Path, commit: str
) -> None:
    repository = FakeRepository(APP_FILES, FakeSemgrep())

    with pytest.raises(ToolFailureError) as raised:
        scan_head(Path("/repo"), tools, commit, repository)

    assert str(raised.value) == "git failed: the commit is not HEAD or a full 40-character id"
    assert repository.git == []


@pytest.mark.parametrize("changed", [set(), {"app/gone.py", "web/src/a.test.ts"}])
def test_with_no_changed_file_in_the_list_semgrep_is_not_started(
    tools: Path, changed: set[str]
) -> None:
    semgrep = FakeSemgrep()
    repository = FakeRepository({**APP_FILES, "web/src/a.test.ts": "x"}, semgrep)

    scan = scan_head(Path("/repo"), tools, "HEAD", repository, changed)

    assert scan == CommitScan()
    assert repository.git == [LISTED]
    assert semgrep.commands == []


def test_only_the_changed_files_of_the_list_are_read_and_scanned(tools: Path) -> None:
    semgrep = _clean(SOCKET)
    repository = FakeRepository(APP_FILES, semgrep)

    scan_head(Path("/repo"), tools, "HEAD", repository, {SOCKET, "app/gone.py"})

    assert repository.git == [LISTED, f"cat-file blob {1:040x}"]
    assert list(semgrep.tree) == [SOCKET]


@pytest.mark.parametrize(
    "listing",
    [
        f"100644 blob {'0' * 40}\tapp/a.py",
        f"100644 blob {'0' * 40} app/a.py\0",
        f"100644 tree {'0' * 40}\tapp\0",
        "100644 blob abc\tapp/a.py\0",
        "\0",
    ],
)
def test_a_listing_entry_without_the_expected_shape_is_a_failure(
    tools: Path, listing: str
) -> None:
    repository = FakeRepository({}, FakeSemgrep(), listing=listing)

    with pytest.raises(ToolFailureError) as raised:
        scan_head(Path("/repo"), tools, "HEAD", repository)

    assert str(raised.value) == "git failed: the file listing does not have the expected shape"
    assert repository.git == [LISTED]


def test_listed_paths_that_are_not_utf_8_are_named_and_nothing_is_read(tools: Path) -> None:
    files = {"app/z\ufffd.py": "", **APP_FILES, "app/a\ufffd.py": ""}
    repository = FakeRepository(files, FakeSemgrep())

    with pytest.raises(ToolFailureError) as raised:
        scan_head(Path("/repo"), tools, "HEAD", repository)

    assert str(raised.value) == (
        "git failed: listed paths are not UTF-8: app/a\ufffd.py, app/z\ufffd.py"
    )
    assert repository.git == [LISTED]


def test_files_whose_content_is_not_utf_8_are_named_and_not_quoted(tools: Path) -> None:
    content = f"{CHILD_OUTPUT} \ufffd"
    semgrep = FakeSemgrep()
    files = {"app/z.py": content, **APP_FILES, "app/a.py": content}

    with pytest.raises(ToolFailureError) as raised:
        scan_head(Path("/repo"), tools, "HEAD", FakeRepository(files, semgrep))

    assert str(raised.value) == "git failed: files are not UTF-8: app/a.py, app/z.py"
    assert semgrep.commands == []


NAMED = "web/src/api/paymentMethods.ts"
NAMED_FILES = {DIGEST: FILES[DIGEST], NAMED: FILES[SOCKET]}


def _named(report: dict[str, Any]) -> None:
    """The recorded report, with the named path where the socket file was."""
    report["results"][1]["path"] = NAMED
    report["errors"][0]["path"] = NAMED
    report["paths"]["scanned"] = [DIGEST, NAMED]


def _unscanned(*paths: str) -> Change:
    def change(report: dict[str, Any]) -> None:
        for path in paths:
            report["paths"]["scanned"].remove(path)

    return change


def _parse_errors_on(*paths: str) -> Change:
    def change(report: dict[str, Any]) -> None:
        report["errors"] = [{**report["errors"][0], "path": path} for path in paths]

    return change


def _found(scan: CommitScan) -> list[str]:
    locations = [finding.location for finding in scan.findings]
    return [each.path for each in locations if isinstance(each, CodeLocation)]


@pytest.mark.parametrize(
    ("files", "changes", "message"),
    [
        (
            {**NAMED_FILES, "app/empty.py": ""},
            (_named, _unscanned(NAMED, DIGEST), _parse_errors_on(DIGEST)),
            f"files not reported as scanned: app/empty.py, {DIGEST}, {NAMED}",
        ),
        (
            APP_FILES,
            (_parse_errors_on(SOCKET, DIGEST),),
            f"files did not parse fully: {DIGEST}, {SOCKET}",
        ),
        (
            NAMED_FILES,
            (_named, _parse_errors_on(DIGEST)),
            f"files did not parse fully: {DIGEST}",
        ),
        (
            NAMED_FILES,
            (_named, _no_errors),
            "files now parse fully, remove them from PARSED_IN_PART in "
            f"scripts/security/static_analysis.py: {NAMED}",
        ),
    ],
)
def test_head_fails_on_a_file_that_was_not_read_as_expected(
    tools: Path, files: Mapping[str, str], changes: tuple[Change, ...], message: str
) -> None:
    repository = FakeRepository(files, FakeSemgrep(_report(*changes)))

    with pytest.raises(ToolFailureError) as raised:
        scan_head(Path("/repo"), tools, "HEAD", repository)

    assert str(raised.value) == f"semgrep failed: {message}"


def test_head_passes_a_named_path_that_did_not_parse_and_keeps_its_findings(tools: Path) -> None:
    repository = FakeRepository(NAMED_FILES, FakeSemgrep(_report(_named)))

    scan = scan_head(Path("/repo"), tools, "HEAD", repository)

    assert _found(scan) == [DIGEST, NAMED]
    assert scan.not_fully_read == (NAMED,)


def test_head_does_not_miss_a_named_path_that_was_not_requested(tools: Path) -> None:
    repository = FakeRepository(NAMED_FILES, _clean(DIGEST))

    assert scan_head(Path("/repo"), tools, "HEAD", repository, {DIGEST}) == CommitScan()


@pytest.mark.parametrize(
    ("files", "changes", "found", "not_fully_read"),
    [
        (APP_FILES, (), [DIGEST], (SOCKET,)),
        (APP_FILES, (_no_errors, _unscanned(SOCKET)), [DIGEST], (SOCKET,)),
        (APP_FILES, (_unscanned(DIGEST),), [], (DIGEST, SOCKET)),
        (NAMED_FILES, (_named,), [DIGEST, NAMED], (NAMED,)),
        (NAMED_FILES, (_named, _unscanned(NAMED)), [DIGEST], (NAMED,)),
        (NAMED_FILES, (_named, _no_errors, _unscanned(NAMED)), [DIGEST], (NAMED,)),
        (NAMED_FILES, (_named, _no_errors), [DIGEST, NAMED], ()),
    ],
)
def test_base_drops_the_findings_of_a_file_it_could_not_read_and_returns_its_path(
    tools: Path,
    files: Mapping[str, str],
    changes: tuple[Change, ...],
    found: list[str],
    not_fully_read: tuple[str, ...],
) -> None:
    repository = FakeRepository(files, FakeSemgrep(_report(*changes)))

    scan = scan_base(Path("/repo"), tools, "b" * 40, repository)

    assert _found(scan) == found
    assert scan.not_fully_read == not_fully_read


def test_base_reads_the_changed_blobs_of_its_commit(tools: Path) -> None:
    repository = FakeRepository(APP_FILES, _clean(SOCKET))

    scan_base(Path("/repo"), tools, "b" * 40, repository, {SOCKET})

    listed = LISTED.replace("HEAD", "b" * 40)
    assert repository.git == [listed, f"cat-file blob {1:040x}"]


def test_base_fails_on_any_other_error_as_head_does(tools: Path) -> None:
    semgrep = FakeSemgrep(_report(_first_error(type="Timeout")))

    with pytest.raises(ToolFailureError) as raised:
        scan_base(Path("/repo"), tools, "HEAD", FakeRepository(APP_FILES, semgrep))

    assert str(raised.value) == f"semgrep failed: {NOT_PARSE}"


def _absent(paths: Sequence[str]) -> list[str]:
    return [path for path in paths if not (REPO_ROOT / path).is_file()]


def test_every_named_path_exists_in_this_repository() -> None:
    assert _absent(sorted(PARSED_IN_PART)) == []
    assert _absent(["web/src/api/gone.ts"]) == ["web/src/api/gone.ts"]
