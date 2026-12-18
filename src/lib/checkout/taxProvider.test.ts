import test from "node:test";
import assert from "node:assert/strict";
import { CanadianTaxProvider } from "./taxProvider.ts";

const provider = new CanadianTaxProvider();
const CA = (province: string) => ({ province, country: "CA", postalCode: "" });

test("Ontario delivery: HST 13% matches the task's own worked example ($31.33 -> $4.07)", async () => {
  const result = await provider.calculate({
    subtotalCents: 3133,
    shippingCents: 0,
    shippingAddress: CA("ON"),
  });
  assert.equal(result.taxCents, 407);
  assert.deepEqual(result.breakdown, [{ label: "HST (13%)", cents: 407 }]);
});

test("Nova Scotia: HST 14% (reduced from 15% effective April 1, 2025)", async () => {
  const result = await provider.calculate({ subtotalCents: 10000, shippingCents: 0, shippingAddress: CA("NS") });
  assert.equal(result.taxCents, 1400);
  assert.deepEqual(result.breakdown, [{ label: "HST (14%)", cents: 1400 }]);
});

test("New Brunswick, Newfoundland and Labrador, PEI: HST 15%", async () => {
  for (const province of ["NB", "NL", "PE"]) {
    const result = await provider.calculate({ subtotalCents: 10000, shippingCents: 0, shippingAddress: CA(province) });
    assert.equal(result.taxCents, 1500, `${province} should be 15% HST`);
  }
});

test("Quebec: GST 5% + QST 9.975%, both on the same pre-tax base, not compounded", async () => {
  const result = await provider.calculate({ subtotalCents: 10000, shippingCents: 0, shippingAddress: CA("QC") });
  // GST: 500 cents, QST: round(10000 * 0.09975) = 998 cents -- NOT GST added to the QST base first.
  assert.deepEqual(result.breakdown, [
    { label: "GST (5%)", cents: 500 },
    { label: "QST (9.975%)", cents: 998 },
  ]);
  assert.equal(result.taxCents, 1498);
});

test("British Columbia: GST 5% + PST 7%, as two separate breakdown lines", async () => {
  const result = await provider.calculate({ subtotalCents: 10000, shippingCents: 0, shippingAddress: CA("BC") });
  assert.deepEqual(result.breakdown, [
    { label: "GST (5%)", cents: 500 },
    { label: "PST (7%)", cents: 700 },
  ]);
  assert.equal(result.taxCents, 1200);
});

test("Saskatchewan: GST 5% + PST 6%", async () => {
  const result = await provider.calculate({ subtotalCents: 10000, shippingCents: 0, shippingAddress: CA("SK") });
  assert.equal(result.taxCents, 1100);
});

test("Manitoba: GST 5% + PST (RST) 7%", async () => {
  const result = await provider.calculate({ subtotalCents: 10000, shippingCents: 0, shippingAddress: CA("MB") });
  assert.equal(result.taxCents, 1200);
});

test("Alberta and the territories: GST 5% only, no provincial/territorial sales tax", async () => {
  for (const province of ["AB", "NT", "NU", "YT"]) {
    const result = await provider.calculate({ subtotalCents: 10000, shippingCents: 0, shippingAddress: CA(province) });
    assert.deepEqual(result.breakdown, [{ label: "GST (5%)", cents: 500 }], `${province} should be GST-only`);
  }
});

test("shipping charges are included in the taxable base alongside the subtotal", async () => {
  const result = await provider.calculate({ subtotalCents: 10000, shippingCents: 1000, shippingAddress: CA("ON") });
  assert.equal(result.taxCents, Math.round(11000 * 0.13));
});

test("Ottawa local pickup: always Ontario HST regardless of the customer's own province", async () => {
  const result = await provider.calculate({
    subtotalCents: 10000,
    shippingCents: 0,
    shippingAddress: CA("BC"), // customer's billing/contact province -- must be ignored for pickup
    fulfillmentMethod: "PICKUP",
  });
  assert.deepEqual(result.breakdown, [{ label: "HST (13%)", cents: 1300 }]);
});

test("non-Canadian destination: no tax calculated (not supported yet, see provinces.ts)", async () => {
  const result = await provider.calculate({
    subtotalCents: 10000,
    shippingCents: 0,
    shippingAddress: { province: "NY", country: "US", postalCode: "10001" },
  });
  assert.equal(result.taxCents, 0);
  assert.deepEqual(result.breakdown, []);
});

test("unrecognized/empty province (not yet selected): no tax calculated, not a thrown error", async () => {
  const result = await provider.calculate({ subtotalCents: 10000, shippingCents: 0, shippingAddress: CA("") });
  assert.equal(result.taxCents, 0);
  assert.deepEqual(result.breakdown, []);
});

test("ZeroTaxProvider is the default export when TAX_COLLECTION_ENABLED is unset", async () => {
  // Re-import fresh to read the module-level flag as it is in this test run's actual env.
  const { taxProvider } = await import("./taxProvider.ts");
  if (process.env.TAX_COLLECTION_ENABLED === "true") {
    return; // this run explicitly opted in -- covered by the CanadianTaxProvider tests above instead
  }
  const result = await taxProvider.calculate({ subtotalCents: 3133, shippingCents: 0, shippingAddress: CA("ON") });
  assert.equal(result.taxCents, 0, "tax collection must stay off unless TAX_COLLECTION_ENABLED=true is explicitly set");
});
