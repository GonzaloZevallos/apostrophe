# Deploy, from zero (docs/adr/0016, docs/adr/0017)

The planned hosting is Render for the app, Turso for the database and UptimeRobot watching
`/health`. `python -m scripts.daily_copy` makes an encrypted copy of the local SQLite
database and pushes it; **a copy runs daily only once the owner installs the schedule** of
[section 11](#11-schedule). This repository is public, so encrypted copies go to the private
repository `GonzaloZevallos/apostrophe-backups`, one branch per copy (docs/adr/0017's
second amendment; the first one, Cloudflare R2, needed a credit card even on its free
tier). No secret of any kind lives in this repository: everything below with a value is set
by hand, outside git.

For the daily copy, do sections 3 and 4, then
[10, before the first real run](#10-before-the-first-real-run) and
[11, the schedule](#11-schedule). See also
[12, secrets off the machine](#12-secrets-off-the-machine) and
[13, after a crash](#13-after-a-crash).
To recover from a copy, see [14, recover for real](#14-recover-for-real).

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

1. Generate one keypair on a computer **other than the one that runs the app** (and not on
   Render, Turso or GitHub), or write it straight onto removable media:
   `age-keygen -pq=false -o <identity file>`, where `<identity file>` is a path outside this
   checkout. Keep `-pq=false`: by default `age-keygen` v1.4.0 makes a post-quantum key,
   which this project's code rejects. An `identity.txt` already on the app's machine must
   be moved off it before the first copy.
2. Commit only the **recipient** line it prints (`age1…`) to
   `deploy/age-recipient.txt`, replacing the line already there. A recipient is
   a public key: this file has nothing to protect.
3. Keep the identity file — the line starting `AGE-SECRET-KEY-1…` — off the app's machine
   and off every provider this plan uses. Store it wherever you already keep a password or a
   key outside this project (a password manager, a safe). It is never pasted into Render,
   Turso or GitHub, and never committed: `tests/test_no_secrets.py` fails the build if it
   ever is.

## 4. The private backups repository

The owner does this by hand, once: create the repository `apostrophe-backups` under the
same account, **private**, with "Add a README" ticked, and confirm its default branch is
`main`. `main` is never a copy.

**The deploy key**, on the app's machine. It has no passphrase, so that a scheduled run can
use it:

```
mkdir -p ~/.config/apostrophe && chmod 700 ~/.config/apostrophe
ssh-keygen -t ed25519 -N '' -C apostrophe-backup -f ~/.config/apostrophe/backup_deploy_key
chmod 600 ~/.config/apostrophe/backup_deploy_key
cat ~/.config/apostrophe/backup_deploy_key.pub
```

Add the printed public half to the backups repository (Settings, Deploy keys) with "Allow
write access" ticked. Whoever holds this key can delete copies.

**Rotating the key**, only after section 10 has been done once, because step 4 is a real run
that also deletes expired copies. In this order:

1. Create the new key under another name:
   ```
   ssh-keygen -t ed25519 -N '' -C apostrophe-backup -f ~/.config/apostrophe/backup_deploy_key.new
   cat ~/.config/apostrophe/backup_deploy_key.new.pub
   ```
2. Add that public half as a deploy key with "Allow write access".
3. Set the current key aside and move the new one into its place:
   ```
   k=~/.config/apostrophe/backup_deploy_key
   mv "$k" "$k.old" && mv "$k.pub" "$k.old.pub" &&
   mv "$k.new" "$k" && mv "$k.new.pub" "$k.pub" && chmod 600 "$k"
   ```
4. From the checkout root, run `.venv/bin/python -m scripts.daily_copy` and wait for
   `daily copy pushed:`. `--check` is not enough: it only reads. If the run fails, put the
   old key back and find out why:
   ```
   k=~/.config/apostrophe/backup_deploy_key
   mv "$k" "$k.new" && mv "$k.pub" "$k.new.pub" &&
   mv "$k.old" "$k" && mv "$k.old.pub" "$k.pub"
   ```
5. Only after that line, remove the old key on GitHub, then
   `rm ~/.config/apostrophe/backup_deploy_key.old ~/.config/apostrophe/backup_deploy_key.old.pub`.

**The database file.** Only its owner should read it. With the path of section 10, step 4:

```
db=/absolute/path/apostrophe.db
for f in "$db" "$db-journal" "$db-wal" "$db-shm"; do
  if [ -e "$f" ]; then chmod 600 "$f"; fi
done
```

**The host key.** `deploy/github_known_hosts` pins GitHub's ed25519 SSH host key, the one
SSH to the backups repository is to be checked against. Check it by hand when you touch it:
`ssh-keygen -lf deploy/github_known_hosts` must print
`SHA256:+DiY3wvvV6TuJJhbpZisF/zLDA0zPMSvHdkr4UvCOqU`, the ed25519 fingerprint on GitHub's
"GitHub's SSH key fingerprints" documentation page (the same key is in the `ssh_keys` field
of `api.github.com/meta`). `tests/deploy/test_github_known_hosts.py` pins the same
fingerprint.

**Size.** A copy must stay under 90 MB, because GitHub refuses a file over 100 MB. A copy
over 90 MB is refused before anything is sent, with
`daily copy failed: the encrypted copy is over the size limit and was not pushed.` When a
copy gets near it, the remedy is to move the destination through a new ADR-0017 amendment,
not to raise the limit here.

## 5. UptimeRobot

Create an HTTP(s) monitor on `https://<the public URL>/health`, interval 5 minutes.
The endpoint answers `{"status": "ok"}` only — no business name, id or count, so the
monitor (outside any session) learns nothing about who uses the installation.

## 6. The restore drill (`scripts/drill.py`)

Run by hand — there is no timer and no notification channel (PRD: no new admin
surface). It takes a Sealed copy, one `age` file holding the database and the row count of
each of its tables, and the plain X25519 identity file of section 3. **The drill never touches
the real database. Never paste the private key (that file) in a chat, an issue or a log.**

**`python -m scripts.daily_copy` makes a copy in this format.** It runs daily only once the
owner installs the schedule of section 11. The first real copy exists after the first run of
section 10; until then there is none to run the drill on.

Run these from the checkout root, in one terminal:
1. **Clock and directory.** `date -u` must agree with a phone; if not, fix the clock. Then
   `umask 077; d="$(mktemp -d "${TMPDIR:-/tmp}/apostrophe-restore-XXXXXX")"`, after which
   `ls -ld "$d"` must show `drwx------`; if not, stop.
2. **Identity.** Mount its removable media; give `--identity` the mounted path, without copying
   (`ls <file>` must find it). Only if it must be copied, copy it to `"$d/identity.txt"` and
   nowhere else (media is preferred: deleting does not guarantee that an SSD has erased it).
3. **Choose** the newest copy:
   ```
   git ls-remote --heads git@github.com:GonzaloZevallos/apostrophe-backups.git \
     | uv run --no-project python scripts/newest_backup.py --now "$(date -u +%Y%m%dT%H%M%SZ)"
   ```
   `name:` and `created_at:` should be what you expect. A copy `skipped, dated in the future`
   is a candidate too. On an `error:` line, fix what it names (usually access) and repeat.
4. **Clone** each candidate with your own SSH access, never the deploy key:
   ```
   git clone --depth 1 --single-branch --branch <name> \
     git@github.com:GonzaloZevallos/apostrophe-backups.git "$d/<name>"
   ```
   `ls -l "$d/<name>/<name>"` must show the copy and its size; if not, check name and access.
5. **Drill** each candidate:
   `uv run --locked python -m scripts.drill "$d/<name>/<name>" --identity <file>`.
   It passes with exit status 0 and no failure line; if not, see the result lines below.
6. Doing section 14? Do this step only when section 14 tells you to. **Clean up**, even
   after a failure: `rm -rf "$d"`, then `udisksctl unmount -b /dev/<device>` and remove the
   media. `ls "$d"` must find nothing and `lsblk` no mount point for the device; if not,
   close what is using it and repeat.

A run opens the copy in a temporary directory of its own, checks it, compares each
table's row count with the recorded one, recomputes each Product photo's checksum and
removes that directory before it prints anything. It prints its report on stdout: `integrity:` (`ok` or `not sound`), `row counts:`
(one table per line) and `latest change:` (the newest across `sale`, `payment`,
`stock_entry` and `expense`, in UTC, or `none recorded`). A `warning:` line follows when
that change is more than 2 days old; it measures the last recorded change, not the copy's
age, and does not change the result. A reading that failed is left out of the report.

The copy passes only when integrity is `ok`, no reading failed, every table matches its
recorded count and every Product photo matches its checksum: exit status 0 and no failure
line. A database with no tables does not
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
  `Tables that differ: <name>, <name>.` `product_photo` there can mean a lost row or
  changed bytes: a photo, thumbnail or checksum that no longer matches.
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

**Copies in the earlier format** (made before `scripts.daily_copy`, no recorded counts): the
drill cannot open them, which does not mean a wrong key or a lost copy. After steps 1 to 4,
`age -d -i <file> -o "$d/restored.db" "$d/<name>/<name>"` gives the database, and
`sqlite3 -readonly "$d/restored.db" "PRAGMA integrity_check"` must print `ok` (if not, try
another copy). Then do step 6. They can remain for up to 30 days after they were made.

Every command below runs from the repository root and stays out of its working tree:
start with `umask 077; d="$(mktemp -d)"`, and finish with `rm -rf "$d"` once you have
read the result. If a run is interrupted before that last command, `$d` is left behind
with decrypted data in it — find it and remove it by hand. An interrupted point-in-time
check (below) also leaves its temporary Turso database: find `apostrophe-restore-…` in
`turso db list` and destroy it by hand.

`scripts/newest_backup.py` is the only way to choose which copy is newest — it reads the
branch names, never a commit time. The monthly drill also checks the latest copy's size:
a copy over 90 MB (section 4) is not pushed, and one close to it means the destination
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

**Cadence**: once before relying on the copy (and at the go-live gate), after any change to
how the app or its backup is configured, and monthly thereafter — the same cadence the
30-day retention is sized against. That 30-day rule lives in `scripts/newest_backup.py`,
and each successful `scripts.daily_copy` run deletes the expired copies.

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

- [ ] The drill of section 6 passes on the newest Sealed copy.
- [ ] A sale recorded on the published app less than 1 minute before the chosen time is
      still there after a Turso point-in-time restore to that time, into a scratch target.
- [ ] A daily copy runs and `.venv/bin/python -m scripts.daily_copy --check` passes.
- [ ] Two-network check: from network A, 20 failed logins lock network A's address;
      from network B, a correct login still succeeds.

Nobody gets the public URL until every box above is checked.

## 9. Deploying a release that changes pricing (docs/adr/0034)

Deploy while no invitation is being accepted and no price is being recorded: migration
0014 adds the `pricing_settings` row every business needs and the `price_entry.vip_price`
column, and the previous release does neither, so the two versions must not run side by side.

## 10. Before the first real run

A real run pushes a copy and then **deletes** the expired ones. Do these in order, after
sections 3 and 4.

1. **Clock.** Run `date -u` and compare it with a phone. With a clock more than 30 days
   ahead, a successful run deletes every real copy except the new one.
2. **What the run will delete.** Use your own SSH access, never the deploy key. From the
   repository root, list once and feed both queries:
   ```
   listing="$(git ls-remote --heads git@github.com:GonzaloZevallos/apostrophe-backups.git)" && {
     printf '%s\n' "$listing" | uv run --no-project python scripts/newest_backup.py expired --now "$(date -u +%Y%m%dT%H%M%SZ)"
     printf '%s\n' "$listing" | uv run --no-project python scripts/newest_backup.py
   }
   ```
   The first command names the expired copies, the second shows the newest one. Both are
   needed: `expired` never lists the current newest copy, but the run lists again after its
   push, so today's newest is deleted too if it is over 30 days old. If the listing itself
   fails, neither script runs: fix the access and repeat, because it says nothing about the
   copies. After a listing that worked,
   `error: no valid backup copy found in the listing` (exit status 1) means there is nothing
   to lose. Clone any copy worth keeping, still encrypted, to a place you choose:
   ```
   git clone --depth 1 --single-branch --branch <name> \
     git@github.com:GonzaloZevallos/apostrophe-backups.git <a place you choose>/<name>
   ```
3. **Identity.** It is kept off the app's machine. Where it is kept,
   `age-keygen -y <identity file>` (a path outside the checkout) must print the line in
   `deploy/age-recipient.txt`. If it is on removable media, unmount and unplug it
   afterwards.
4. **Database path.** `.env` must hold a literal
   `APOSTROPHE_DATABASE_URL=sqlite:////absolute/path/apostrophe.db`, with no `$HOME`, `~`,
   spaces or trailing comment: `scripts/serve.sh` lets the shell expand the value and the
   copy's own reader does not, so the two could name different files. The app need not be
   stopped first.
   1. From the checkout root, in the environment that normally starts the app, print the URL
      the app uses:
      ```
      bash -c 'set -a; if [ -f .env ]; then . ./.env; fi; printf "%s\n" "${APOSTROPHE_DATABASE_URL:-sqlite:///./apostrophe.db}"'
      ```
   2. Still in the checkout root, run `realpath` on what follows `sqlite:///` and note the
      path it prints.
   3. `test -s <that path>` must succeed (exit status 0).
   4. Write the line in `.env`, with that path and so four slashes, replacing any other line
      that sets it.
   5. Run the command of the first item again: it must print the URL you just wrote.
   6. Restart the app and confirm that the existing sales show. If they do not, stop here.
5. **Environment.** From the checkout root, `uv sync --locked`, repeated after any update
   that changes `uv.lock`. If the checkout is also used for development, run
   `uv sync --locked --extra dev` instead: the plain command removes that extra.
6. **Test the key.** `.venv/bin/python -m scripts.daily_copy --check`. On a repository with
   no copies, `check failed: there is no copy dated up to now.` with exit status 1 is the
   expected good result. If there are only old copies,
   `check failed: the newest copy is more than 26 hours old.` also proves that the key can
   read. A wrong or unregistered key takes about 10 minutes of retries before
   `check failed: the backups repository could not be reached.` Write access is proved only
   by the first copy.
7. **First copy, by hand.** `.venv/bin/python -m scripts.daily_copy` prints
   `daily copy pushed: <name>, of <database path>`: compare that path with the one noted in
   step 4. Then run the drill before relying on the copy. Run it on the computer that holds
   the identity, from its own clone of this repository, with your own SSH access and the
   exact `<name>` printed:
   ```
   umask 077; d="$(mktemp -d)" &&
   git clone --depth 1 --single-branch --branch <name> \
     git@github.com:GonzaloZevallos/apostrophe-backups.git "$d/copy" &&
   uv run --locked python -m scripts.drill "$d/copy/<name>" --identity <identity file, outside the checkout>
   rm -rf "$d"
   ```
   It must pass (section 6). The one exception: with the identity on removable media and no
   second computer, the drill may run on the app's machine with the media mounted. Read the
   identity from the media, never copy it, and unmount and unplug the media afterwards. If
   the checkout there is used for development, add `--extra dev` to `uv run --locked`.

## 11. Schedule

Only after section 10. Two systemd user services and two timers run the copy at 04:00 and
the check at 10:00, local time. The check must be at least two hours after the copy, or a
missed copy would still be under 26 hours old.

Run `mkdir -p ~/.config/systemd/user` and create these four files in it, replacing
`/path/to/apostrophe` with the checkout's absolute path.

`apostrophe-daily-copy.service`:

```
[Unit]
Description=Apostrophe daily copy

[Service]
Type=oneshot
WorkingDirectory=/path/to/apostrophe
ExecStart=/usr/bin/flock %t/apostrophe-daily-copy.lock /path/to/apostrophe/.venv/bin/python -m scripts.daily_copy
TimeoutStartSec=30min
```

`apostrophe-daily-copy.timer`:

```
[Unit]
Description=Apostrophe daily copy, every day

[Timer]
OnCalendar=*-*-* 04:00:00
Persistent=true
AccuracySec=1s

[Install]
WantedBy=timers.target
```

`apostrophe-daily-copy-check.service`:

```
[Unit]
Description=Apostrophe daily copy check

[Service]
Type=oneshot
WorkingDirectory=/path/to/apostrophe
ExecStartPre=/usr/bin/sleep 300
ExecStart=/usr/bin/flock %t/apostrophe-daily-copy.lock /path/to/apostrophe/.venv/bin/python -m scripts.daily_copy --check
TimeoutStartSec=1h
```

`apostrophe-daily-copy-check.timer`:

```
[Unit]
Description=Apostrophe daily copy check, every day

[Timer]
OnCalendar=*-*-* 10:00:00
Persistent=true
AccuracySec=1s

[Install]
WantedBy=timers.target
```

The services never load `.env` and have no `Restart=`. The check sleeps first, so that a
catch-up copy goes ahead of it. The time limits are not 10 minutes because the last push and
the deletion can run past the retries, and the check also sleeps and waits for the lock;
they are finite so that a hung run cannot hold the lock forever.

Turn the schedule on and confirm that both timers are listed:

```
loginctl enable-linger "$USER"
systemctl --user daemon-reload
systemctl --user enable --now apostrophe-daily-copy.timer apostrophe-daily-copy-check.timer
systemctl --user list-timers
```

To suspend the schedule, always disable the timers as well as stopping them, because `stop`
alone leaves them enabled for the next boot:

```
systemctl --user disable --now apostrophe-daily-copy.timer apostrophe-daily-copy-check.timer
```

Enabling them again can start a missed run at once. A copy delayed by more than five minutes
can cause a false alarm from the check; no data is lost.

Read the results of both units, in order, with:

```
journalctl --user -u apostrophe-daily-copy.service -u apostrophe-daily-copy-check.service
```

Failures appear only there, and nobody is warned if the machine is off.

## 12. Secrets off the machine

Keep the `age` identity and a saved copy of `APOSTROPHE_SECRET_KEY` outside the machine and
out of the backups repository. Save the secret key again if it changes.

- Without the identity **no copy can be opened**.
- Without the secret key every record is recovered, but each Business types its Telegram bot
  token again in Settings, Integrations.

The identity never stays on the machine. The secret key is in use there, in `.env`, so what
must exist elsewhere is its saved copy.

## 13. After a crash

A SIGKILL or a power cut can leave a temporary directory with unencrypted data. First
confirm that no copy or drill is running: the first command prints nothing, and the second
says neither `active` nor `activating`.

```
pgrep -af 'scripts\.(daily_copy|drill)'
systemctl --user is-active apostrophe-daily-copy.service apostrophe-daily-copy-check.service
```

Then look in `TMPDIR` or the system temporary directory (section 6 says which):

```
find "${TMPDIR:-/tmp}" -maxdepth 1 -type d \( -name 'apostrophe-daily-copy-*' -o -name 'apostrophe-drill-*' -o -name 'apostrophe-restore-*' \)
```

Remove each directory it prints, by its printed path: `rm -rf <printed path>`.

## 14. Recover for real

**This replaces the live database**; a routine drill ends at section 6. If damage was noticed
late, read *When the newest copy may already hold the damage* below first. Before starting:
- If the old machine is lost, stolen or may still be running, first remove its deploy key on
  GitHub (backups repository, Settings, Deploy keys) until it is no longer listed: it could
  keep pushing stale copies that become the newest.
- On the same machine, run instead the command below (`stop` alone leaves the timers enabled
  for the next boot); `systemctl --user list-timers` must then list neither.
  `systemctl --user disable --now apostrophe-daily-copy.timer apostrophe-daily-copy-check.timer`
- A replacement machine needs `git`, `uv` 0.12, Node 24, `age`, your own SSH access and a fresh
  clone of `master`. The same machine rebuilds only if its checkout was moved back, after
  `git pull` on `master`. Build with `uv venv --python 3.13`, `uv sync --locked`,
  `npm --prefix web ci` and `npm --prefix web run build`; each must exit 0, or fix its report.
- The checkout is at least as new as the release that made the copy (`git log -1` shows its
  date; if older, pull): startup migrates a schema forward and never back.
- `.env` holds the saved `APOSTROPHE_SECRET_KEY` and the literal absolute database URL
  (section 10, step 4); `stat -c %a .env` must print `600`, or `chmod 600 .env`. The
  database's directory must exist (`ls -d <directory>`), or create it.

1. Do steps 1 to 5 of section 6 and **do not clean up yet**. Of two candidates, restore the
   one with the later `latest change:`. Never restore a copy that fails the drill. If none
   passes, choose again with `--now` at least 6 minutes before the oldest failed copy's time,
   or clean up (section 6) and stop. `drill could not run on this machine` and
   `drill interrupted` are not failures of the copy: fix the cause and drill again.
2. Decrypt and extract, joined with `&&` and not a pipe:
   ```
   age -d -i <file> -o "$d/copy.tar" "$d/<name>/<name>" && tar -xf "$d/copy.tar" -C "$d" apostrophe.db
   ```
   `ls -l "$d/apostrophe.db"` must show a non-empty file; if not, fix what was reported.
3. Stop the app with Ctrl+C in the `serve.sh` terminal. Then run
   ```
   for pid in $(pgrep -f 'uvicorn app\.main:create_app'); do readlink "/proc/$pid/cwd"; done
   ```
   This checkout's path (`pwd -P`) must not appear; if it does, stop that app. Other paths are
   other apps: leave them alone. This misses an app run by another user, or started from
   another checkout against the same database: stop those yourself.
4. Move the old database aside and place the restored one: paste this whole block at the
   checkout root, editing only `db` (for a symlink, the real path, as in the copy's `daily copy
   pushed:` line). The old files are never deleted; never commit their directory.
```
d="$d" bash <<'EOF'
set -euo pipefail
db=/absolute/path/apostrophe.db
test -s "$d/apostrophe.db"
command -v pgrep >/dev/null
for pid in $(pgrep -f 'uvicorn app\.main:create_app' || true); do
  if [ "$(readlink "/proc/$pid/cwd")" = "$(pwd -P)" ]; then
    echo "the app is still running: $pid"; exit 1
  fi
done
env_db="$(sed -n 's|^APOSTROPHE_DATABASE_URL=sqlite:///||p' .env)"
test -n "$env_db"
test "$(realpath -m -- "$env_db")" = "$db"
aside="$(dirname -- "$db")/apostrophe-before-restore-$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -m 700 "$aside"
echo "old files go to: $aside"
if [ -e "$db" ]; then mv "$db" "$aside/"; fi
if [ -e "$db-journal" ]; then mv "$db-journal" "$aside/"; fi
if [ -e "$db-wal" ]; then mv "$db-wal" "$aside/"; fi
if [ -e "$db-shm" ]; then mv "$db-shm" "$aside/"; fi
install -m 600 "$d/apostrophe.db" "$db"
echo "the restored file is in place: $db"
EOF
```
5. The block ends with `the restored file is in place:`. If not, **do not start the app**: the old
   files are in the original place, the aside directory or both, and none was deleted.
   - No `old files go to:` line: nothing moved. If silent, check `db`, `.env`, step 2; re-run.
   - That line was printed: **do not run the block again** (one exception below). If
     `ls -la <aside>` shows the main database file, any file now at `db` is the new one:
     `mv <db> "$d/partial.db"`. If not, the file at `db` is the old database: leave it.
     Return the old files with `mv -n <aside>/* "$(dirname -- <db>)"/`; `ls -A <aside>` must
     then print nothing. If anything remains, do not start the app or touch `<aside>` or `db`; do
     step 7's clean-up, then stop. Otherwise fix the cause and go on from step 3.
   - Exception, only on a new machine that never held the database, when `ls -A <aside>`
     prints nothing: any file at `db` is the partial new one, so `mv <db> "$d/partial.db"`
     and run the block again. Never do this on the original machine.
6. Only after that last line, start the app with `scripts/serve.sh` (or fix what it
   reports). Sign in and, before use, compare the newest records with the drill's `latest
   change:`. If they differ, record nothing, stop the app, clean up (section 6) and start
   again with an older copy (`--now`, as in step 1). The first aside holds the newest data.
7. Now do section 6's clean-up step. However section 14 ends, also on giving up, do it.
8. On a replacement machine the backups repository exists: do not create it again. Repeat
   only *The deploy key* (a new key), *The database file* and *The host key* of section 4,
   then sections 10 and 11. On the same machine, first save any old copy still needed, still
   encrypted (section 10, step 2): a missed run can start at once and delete copies over 30
   days old. Then run the command below; `systemctl --user list-timers` must list both.
   `systemctl --user enable --now apostrophe-daily-copy.timer apostrophe-daily-copy-check.timer`

### When the newest copy may already hold the damage
For rows lost or wrong, noticed late, only this differs:
- As soon as damage is suspected, stop the app and run
  `systemctl --user disable --now apostrophe-daily-copy.timer apostrophe-daily-copy-check.timer`.
  Let a copy in progress finish, or run `systemctl --user stop apostrophe-daily-copy.service`.
  Go on once `systemctl --user is-active apostrophe-daily-copy.service` says `inactive`/`failed`.
- In section 6's step 3 change only the `--now` value: a UTC time at least 6 minutes before
  the damage (the script accepts copies dated up to 5 minutes after `--now`). This command
  takes this machine's local time and subtracts the 6 minutes; check the UTC it prints:
  `date -u -d "@$(( $(date -d '<YYYY-MM-DD HH:MM>' +%s) - 360 ))" +%Y%m%dT%H%M%SZ`
- Later copies are named as skipped. That is expected: do not drill or compare them.
- A passing drill shows that the copy is sound, not that it predates the damage. At step 6,
  look for the damage before recording anything. If it is still there, stop the app, do
  section 6's clean-up step and repeat with an earlier time.
- All recorded after that copy is lost from the app; the first database moved aside keeps it.
- Before enabling the timers again, save any older copy still needed, still encrypted.
