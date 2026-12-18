import test from "node:test";
import assert from "node:assert/strict";
import { ChitChatsProvider } from "./chitChatsProvider.mock.ts";

function fakeFetch(response: { ok: boolean; status?: number; json?: () => unknown }): typeof fetch {
  return (async () =>
    ({
      ok: response.ok,
      status: response.status ?? (response.ok ? 200 : 500),
      json: async () => response.json?.(),
    }) as Response) as typeof fetch;
}

const ADDRESS = { province: "ON", country: "CA", postalCode: "K1V 8B9" };

test("ChitChatsProvider: pickup never calls the API and returns a confirmed free option", async () => {
  let called = false;
  const provider = new ChitChatsProvider("fake-token", (async () => {
    called = true;
    throw new Error("should not be called for pickup");
  }) as typeof fetch);

  const options = await provider.getOptions({
    address: ADDRESS,
    fulfillmentMethod: "PICKUP",
    totalQuantity: 1,
    categorySlugs: ["custom-apparel"],
  });

  assert.equal(called, false);
  assert.deepEqual(options, [{ id: "pickup", label: "Ottawa Pickup", cents: 0, confirmed: true }]);
});

test("ChitChatsProvider: picks the cheapest rate and converts dollars to integer cents", async () => {
  const provider = new ChitChatsProvider(
    "fake-token",
    fakeFetch({
      ok: true,
      json: () => ({
        rates: [
          { id: "r1", name: "Chit Chats Expedited Parcel", price: "12.45", postage_type: "expedited" },
          { id: "r2", name: "Chit Chats Regular Parcel", price: "8.90", postage_type: "regular" },
        ],
      }),
    }),
  );

  const options = await provider.getOptions({
    address: ADDRESS,
    fulfillmentMethod: "DELIVERY",
    totalQuantity: 2,
    categorySlugs: ["custom-apparel"],
  });

  assert.equal(options.length, 1);
  assert.equal(options[0].confirmed, true);
  assert.equal(options[0].cents, 890);
  assert.equal(options[0].label, "Chit Chats Regular Parcel");
});

test("ChitChatsProvider: a non-OK response falls back to unconfirmed, never a fabricated price", async () => {
  const provider = new ChitChatsProvider("fake-token", fakeFetch({ ok: false, status: 401 }));

  const options = await provider.getOptions({
    address: ADDRESS,
    fulfillmentMethod: "DELIVERY",
    totalQuantity: 1,
    categorySlugs: ["custom-apparel"],
  });

  assert.deepEqual(options, [{ id: "unconfirmed", label: "Shipping", cents: 0, confirmed: false }]);
});

test("ChitChatsProvider: a network failure falls back to unconfirmed rather than throwing", async () => {
  const provider = new ChitChatsProvider("fake-token", (async () => {
    throw new Error("network down");
  }) as typeof fetch);

  const options = await provider.getOptions({
    address: ADDRESS,
    fulfillmentMethod: "DELIVERY",
    totalQuantity: 1,
    categorySlugs: ["custom-apparel"],
  });

  assert.deepEqual(options, [{ id: "unconfirmed", label: "Shipping", cents: 0, confirmed: false }]);
});

test("ChitChatsProvider: an empty rates array falls back to unconfirmed, not a crash", async () => {
  const provider = new ChitChatsProvider("fake-token", fakeFetch({ ok: true, json: () => ({ rates: [] }) }));

  const options = await provider.getOptions({
    address: ADDRESS,
    fulfillmentMethod: "DELIVERY",
    totalQuantity: 1,
    categorySlugs: ["custom-apparel"],
  });

  assert.deepEqual(options, [{ id: "unconfirmed", label: "Shipping", cents: 0, confirmed: false }]);
});
