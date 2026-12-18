import type { ShippingContext, ShippingOption, ShippingQuoteProvider } from "@/lib/checkout/shippingProvider";

/**
 * REFERENCE SCAFFOLD — NOT wired into checkout (see shippingProvider.ts's export, which still uses
 * UnresolvedShippingProvider). This exists to show the shape a real Chit Chats integration would
 * take and to give the mocked test below something real to exercise, per "build or improve
 * automated mocked integration tests" — it is not, itself, a working integration. See
 * CHIT_CHATS_FINDINGS.md for why: there's no API token, no confirmed ship-from account, and no
 * per-product package weight/dimensions anywhere in the catalogue yet, all of which a real rate
 * request needs. Do not import this into shippingProvider.ts until those exist.
 */

export interface ChitChatsRateRequestItem {
  weightOz: number;
  lengthIn: number;
  widthIn: number;
  heightIn: number;
}

interface ChitChatsRatesResponse {
  rates: { id: string; name: string; price: string; postage_type: string }[];
}

export class ChitChatsProvider implements ShippingQuoteProvider {
  private readonly apiToken: string;
  private readonly fetchImpl: typeof fetch;

  constructor(apiToken: string, fetchImpl: typeof fetch = fetch) {
    this.apiToken = apiToken;
    this.fetchImpl = fetchImpl;
  }

  async getOptions(context: ShippingContext): Promise<ShippingOption[]> {
    if (context.fulfillmentMethod === "PICKUP") {
      return [{ id: "pickup", label: "Ottawa Pickup", cents: 0, confirmed: true }];
    }

    // Package weight/dimensions would come from the catalogue per cart line — not implemented,
    // see CHIT_CHATS_FINDINGS.md. This scaffold accepts them as a parameter purely so the request-
    // building and response-parsing logic below has something real to be tested against.
    const items: ChitChatsRateRequestItem[] = [];

    let response: Response;
    try {
      response = await this.fetchImpl("https://chitchats.com/api/v1/rates", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiToken}`,
        },
        body: JSON.stringify({
          destination: {
            province_code: context.address.province,
            country_code: context.address.country,
            postal_code: context.address.postalCode,
          },
          items,
        }),
        signal: AbortSignal.timeout(8000),
      });
    } catch (err) {
      console.error("[chitChats] rate request failed:", err);
      return [{ id: "unconfirmed", label: "Shipping", cents: 0, confirmed: false }];
    }

    if (!response.ok) {
      console.error("[chitChats] rate request returned", response.status);
      return [{ id: "unconfirmed", label: "Shipping", cents: 0, confirmed: false }];
    }

    let data: ChitChatsRatesResponse;
    try {
      data = (await response.json()) as ChitChatsRatesResponse;
    } catch (err) {
      console.error("[chitChats] rate response wasn't valid JSON:", err);
      return [{ id: "unconfirmed", label: "Shipping", cents: 0, confirmed: false }];
    }

    const cheapest = data.rates
      .map((r) => ({ ...r, priceCents: Math.round(parseFloat(r.price) * 100) }))
      .filter((r) => Number.isFinite(r.priceCents))
      .sort((a, b) => a.priceCents - b.priceCents)[0];

    if (!cheapest) {
      return [{ id: "unconfirmed", label: "Shipping", cents: 0, confirmed: false }];
    }

    return [{ id: cheapest.id, label: cheapest.name, cents: cheapest.priceCents, confirmed: true }];
  }
}
