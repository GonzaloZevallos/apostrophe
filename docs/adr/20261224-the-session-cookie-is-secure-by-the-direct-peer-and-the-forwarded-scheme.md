---
status: accepted
date: 2026-12-24
summary: "The session cookie's `Secure` is decided by the direct peer: a trusted proxy's `X-Forwarded-Proto` or an https `public_url`; only a home-network peer beside a loopback proxy goes without it"
---

# The session cookie is `Secure` by the direct peer and the forwarded scheme

Amends docs/adr/0002-users-invitations-and-a-signed-session.md: its consequence "`Secure`
on the session cookie is decided only by configuration (`Settings.secure_cookie`, derived
from `public_url`), never guessed from the request" no longer holds. It builds on
docs/adr/0017, which put the published install behind a trusted proxy.

The app is opened on the home network over plain http and, from outside, through
Cloudflare Tunnel (`cloudflared`) on the same computer. With an https public address,
configuration alone gave a phone at home a `Secure` cookie over http, which its browser
drops, so nobody could sign in at home.

## Decision

`secure_cookie` (`app/accounts/adapters/deps.py`) decides `Secure` for every `set_cookie`
and `delete_cookie` of the session cookie. It looks at the direct peer:

- **A peer inside `APOSTROPHE_TRUSTED_PROXIES`**: `Secure` if the last value of
  `X-Forwarded-Proto`, over all its header lines, is `https`, or if `public_url` is https.
- **Any other peer**: `Secure` if `public_url` is https. The one exception is a peer in
  `10.0.0.0/8`, `172.16.0.0/12` or `192.168.0.0/16` when the trusted list is not empty and
  every range in it is loopback. No header from such a peer is read.

`secure_cookie` is the only reader of `X-Forwarded-Proto`, and reads it from a trusted
peer only, where it can only turn `Secure` on. The three home ranges are one constant in
the code: not a setting, and not `ipaddress`'s `is_private`, which covers far more.
`Settings.secure_cookie` is now `Settings.public_url_is_https`.

### Why the exception is safe

uvicorn never terminates TLS. When the only trusted proxy is on this computer, a request
from another machine did not use it, so it came over http: a `Secure` cookie would protect
nothing there and would be dropped.

### What is left out of the home ranges

- **IPv6**: `scripts/serve.sh` binds `0.0.0.0`, IPv4 only, so an IPv6 home device cannot
  connect today. Revisit if the bind changes.
- **`169.254.0.0/16`** (link-local): a home network with an address server never gives
  one to a phone.
- **`100.64.0.0/10`** (carrier-grade NAT, also overlay networks): it is not the home
  network, and a peer there may reach the computer over a path this app knows nothing of.

Peers outside the three ranges keep `Secure`, the safe side.

## Consequences

- Both ways in work at once, with no setting to switch.
- The rule assumes `cloudflared` reaches the app from loopback. Run from a Windows host
  in front of WSL, or from outside a container, it arrives as a home-range peer: the
  tunnel cookie loses `Secure` and all tunnel visitors share one Login brake address. The
  code cannot detect it; the README states the assumption and gives a hand check.
