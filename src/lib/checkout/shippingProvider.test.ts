import test from "node:test";
import assert from "node:assert/strict";
import { shippingProvider } from "./shippingProvider.ts";

const baseContext = {
  address: { province: "ON", country: "CA", postalCode: "K1V 8B9" },
  fulfillmentMethod: "DELIVERY" as const,
  totalQuantity: 2,
  categorySlugs: ["custom-apparel"],
};

test("pickup: always a confirmed, genuinely free option -- never 'Free Shipping' messaging reused for delivery", async () => {
  const options = await shippingProvider.getOptions({ ...baseContext, fulfillmentMethod: "PICKUP" });
  assert.deepEqual(options, [{ id: "pickup", label: "Ottawa Pickup", cents: 0, confirmed: true }]);
});

test("Ottawa delivery, small parcel: unconfirmed, with a display-only estimate range", async () => {
  const options = await shippingProvider.getOptions(baseContext);
  assert.equal(options.length, 1);
  assert.equal(options[0].confirmed, false);
  assert.equal(options[0].cents, 0, "never a non-zero charge for an unconfirmed estimate");
  assert.deepEqual(options[0].estimateRange, { minCents: 500, maxCents: 1500, disclaimer: options[0].estimateRange!.disclaimer });
});

test("Gatineau delivery (J8/J9 FSA): also gets the small-parcel estimate", async () => {
  const options = await shippingProvider.getOptions({
    ...baseContext,
    address: { province: "QC", country: "CA", postalCode: "J8X 2G9" },
  });
  assert.ok(options[0].estimateRange, "Gatineau should qualify for the local small-parcel estimate");
});

test("delivery outside Ottawa/Gatineau: unconfirmed, no estimate range at all", async () => {
  const options = await shippingProvider.getOptions({
    ...baseContext,
    address: { province: "BC", country: "CA", postalCode: "V6B 1A1" },
  });
  assert.deepEqual(options, [{ id: "unconfirmed", label: "Shipping", cents: 0, confirmed: false }]);
});

test("bulk order (quantity over threshold) in Ottawa: no small-parcel estimate even though local", async () => {
  const options = await shippingProvider.getOptions({ ...baseContext, totalQuantity: 250 });
  assert.equal(options[0].estimateRange, undefined);
});

test("oversized category (signs & banners) in Ottawa: no small-parcel estimate even though local", async () => {
  const options = await shippingProvider.getOptions({ ...baseContext, categorySlugs: ["signs-banners"] });
  assert.equal(options[0].estimateRange, undefined);
});

test("never returns a non-zero cents value under any scenario -- only a confirmed pickup is ever actually charged", async () => {
  const scenarios = [
    { ...baseContext, fulfillmentMethod: "PICKUP" as const },
    baseContext,
    { ...baseContext, address: { province: "AB", country: "CA", postalCode: "T2P 1J9" } },
    { ...baseContext, totalQuantity: 500 },
  ];
  for (const scenario of scenarios) {
    const options = await shippingProvider.getOptions(scenario);
    for (const option of options) {
      assert.ok(option.confirmed || option.cents === 0, `unconfirmed option must never carry a non-zero charge: ${JSON.stringify(option)}`);
    }
  }
});
