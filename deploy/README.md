# Deploy, from zero (docs/adr/0016, docs/adr/0017)

Render hosts the app, Turso hosts the database and UptimeRobot watches `/health`. **No
daily copy runs yet**, and no command makes a copy today. This repository is public, so encrypted copies go to the private
repository `GonzaloZevallos/apostrophe-backups`, one branch per copy (docs/adr/0017's
second amendment; the first one, Cloudflare R2, needed a credit card even on its free
tier). No secret of any kind lives in this repository: everything below with a value is set
by hand, outside git.

## 1. Turso

1. Create a database in region `aws-us-east-1` (the region this plan picks; Render's
   own service below runs in the same region, so every statement stays inside one AWS
   region instead of crossing the Atlantic on every request).
2. Note its `libsql://…` URL: `APOSTROPHE_DATABASE_URL`.
3. Create a **full-access** token for the app itself (`turso db tokens create`) —
   `APOSTROPHE_DATABASE_AUTH_TOKEN`, Render's secret, below.
4. Turso's own continuous write log gives point-in-time restore for the last 24 hours
   (the human's loss bound, ADR-0016) — nothing to configure for that; it is the
   product's default.

## 2. Render

1. Connect this repository; Render reads `render.yaml` (a Blueprint) and creates one
   web service, `apostrophe`, region `virginia`.
2. Fill in its environment (every value below is `sync: false` in `render.yaml`, so
   Render never gets them from this repo):
   - `APOSTROPHE_SECRET_KEY` — a fresh one, per `.env.example`'s instructions. Changing
     it closes every open session.
   - `APOSTROPHE_DATABASE_URL` — Turso's `libsql://…` URL, from step 1.2.
   - `APOSTROPHE_DATABASE_AUTH_TOKEN` — the full-access token, from step 1.3.
   - `APOSTROPHE_PUBLIC_URL` — `https://<the Render subdomain, or the custom domain>`.
   - `APOSTROPHE_TRUSTED_PROXIES=10.0.0.0/8,172.16.0.0/12,192.168.0.0/16` — the three
     RFC 1918 private ranges, **not** `0.0.0.0/0`. A web service is "not *directly*
     reachable via the public internet" (`render.com/docs/web-services`, checked
     2026-10-04) — only Render's own load balancer, which "terminates SSL for inbound
     HTTPS requests, then forwards those requests to your web service over HTTP" (same
     page), can ever reach the port `scripts/serve.sh` binds — but that fact alone does
     **not** make `0.0.0.0/0` safe: a value covering every address stops start-up, since
     any visitor could claim any address.

     Render publishes no fixed, versioned CIDR for its load balancer the way a cloud
     provider's own address-ranges page does (its own default Python buildpack sets
     `FORWARDED_ALLOW_IPS=*` for exactly that reason,
     `render.com/docs/environment-variables`, same date), so this value cannot be
     Render's own confirmed range either. What it must do instead is tell a genuine
     client's address apart from an internal hop without needing Render's range at
     all: a real client's address is, by definition, never inside RFC 1918 private
     space, so the walk still finds it and stops there — the first public address in
     the header — whether or not Render's own hop happens to be one of these ranges
     too. This is the same shape `tests/accounts/test_client_address.py`'s
     `test_two_trusted_hops_plus_a_spoofed_leftmost_entry_take_the_real_client`
     already proves for one such range (`10.0.0.0/8`); it does not, and cannot, prove
     Render's edge actually connects from inside these ranges — that is confirmed on
     this deployment specifically only by the go-live checklist's two-network check
     (section 8), by hand. If Render ever documents its own load balancer's range,
     prefer that over this private-range convention.
3. Auto-deploy is on (`autoDeploy: true`): every merge to `master` deploys. There is no
   pre-deploy command: the schema is migrated only by `upgrade_to_head`, inside
   `app.main`'s `lifespan`, once, at startup.
4. Render's own edge terminates TLS and is the only thing that can reach the service;
   nothing here binds to a public interface of its own (`scripts/serve.sh` still binds
   `0.0.0.0`, because Render's edge is what sits in front of it, not a VM's NIC).

## 3. The `age` identity and recipient

1. Generate one keypair on a machine that is **not** Render, Turso or GitHub, e.g. your
   own laptop: `age-keygen -pq=false -o identity.txt`. Keep `-pq=false`: by default
   `age-keygen` v1.4.0 makes a post-quantum key, which this project's code rejects.
2. Commit only the **recipient** line it prints (`age1…`) to
   `deploy/age-recipient.txt`, replacing the placeholder already there. A recipient is
   a public key: this file has nothing to protect.
