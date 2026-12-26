"""What the app reads from its environment (app/settings.py), with no HTTP and no
database: the two facts the cookie rule reads, the trusted-proxy list and the two ways
`Settings` refuses to be built.
"""

from pathlib import Path

import pytest

from app.settings import (
    DEFAULT_LOCALES_DIR,
    IncompleteLanguage,
    InvalidSetting,
    MissingSetting,
    Settings,
    TrustedProxiesCoverEveryAddress,
)
from app.shared.language import ENGLISH, TEST_LOCALE, Language


def test_https_with_no_trusted_proxies_is_refused() -> None:
    with pytest.raises(MissingSetting) as excinfo:
        Settings(secret_key="k", public_url="https://example.com")

    assert "APOSTROPHE_TRUSTED_PROXIES" in str(excinfo.value)


def test_http_with_no_trusted_proxies_is_accepted() -> None:
    settings = Settings(secret_key="k", public_url="http://example.com")

    assert settings.trusted_proxies == ()


def test_https_with_trusted_proxies_is_accepted() -> None:
    settings = Settings(
        secret_key="k", public_url="https://example.com", trusted_proxies=("10.0.0.0/8",)
    )

    assert settings.public_url_is_https is True


def test_an_unparsable_cidr_is_refused_and_the_message_names_the_setting_not_the_value() -> None:
    with pytest.raises(InvalidSetting) as excinfo:
        Settings(secret_key="k", trusted_proxies=("not-a-cidr",))

    message = str(excinfo.value)
    assert "APOSTROPHE_TRUSTED_PROXIES" in message
    assert "not-a-cidr" not in message


@pytest.mark.parametrize("public_url", ["http://example.com", "https://example.com"])
@pytest.mark.parametrize(
    "trusted_proxies",
    [
        ("0.0.0.0/0",),
        ("::/0",),
        ("0.0.0.0/1", "128.0.0.0/1"),
        ("::/1", "8000::/1"),
        # A whole version next to a narrow range of the other one.
        ("127.0.0.1/32", "::/0"),
    ],
)
def test_ranges_covering_every_address_are_refused_without_naming_them(
    trusted_proxies: tuple[str, ...], public_url: str
) -> None:
    with pytest.raises(TrustedProxiesCoverEveryAddress) as excinfo:
        Settings(secret_key="k", public_url=public_url, trusted_proxies=trusted_proxies)

    message = str(excinfo.value)
    assert "APOSTROPHE_TRUSTED_PROXIES" in message
    assert "any visitor could claim any address" in message
    assert "list only the proxy's own address or ranges" in message
    assert not any(cidr in message for cidr in trusted_proxies)


def test_narrow_ranges_of_both_ip_versions_are_accepted() -> None:
    settings = Settings(secret_key="k", trusted_proxies=("127.0.0.1/32", "::1/128"))

    assert len(settings.trusted_networks()) == 2


def test_every_trusted_proxy_value_in_env_example_is_commented_labelled_and_starts() -> None:
    root = Path(__file__).resolve().parents[1]
    lines = (root / ".env.example").read_text(encoding="utf-8").splitlines()
    found = [n for n, line in enumerate(lines) if "APOSTROPHE_TRUSTED_PROXIES=" in line]
    values = [lines[n].partition("=")[2] for n in found]

    assert values == ["127.0.0.1/32", "10.0.0.0/8,172.16.0.0/12,192.168.0.0/16"]
    assert all(lines[n].startswith("#") for n in found)
    # The comment lines right above each value are its label.
    assert "cloudflared" in " ".join(lines[found[0] - 2 : found[0]])
    assert "Render" in " ".join(lines[found[1] - 2 : found[1]])
    for value in values:
        Settings(
            secret_key="k",
            public_url="https://example.com",
            trusted_proxies=tuple(value.split(",")),
        )
    assert values[1] in (root / "deploy" / "README.md").read_text(encoding="utf-8")


def test_public_url_is_https_is_true_only_under_https() -> None:
    assert Settings(secret_key="k", public_url="http://example.com").public_url_is_https is False
    assert (
        Settings(
            secret_key="k", public_url="https://example.com", trusted_proxies=("10.0.0.0/8",)
        ).public_url_is_https
        is True
    )


