"""`scripts/e2e_times.py`: the reader of one CI log of the e2e suite."""

from __future__ import annotations

from pathlib import Path

from scripts.e2e_times import Result, Shard, read_log

FIXTURES = Path(__file__).parent / "fixtures"


def _fixture(name: str) -> str:
    return (FIXTURES / name).read_bytes().decode("utf-8")


def test_reads_the_api_download() -> None:
    rules = "expensesTitleRow.spec.ts"
    assert read_log(_fixture("e2e_log_api.txt")) == (
        Shard(
            number=1,
            total=4,
            tests=4,
            results=(
                Result("passed", "mobile-setup", "mobile.setup.ts", 11, 1,
                       "seed the mobile server", 0, 3.9),
                Result("passed", "mobile", "chartsSpike.spec.ts", 90, 3,
                       "the manifest readers › finds a non-entry chunk two chunks share", 0, 0.006),
                Result("failed", "mobile", rules, 131, 1,
                       "a tap on the back lands on Analysis", 0, 1.6),
                Result("skipped", "", "phone/invented.spec.ts", 7, 3,
                       "waits for the sheet (5s)", 0, None),
            ),
        ),
    )  # fmt: skip


def test_reads_the_run_view_download() -> None:
    spec = "layoutRules.spec.ts"
    assert read_log(_fixture("e2e_log_run_view.txt")) == (
        Shard(
            number=2,
            total=4,
            tests=2,
            results=(
                Result("passed", "mobile", spec, 110, 1,
                       "the fixture page fails with exactly the layout rules", 0, 1.7),
                Result("passed", "mobile", spec, 119, 3,
                       "raw-control: a bare textarea", 1, 0.525),
            ),
        ),
    )  # fmt: skip