3. Keep `identity.txt` — the line starting `AGE-SECRET-KEY-1…` — off every provider
   this plan uses. Store it wherever you already keep a password or a key outside this
   project (a password manager, a safe). It is never pasted into Render, Turso or
   GitHub, and never committed: `tests/test_no_secrets.py` fails the build if it ever
   is.

## 4. The private backups repository

The owner does this by hand, once: create the repository `apostrophe-backups` under the
same account, **private**, with "Add a README" ticked, and confirm its default branch is
`main`. `main` is never a copy.

**The host key.** `deploy/github_known_hosts` pins GitHub's ed25519 SSH host key, the one
SSH to the backups repository is to be checked against. Check it by hand when you touch it:
`ssh-keygen -lf deploy/github_known_hosts` must print
`SHA256:+DiY3wvvV6TuJJhbpZisF/zLDA0zPMSvHdkr4UvCOqU`, the ed25519 fingerprint on GitHub's
"GitHub's SSH key fingerprints" documentation page (the same key is in the `ssh_keys` field
of `api.github.com/meta`). `tests/deploy/test_github_known_hosts.py` pins the same
fingerprint.

**Size.** A copy must stay under 90 MB, because GitHub refuses a file over 100 MB. Nothing
enforces that limit today. When a copy gets near it, the remedy is to move the destination
through a new ADR-0017 amendment, not to raise the limit here.

## 5. UptimeRobot

Create an HTTP(s) monitor on `https://<the public URL>/health`, interval 5 minutes.
The endpoint answers `{"status": "ok"}` only — no business name, id or count, so the
monitor (outside any session) learns nothing about who uses the installation.

## 6. The restore drill (`scripts/drill.py`)

Run by hand — there is no timer and no notification channel (PRD: no new admin
surface). It takes a Sealed copy, one `age` file holding the database and the row count of
each of its tables, and the plain X25519 identity file of section 3. From the repository
root:

```
uv run --locked python -m scripts.drill <copy.age> --identity <file>
```

**No command makes a copy in this format yet, and no daily copy runs.** There is no real
copy to run the drill on, so the monthly and go-live drills cannot be met.

A run opens the copy in a temporary directory of its own, checks it, compares each
table's row count with the recorded one and removes that directory before it prints
anything. It prints its report on stdout: `integrity:` (`ok` or `not sound`), `row counts:`
(one table per line) and `latest change:` (the newest across `sale`, `payment`,
`stock_entry` and `expense`, in UTC, or `none recorded`). A `warning:` line follows when
that change is more than 2 days old; it measures the last recorded change, not the copy's
age, and does not change the result. A reading that failed is left out of the report.

The copy passes only when integrity is `ok`, no reading failed and every table matches its
recorded count: exit status 0 and no failure line. A database with no tables does not
pass. When the drill does not pass it exits 1, or 128 plus the signal number when it was
interrupted, and its last line, on stderr, is one of these (when stderr cannot be written,
the line is lost and the exit status is the only sign):

- `drill failed: the copy cannot be opened.` — check each cause: a wrong identity, or an
  identity file that is not a plain X25519 one (post-quantum, or protected with a
  passphrase); a mistyped path to the copy or to the identity file; a file that cannot be
  read (permissions or a read error); a damaged or cut `.age` file; no database inside; a
  copy in the earlier format (below).
- `drill failed: the row counts in the copy are absent or malformed.` — the copy cannot be
  checked; get another copy.
- `drill could not run: the encryption library is not installed.` — run it with
  `uv run --locked`, as above, which installs the library.
- `check failed: the copy is damaged, cannot be read or does not match its recorded
  counts.` — get another copy. When they are known, the same line goes on with
  `Tables that differ: <name>, <name>.`
- `drill could not run on this machine: this says nothing about the copy.` — fix the
  machine (disk space, permissions, memory, `TMPDIR`) and run the drill again. A report
  that cannot be written in full (stdout closed, a full disk, a pipe closed early) ends this
  way too.
- `drill interrupted: this run gives no verdict on the copy.` — the run was interrupted:
  exit status 129 (SIGHUP, a closed terminal), 130 (SIGINT, Ctrl+C) or 143 (SIGTERM, an
  ordinary `kill`). It gives no verdict, good or bad, even with a report above it. Run the
  drill again.
- `decrypted data may remain: the temporary directory could not be removed. Delete the
  apostrophe-drill-* directory by hand.` — that run gives no verdict on the copy, good or
  bad, even with a report above it. First delete the `apostrophe-drill-*` directory by
  hand, then fix what blocked the removal, then run the drill again. After an interruption
  the exit status is still 128 plus the signal number.

