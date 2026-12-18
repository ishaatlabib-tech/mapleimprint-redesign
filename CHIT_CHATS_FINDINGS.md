# Chit Chats shipping integration — investigation findings

Date: 2026-12-18

## Summary

**There is no Chit Chats integration anywhere in this codebase, working or broken.** This is not a
bug fix — nothing was ever built. The "Free Shipping" message customers saw was the deliberate,
documented output of a placeholder (`FreeShippingProvider`, now `UnresolvedShippingProvider` in
`src/lib/checkout/shippingProvider.ts`), not a Chit Chats call that silently failed.

## Evidence

- `grep -ri "chitchats\|chit-chats\|chit chats"` across the entire repository (source, config,
  migrations, env files, docs) returns **zero matches**.
- No `CHITCHATS_*` / `CHIT_CHATS_*` environment variable exists in `.env.example`, Vercel's project
  env vars, or anywhere code reads `process.env`.
- `src/lib/checkout/shippingProvider.ts`'s `ShippingQuoteProvider` interface is the only shipping
  abstraction in the codebase, and its sole implementation before this change
  (`FreeShippingProvider`) had an explicit comment: *"There are no approved carrier rates/zones
  anywhere in this codebase (verified — grepped the whole repo). Per the non-negotiable 'do not
  invent shipping prices' rule, this returns a single Free Shipping option rather than a fabricated
  rate table."*
- No package in `package.json` references Chit Chats, a generic carrier SDK, or an HTTP client
  wired to `chitchats.com`.
- No origin-address, package-weight, or package-dimension data exists per product in the catalogue
  (`src/lib/products.ts`, `src/lib/generated/products.json`) — a real rate request needs this and
  none of it has been captured yet.

## Conclusion

"Investigate why Chit Chats isn't functioning" and "fix confirmed code-level defects" don't apply
as framed — there's no defect to fix because there's no integration to have a defect. The honest
finding is a scope gap, not a regression.

## What this change does instead

1. Replaced the misleading "Free Shipping" messaging with honest, non-committal states (see
   `shippingProvider.ts` and the checkout UI): a genuine confirmed $0 for Ottawa pickup, a
   display-only estimate range for small Ottawa/Gatineau parcels, and "to be confirmed" everywhere
   else — never a fabricated charge, never silently $0 for a real shipment.
2. Added `src/lib/checkout/chitChatsProvider.mock.ts` — a **reference scaffold only, not wired into
   checkout** — showing the shape a real `ShippingQuoteProvider` implementation would take against
   Chit Chats' REST API (rate request/response, auth header, origin address), plus a mocked
   integration test (`chitChatsProvider.mock.test.ts`) proving the parsing/error-handling logic
   against a fake fetch. No real API calls are made anywhere in this repo or its tests.

## What a real integration needs before it can be built (business/credentials — not code)

- A Chit Chats account and API token (`CHITCHATS_API_TOKEN` or similar — doesn't exist yet).
- A confirmed ship-from address and account/client ID Chit Chats will tie rate requests to.
- Per-product (or per-category, as a fallback) weight and package dimensions — none of this is in
  the catalogue today. Signs/banners, drinkware cases, and bulk apparel orders in particular need
  real dimensions before any rate request can be constructed; guessing would reintroduce exactly
  the "fabricated shipping price" risk this task explicitly prohibits.
- A decision on which Chit Chats services to offer (their API returns multiple carrier/service
  options per request) and how to map them to this checkout's single-option UI, or whether to let
  customers choose among several.

None of the above can be decided or obtained by me — flagging per "only assign work to me when
owner authorization, credentials or business decisions are genuinely necessary."
