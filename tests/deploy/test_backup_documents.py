"""What `deploy/README.md` and ADR-0017 must say about the backups: the one repository URL
spelled the same everywhere, a restore that never uses a deploy key, and the newest copy
chosen by `scripts/newest_backup.py`.
"""

from __future__ import annotations

import re
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parents[2]
README = REPO_ROOT / "deploy" / "README.md"
ADR = REPO_ROOT / "docs" / "adr" / "0017-deploying-render-turso-backups-and-the-restore-drill.md"

BACKUP_REPO = "git@github.com:GonzaloZevallos/apostrophe-backups.git"


def find_backup_url_mentions(text: str) -> list[str]:
    """Every URL-like mention of `apostrophe-backups` (`git@…` or `https://…`) that is
    not exactly `BACKUP_REPO`. A plain prose mention of the name is allowed."""
    mentions = re.findall(r"(?:git@|https?://)\S*apostrophe-backups\S*", text)
    return [m for m in (m.rstrip(".,;:)`\"'>") for m in mentions) if m != BACKUP_REPO]


def find_deploy_key_use(text: str) -> list[str]:
    """What a restore or drill instruction must never carry: the deploy key's secret
    expression, its key file or the SSH command that uses it."""
    return [
        needle
        for needle in ("secrets.BACKUP_DEPLOY_KEY", "GIT_SSH_COMMAND", "backup_key")
        if needle in text
    ]


@pytest.mark.parametrize(
    "text",
    [
        "git clone https://github.com/GonzaloZevallos/apostrophe-backups.git",
        "git clone https://x-access-token:abc@github.com/GonzaloZevallos/apostrophe-backups.git",
        "git clone git@github.com:Other/apostrophe-backups.git",
        "git push git@github.com:GonzaloZevallos/apostrophe-backups",
        "git push git@github.com:GonzaloZevallos/apostrophe-backups.git/",
    ],
)
def test_the_url_checker_flags_each_other_spelling(text: str) -> None:
    assert find_backup_url_mentions(text) != []


def test_the_url_checker_lets_the_literal_and_prose_through() -> None:
    assert find_backup_url_mentions(f"git clone {BACKUP_REPO} copy") == []
    assert find_backup_url_mentions(f"(`{BACKUP_REPO}`).") == []
    assert find_backup_url_mentions("the private apostrophe-backups repository") == []


def test_the_deploy_key_checker_flags_each_use() -> None:
    assert find_deploy_key_use("key: ${{ secrets.BACKUP_DEPLOY_KEY }}") != []
    assert find_deploy_key_use("GIT_SSH_COMMAND='ssh -i k' git clone") != []
    assert find_deploy_key_use("ssh -i $RUNNER_TEMP/backup_key") != []
    assert find_deploy_key_use("the `BACKUP_DEPLOY_KEY` environment secret") == []


def test_both_documents_spell_the_backup_url_one_way() -> None:
    for path in (README, ADR):
        text = path.read_text()
        assert find_backup_url_mentions(text) == [], path.name
        assert BACKUP_REPO in text, path.name


def test_no_document_tells_the_restore_to_use_the_deploy_key() -> None:
    for path in (README, ADR):
        assert find_deploy_key_use(path.read_text()) == [], path.name


def test_the_readme_chooses_the_newest_copy_with_the_script_and_not_gh_run_list() -> None:
    text = README.read_text()

    assert "newest_backup.py" in text
    assert "gh run list" not in text