The `apostrophe-drill-*` directory is made in `TMPDIR` when it is set. When it is not,
Python picks the first usable of `TEMP`, `TMP`, `/tmp`, `/var/tmp`, `/usr/tmp` and the
directory the drill was run from: normally `/tmp` when neither `TEMP` nor `TMP` is set.
Ctrl+C, a closed terminal and an ordinary `kill` now clean up. A forced end (such as a
SIGKILL, a power cut or `Ctrl+\`) or a failed removal can still leave `apostrophe-drill-*`
there, under the system temporary directory or `TMPDIR`, with decrypted data in it. A
failed removal is reported with the `decrypted data may remain` line; a forced end leaves
no line, so look for the directory and delete it by hand.

Every command below runs from the repository root and stays out of its working tree:
start with `umask 077; d="$(mktemp -d)"`, and finish with `rm -rf "$d"` once you have
read the result. If a run is interrupted before that last command, `$d` is left behind
with decrypted data in it — find it and remove it by hand. An interrupted point-in-time
check (below) also leaves its temporary Turso database: find `apostrophe-restore-…` in
`turso db list` and destroy it by hand.

**An `age`-encrypted copy** (a branch of the private backups repository, named
`backup-<UTC %Y%m%dT%H%M%SZ>-<run_id>.db.age` and holding one file of the same name — the
one format this README and `scripts/newest_backup.py`'s own filter share). No daily copy
runs yet, so there is only what that repository already holds. The restore uses your own
SSH access to the private repository, never a deploy key:

```
umask 077; d="$(mktemp -d)"
git ls-remote --heads git@github.com:GonzaloZevallos/apostrophe-backups.git \
  | uv run --no-project python scripts/newest_backup.py
# read that command's `name:` and `created_at:` lines, then:
git clone --depth 1 --single-branch --branch <name> \
  git@github.com:GonzaloZevallos/apostrophe-backups.git "$d/copy"
age -d -i identity.txt -o "$d/restored.db" "$d/copy/<name>"
test -s "$d/restored.db" &&
sqlite3 -readonly "$d/restored.db" "PRAGMA integrity_check"
rm -rf "$d"
```

Only a printed `ok` is a pass.

The copies already in the backups repository are in the earlier format, with no recorded
counts: check them with the block above. The drill answers that they cannot be opened,
which does not mean that the key is wrong or that the copy is lost.

`scripts/newest_backup.py` is the only way to choose which copy is newest — it reads the
branch names, never a commit time. The monthly drill also checks the latest copy's size:
90 MB (section 4) is a limit, not a guard, and a copy close to it means the destination
needs moving.

**Turso's point-in-time restore**, for anything inside the last 24 hours. This is planned
hosting: these Turso commands have not been exercised. The block is a check, not a recovery
procedure — the live database is only read, and the app keeps using it — and it does not use
`scripts/drill.py`. It needs your own `turso` login.

- `turso db create <name> --from-db <existing> --timestamp <RFC 3339 time>` creates a new
  database as the existing one was at that time, for example `2026-01-31T10:10:10-03:00`;
  `--wait` waits until it is ready, and with more than one group it also needs `--group`
  (`docs.turso.tech/cli/db/create`, checked 2026-12-24). A name holds only lowercase
  letters, numbers and dashes, at most 64 characters
  (`docs.turso.tech/api-reference/databases/create`, same date).
- `turso db export <database> --output-file <file>` writes a database to a local SQLite
  file, which may not contain the latest changes (`docs.turso.tech/cli/db/export`,
  checked 2026-12-24).
- `turso db destroy <database-name>` destroys a database
  (`docs.turso.tech/cli/db/destroy`, checked 2026-12-24).

Replace `<live-db>` with the live database's name and `<before-the-bad-change>` with a time
BEFORE the change you want to undo:

```
umask 077; d="$(mktemp -d)"
tmp="apostrophe-restore-$(date -u +%Y%m%d%H%M%S)"; echo "$tmp"

test -n "$d" &&
turso db create "$tmp" --from-db <live-db> --timestamp <before-the-bad-change> --wait &&
turso db export "$tmp" --output-file "$d/restored.db" &&
turso db export <live-db> --output-file "$d/live.db" &&
test -s "$d/restored.db" &&
sqlite3 "$d/restored.db" "PRAGMA wal_checkpoint(truncate);" &&
test ! -s "$d/restored.db-wal" &&
test "$(sqlite3 -readonly "$d/restored.db" "PRAGMA integrity_check")" = ok &&
test -s "$d/live.db" &&
sqlite3 "$d/live.db" "PRAGMA wal_checkpoint(truncate);" &&
test ! -s "$d/live.db-wal" &&
test "$(sqlite3 -readonly "$d/live.db" "PRAGMA integrity_check")" = ok &&
uv run --no-project python -c 'import sys; from pathlib import Path; from scripts.drill import compare_counts, row_counts; restored, live = (row_counts(Path(p)) for p in sys.argv[1:]); print("restored row counts:", restored); print("tables whose count differs:", compare_counts(restored, live))' "$d/restored.db" "$d/live.db"

# run these whatever happened above, one at a time: the first asks you to confirm
turso db destroy "$tmp"
rm -rf "$d"
```

The last command of the chain is information, not a gate: it names the tables whose row
count changed since the timestamp, and exits 0 either way. A row that was edited, not added
or removed, does not show.

If the create failed because a database with that name already exists, do NOT destroy it:
it is not the one this run made. After any other failure of the create, look for the name in
`turso db list` (`docs.turso.tech/cli/db/list`, checked 2026-12-24) before destroying.

**Cadence**: once before going live (the go-live gate, section 8), after any change to
how the app or its backup is configured, and monthly thereafter — the same cadence the
30-day retention is sized against. That 30-day rule lives in `scripts/newest_backup.py`,
and nothing prunes today.

## 7. Cut-over — "Pasar los datos de casa a Turso"

This is planned hosting: the Turso commands below have not been exercised.

1. Stop the home app (`scripts/serve.sh`'s process).
2. `umask 077; d="$(mktemp -d)"`, then copy `apostrophe.db` (the home file) to
   `"$d/the-copy.db"`.
3. Check the copy. Both commands must succeed (exit status 0) before anything below:
   ```
   test -s "$d/the-copy.db" &&
   test "$(sqlite3 -readonly "$d/the-copy.db" "PRAGMA integrity_check")" = ok
   ```
4. Import into Turso with `turso db import "$d/the-copy.db"`
   (`docs.turso.tech/cli/db/import`, checked 2026-12-24; with more than one group it also
   needs `--group`). That command's own docs require the source file to be in WAL journal
   mode first (`docs.turso.tech/cloud/migrate-to-turso`, checked 2026-10-04):
   ```
   test -s "$d/the-copy.db" &&
   sqlite3 "$d/the-copy.db" "PRAGMA journal_mode='wal'; PRAGMA wal_checkpoint(truncate);"
   ```
   Run this on **the copy only**, never on the home app's own file — the home app
   keeps using its file in whatever journal mode it was in, and is never restarted
   against it again after this section's step 8.

   `<imported-db>` below is the database the import creates, named after the file without
   its `.db` extension: `the-copy` here (`docs.turso.tech/cloud/migrate-to-turso`, checked
   2026-12-24).
5. Export the imported database back, with your own `turso` login, and check the file. It
   must be the database Render's URL names
   (`docs.turso.tech/cli/db/export`, checked 2026-12-24; the page warns that an export may
   not contain the latest changes):
   ```
   turso db export <imported-db> --output-file "$d/imported.db" &&
   test -s "$d/imported.db" &&
   sqlite3 "$d/imported.db" "PRAGMA wal_checkpoint(truncate);" &&
   test ! -s "$d/imported.db-wal" &&
   test "$(sqlite3 -readonly "$d/imported.db" "PRAGMA integrity_check")" = ok
   ```
6. Compare row counts, `alembic_version` included, from the repository root. It must exit 0:
   it exits 1 if any table differs, or if either file has no tables.
   ```
   test -s "$d/the-copy.db" && test -s "$d/imported.db" &&
   uv run --no-project python -c 'import sys; from pathlib import Path; from scripts.drill import compare_counts, row_counts; home, imported = (row_counts(Path(p)) for p in sys.argv[1:]); differing = compare_counts(home, imported); print("tables that differ:", differing); sys.exit(1 if differing or not home or not imported else 0)' "$d/the-copy.db" "$d/imported.db"
   ```
   If every table differs or is missing, check the database name before importing again.
7. Only once 3, 5 and 6 all hold: start the Render service and hand out the public
   URL.
8. Never restart the home app against the old file afterwards — Turso is the one
   database from this point on.
9. `rm -rf "$d"`.

## 8. Go-live gate checklist (PRD: publishing is a gate for the whole installation)

- [ ] The restore drill (section 6) passes on a real Sealed copy.
- [ ] A sale recorded on the published app less than 1 minute before the chosen time is
      still there after a Turso point-in-time restore to that time, into a scratch target.
- [ ] A daily copy runs and its newest copy is under 2 days old (none is scheduled today).
- [ ] Two-network check: from network A, 20 failed logins lock network A's address;
      from network B, a correct login still succeeds.

Nobody gets the public URL until every box above is checked.

## 9. Deploying a release that changes pricing (docs/adr/0034)

Deploy while no invitation is being accepted and no price is being recorded: migration
0014 adds the `pricing_settings` row every business needs and the `price_entry.vip_price`
column, and the previous release does neither, so the two versions must not run side by side.