@pytest.mark.parametrize(
    ("trusted_proxies", "expected"),
    [
        # `all()` over no range is true: an empty list must not count as loopback only.
        ((), False),
        (("127.0.0.1/32",), True),
        (("127.0.0.2/32",), True),
        (("::1/128",), True),
        (("127.0.0.1/32", "::1/128"), True),
        (("127.0.0.1/32", "192.168.0.0/16"), False),
        # Starts below 127.0.0.0/8 and only partly overlaps it.
        (("127.0.0.0/7",), False),
    ],
)
def test_trusts_only_loopback(trusted_proxies: tuple[str, ...], expected: bool) -> None:
    settings = Settings(secret_key="k", trusted_proxies=trusted_proxies)

    assert settings.trusts_only_loopback() is expected


def test_from_env_splits_and_strips_trusted_proxies_and_reads_the_auth_token(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("APOSTROPHE_SECRET_KEY", "k")
    monkeypatch.setenv("APOSTROPHE_TRUSTED_PROXIES", " 10.0.0.0/8 , 172.16.0.0/12,,")
    monkeypatch.setenv("APOSTROPHE_DATABASE_AUTH_TOKEN", "a-token")

    settings = Settings.from_env()

    assert settings.trusted_proxies == ("10.0.0.0/8", "172.16.0.0/12")
    assert settings.database_auth_token == "a-token"


def test_from_env_leaves_trusted_proxies_empty_and_the_auth_token_none_when_unset(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("APOSTROPHE_SECRET_KEY", "k")
    monkeypatch.delenv("APOSTROPHE_TRUSTED_PROXIES", raising=False)
    monkeypatch.delenv("APOSTROPHE_DATABASE_AUTH_TOKEN", raising=False)

    settings = Settings.from_env()

    assert settings.trusted_proxies == ()
    assert settings.database_auth_token is None


FIXTURE_LOCALES = Path(__file__).parent / "fixtures" / "locales"
GERMAN = Language("de")

_HEADER = (
    'msgid ""\nmsgstr ""\n"Language: de\\n"\n"Content-Type: text/plain; charset=UTF-8\\n"\n'
    '"Plural-Forms: nplurals=2; plural=(n != 1);\\n"\n\n'
)


def _locales_with_german(tmp_path: Path, german_entries: str) -> Path:
    english = (
        _HEADER.replace("de", "en") + 'msgid "a.one"\nmsgstr "One"\n\n'
        'msgid "a.two"\nmsgstr "Two"\n\n'
        'msgid "a.items"\nmsgid_plural "a.items_plural"\nmsgstr[0] "%(n)s thing"\n'
        'msgstr[1] "%(n)s things"\n'
    )
    for tag, text in (("en", english), ("de", _HEADER + german_entries)):
        directory = tmp_path / tag / "LC_MESSAGES"
        directory.mkdir(parents=True)
        (directory / "apostrophe.po").write_text(text, encoding="utf-8")
    return tmp_path


_GERMAN_COMPLETE = (
    'msgid "a.one"\nmsgstr "Eins"\n\nmsgid "a.two"\nmsgstr "Zwei"\n\n'
    'msgid "a.items"\nmsgid_plural "a.items_plural"\nmsgstr[0] "%(n)s Ding"\n'
    'msgstr[1] "%(n)s Dinge"\n'
)


def test_language_defaults_are_english_only_and_no_forced_language() -> None:
    settings = Settings(secret_key="k")

    assert settings.selectable_languages == (ENGLISH,)
    assert settings.operator_language == ENGLISH
    assert settings.forced_language is None
    assert settings.locales_dir == DEFAULT_LOCALES_DIR


def test_from_env_reads_the_forced_language_only_when_it_is_the_test_locale(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("APOSTROPHE_SECRET_KEY", "k")

    monkeypatch.delenv("APOSTROPHE_FORCED_LANGUAGE", raising=False)
    assert Settings.from_env().forced_language is None

    monkeypatch.setenv("APOSTROPHE_FORCED_LANGUAGE", "")
    assert Settings.from_env().forced_language is None

    monkeypatch.setenv("APOSTROPHE_FORCED_LANGUAGE", "en-XA")
    assert Settings.from_env().forced_language == TEST_LOCALE


def test_from_env_refuses_any_other_forced_language_without_naming_it(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("APOSTROPHE_SECRET_KEY", "k")
    monkeypatch.setenv("APOSTROPHE_FORCED_LANGUAGE", "fr-secret")

    with pytest.raises(InvalidSetting) as excinfo:
        Settings.from_env()

    assert "APOSTROPHE_FORCED_LANGUAGE" in str(excinfo.value)
    assert "fr-secret" not in str(excinfo.value)


@pytest.mark.parametrize(("raw", "expected"), [(None, False), ("", False), ("1", True)])
def test_from_env_turns_the_api_documentation_on_only_for_1(
    monkeypatch: pytest.MonkeyPatch, raw: str | None, expected: bool
) -> None:
    monkeypatch.setenv("APOSTROPHE_SECRET_KEY", "k")
    if raw is None:
        monkeypatch.delenv("APOSTROPHE_API_DOCS", raising=False)
    else:
        monkeypatch.setenv("APOSTROPHE_API_DOCS", raw)

    assert Settings.from_env().api_docs is expected


@pytest.mark.parametrize("raw", ["0", "true", " 1 ", "docs-secret"])
def test_from_env_refuses_any_other_api_docs_value_naming_the_setting(
    monkeypatch: pytest.MonkeyPatch, raw: str
) -> None:
    monkeypatch.setenv("APOSTROPHE_SECRET_KEY", "k")
    monkeypatch.setenv("APOSTROPHE_API_DOCS", raw)

    with pytest.raises(InvalidSetting) as excinfo:
        Settings.from_env()

    assert str(excinfo.value) == "APOSTROPHE_API_DOCS is invalid; see .env.example"
    assert "docs-secret" not in str(excinfo.value)


def test_from_env_ignores_the_environment_for_selectable_and_operator_languages(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("APOSTROPHE_SECRET_KEY", "k")
    monkeypatch.setenv("APOSTROPHE_SELECTABLE_LANGUAGES", "de")
    monkeypatch.setenv("APOSTROPHE_OPERATOR_LANGUAGE", "de")

    settings = Settings.from_env()

    assert settings.selectable_languages == (ENGLISH,)
    assert settings.operator_language == ENGLISH


def test_a_forced_language_other_than_the_test_locale_is_refused() -> None:
    with pytest.raises(InvalidSetting) as excinfo:
        Settings(secret_key="k", forced_language=GERMAN)

    assert "APOSTROPHE_FORCED_LANGUAGE" in str(excinfo.value)


def test_a_forced_test_locale_is_accepted_with_the_real_directory() -> None:
    assert Settings(secret_key="k", forced_language=TEST_LOCALE).forced_language == TEST_LOCALE


def test_a_forced_test_locale_is_refused_when_the_directory_has_no_such_catalog(
    tmp_path: Path,
) -> None:
    locales = _locales_with_german(tmp_path, _GERMAN_COMPLETE)

    with pytest.raises(InvalidSetting) as excinfo:
        Settings(secret_key="k", locales_dir=locales, forced_language=TEST_LOCALE)

    assert "APOSTROPHE_FORCED_LANGUAGE" in str(excinfo.value)


def test_the_test_locale_is_refused_as_selectable_and_as_operator_language() -> None:
    with pytest.raises(InvalidSetting) as selectable:
        Settings(secret_key="k", selectable_languages=(ENGLISH, TEST_LOCALE))
    with pytest.raises(InvalidSetting) as operator:
        Settings(secret_key="k", operator_language=TEST_LOCALE)

    assert "selectable_languages" in str(selectable.value)
    assert "operator_language" in str(operator.value)


def test_a_complete_real_language_is_accepted_as_selectable_and_operator_language() -> None:
    settings = Settings(
        secret_key="k",
        locales_dir=FIXTURE_LOCALES,
        selectable_languages=(ENGLISH, GERMAN),
        operator_language=GERMAN,
    )

    assert settings.selectable_languages == (ENGLISH, GERMAN)


def test_a_complete_german_in_a_temporary_directory_is_accepted(tmp_path: Path) -> None:
    locales = _locales_with_german(tmp_path, _GERMAN_COMPLETE)

    Settings(secret_key="k", locales_dir=locales, selectable_languages=(ENGLISH, GERMAN))


@pytest.mark.parametrize(
    ("german", "missing"),
    [
        ('msgid "a.one"\nmsgstr "Eins"\n', "a.two"),
        (
            _GERMAN_COMPLETE.replace('msgid "a.two"', '#, fuzzy\nmsgid "a.two"'),
            "a.two",
        ),
        (_GERMAN_COMPLETE.replace('msgstr[1] "%(n)s Dinge"', 'msgstr[1] ""'), "a.items"),
    ],
    ids=["absent", "fuzzy", "empty-plural-form"],
)
def test_an_incomplete_selectable_language_is_refused_naming_the_tag_and_the_key(
    tmp_path: Path, german: str, missing: str
) -> None:
    locales = _locales_with_german(tmp_path, german)

    with pytest.raises(IncompleteLanguage) as excinfo:
        Settings(secret_key="k", locales_dir=locales, selectable_languages=(ENGLISH, GERMAN))

    assert "de" in str(excinfo.value)
    assert missing in str(excinfo.value)


def test_an_incomplete_operator_language_is_refused(tmp_path: Path) -> None:
    locales = _locales_with_german(tmp_path, 'msgid "a.one"\nmsgstr "Eins"\n')

    with pytest.raises(IncompleteLanguage):
        Settings(secret_key="k", locales_dir=locales, operator_language=GERMAN)


def test_the_refusal_names_only_the_first_five_missing_keys(tmp_path: Path) -> None:
    locales = _locales_with_german(tmp_path, "")
    english = locales / "en" / "LC_MESSAGES" / "apostrophe.po"
    extra = "".join(f'msgid "k.{n}"\nmsgstr "v{n}"\n\n' for n in range(8))
    english.write_text(english.read_text(encoding="utf-8") + extra, encoding="utf-8")

    with pytest.raises(IncompleteLanguage) as excinfo:
        Settings(secret_key="k", locales_dir=locales, operator_language=GERMAN)

    message = str(excinfo.value)
    assert "k.1" in message
    assert "k.7" not in message


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("/srv/records", Path("/srv/records")),
        (None, Path("~/apostrophe-error-records")),
        # Never `Path("")`, which would be the checkout.
        ("", Path("~/apostrophe-error-records")),
    ],
    ids=["set", "unset", "empty"],
)
def test_from_env_reads_the_error_records_directory_unexpanded(
    monkeypatch: pytest.MonkeyPatch, raw: str | None, expected: Path
) -> None:
    monkeypatch.setenv("APOSTROPHE_SECRET_KEY", "k")
    if raw is None:
        monkeypatch.delenv("APOSTROPHE_ERROR_RECORDS_DIR")
    else:
        monkeypatch.setenv("APOSTROPHE_ERROR_RECORDS_DIR", raw)

    assert Settings.from_env().error_records_dir == expected


def test_settings_built_by_hand_keep_no_error_records_and_know_no_release() -> None:
    settings = Settings(secret_key="k")

    assert settings.error_records_dir is None
    assert settings.release == "unknown"


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("a" * 40, "a" * 40),
        (None, "unknown"),
        ("", "unknown"),
        ("not-a-commit", "unknown"),
    ],
    ids=["valid", "missing", "empty", "malformed"],
)
def test_from_env_reads_the_release_and_never_refuses_it(
    monkeypatch: pytest.MonkeyPatch, raw: str | None, expected: str
) -> None:
    monkeypatch.setenv("APOSTROPHE_SECRET_KEY", "k")
    if raw is None:
        monkeypatch.delenv("APOSTROPHE_RELEASE", raising=False)
    else:
        monkeypatch.setenv("APOSTROPHE_RELEASE", raw)

    assert Settings.from_env().release == expected


def test_from_env_reads_place_tables_from_the_checkouts_front(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("APOSTROPHE_SECRET_KEY", "k")
    checkout = Path(__file__).resolve().parents[1]

    assert Settings.from_env().place_tables_dir == checkout / "web" / "place-tables"


def test_settings_built_by_hand_read_no_place_tables() -> None:
    assert Settings(secret_key="k").place_tables_dir is None
