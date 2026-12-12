---
status: accepted
date: 2026-10-07
summary: "los interruptores de precios viven en su propia tabla y la regla aplicable más baja fija el precio"
---

# Pricing switches live in their own table, and the lowest applicable rule prices a line

Two rules were built into the model for every business: the bulk price, and the VIP
customer, defined as "always pays the bulk price" (GH-85, decided in a grill with
Zeta). Not every business prices that way. Each business now has two independent
switches, Precio por cantidad and Clientes VIP, and a price entry may carry a VIP price
of its own.

## Decision

- **Where the switches live.** In their own table, `pricing_settings`: `id`,
  `business_id` (not null, unique, a foreign key to `business`), `is_bulk_pricing` and
  `is_vip_customers` (boolean, not null). One row per business, owned by
  `app/pricing_settings/`; only that hexagon writes it (its PUT use case, its
  `BusinessOpening` seed, migration 0014 and the import's `switch_on`, which never turns
  a switch off). The shared value `app.shared.pricing_settings.PricingSettings` is what
  every reader speaks; sales, varieties, customers, the catalog and the import each
  declare their own `current() -> PricingSettings` port (docs/adr/0006) and
  `app/main.py` wires them to `SqlPricingSettings(session, business_id)`. Removal, the
  export and the ownership test find the table by reflection (docs/adr/0015); the only
  hand-declared fact is its entry in `LABEL_AS_BUSINESS`.
- **No default, ever.** `SqlPricingSettings.current()` raises `PricingSettingsMissing`
  (a `LookupError` with a fixed message) when the business has no row. Every path that
  creates a business creates the row in the same commit: a `PricingSettingsOpening`
  inside `CompositeOpening`, in `accept_invitation`'s single commit.
- **The defaults.** Migration 0014 gives every business that already exists a row with
  both switches **on**, and copies `vip_price = bulk_price` onto every price entry that
  has a bulk price, so each existing VIP customer pays exactly what they paid before
  (a bulk price is already below list, so the copy meets its own rule). A business that
  opens afterwards starts with both **off**, until the onboarding issue decides
  otherwise. `price_entry.vip_price` is a plain nullable integer: no default, no check
  constraint, no table rebuild; "above 0 and below list" is the domain's rule
  (CODING_STANDARDS section 2).
- **Off stores nothing new and deletes nothing.** Switching a rule off stops it applying
  to new sales and hides it. Past sales keep their price and rule (docs/adr/0003); bulk
  prices, VIP prices and VIP marks stay stored and come back when it is switched on. A
  price entry recorded while a rule is off stores no value for that rule, whatever the
  request sends, and a customer saved while Clientes VIP is off never changes the stored
  `vip`.
- **The pricing rule.** One author, `price_line` (and `pricing.ts` mirroring it, both
  passing `web/src/sales/pricing-matrix.json`): gift first, then special price, then the
  **lowest** of
  - the list price;
  - the bulk price, when Precio por cantidad is on, the quote has one and the line
    reaches the bulk minimum;
  - the VIP price, when Clientes VIP is on, the customer is VIP and the quote has one.

  A tie between VIP and bulk is stored as VIP (so migrated VIP lines keep their label);
  otherwise the strictly lowest rule names the line. A VIP price is always below list,
  so it never ties with list, and it is never compared with the bulk price when it is
  stored.
- **Read once per save; the race is accepted.** `record_sale` reads the settings once
  per save and prices every line of that save with that one value. A switch changed
  between that read and the commit is accepted: the sale carries what was in force when
  it was read (ADR-0012's legacy mode: no stale-plan refusal, no notice).
- **No mixed-version deploy window.** The new code reads a row that only the new
  migration creates and writes a column only it adds, and the old code opens businesses
  without the row. Deploying is therefore done while no invitation is being accepted and
  nobody is recording a price (`deploy/README.md`).

## Consequences

- A new capability that reads the switches declares its own port; none imports
  `app.pricing_settings`.
- Reading the settings is one primary-key lookup per sale save, per catalog read and per
  price-form load: it does not grow with data.
- The catalog's bulk line follows Precio por cantidad and the VIP price never reaches
  the catalog's entry type, so a switch change is an upkeep trigger (docs/adr/0014).

## Amendment (GH-384): customer types replace the VIP mark

Planned in GH-318, not yet in the code. Two sentences of this ADR are narrowed by docs/adr/0059-customer-type-prices-are-effective-dated-rows-and-the-vip-mark-and-vip-price-columns-stay-frozen-in-place.md, in the
customer-type prices part; until that part ships both describe what runs.

> and a price entry may carry a VIP price
> of its own.

> - the VIP price, when Clientes VIP is on, the customer is VIP and the quote has one.

Narrowed: a customer type's price is an effective-dated row, and a customer has at most one type. The
lowest-applicable rule is unchanged but looks up the customer's type price in place of the VIP price.
`customer.is_vip` and `price_entry.vip_price` stay in their tables, frozen with the values they hold and
no longer written or read by new code; the migration that part writes gives each existing business a
customer type VIP and copies its VIP marks and prices into rows. `pricing_settings` and its two
switches stay as they are, and `is_vip_customers` is the switch for customer-type prices.

2026-11: the stored names became `catalog_attribute`/`is_shown` and `customer.is_vip` in migration 0027 (GH-75 part 3, CODING_STANDARDS §11); the decision is unchanged.

## Amendment (GH-1327)

The clause "the line reaches the bulk minimum" is replaced: the bulk minimum is reached by the whole Sale's bulk
basis, not by each line, by the owner's decision of 2026-12-08 (GH-1329). Each line still takes its own product's
bulk price when the basis reaches its own product's bulk minimum; the precedence (gift, special price, then the
lowest of type, bulk and list) and the two switches are unchanged. Recorded sales are never re-quoted and there is
no migration. This ADR is amended, not superseded; the rule is in
docs/adr/20261208-the-bulk-minimum-is-reached-by-the-whole-sale.md.
