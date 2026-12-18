export interface ShippingAddressInput {
  province: string;
  country: string;
  postalCode: string;
}

export interface ShippingContext {
  address: ShippingAddressInput;
  fulfillmentMethod: "DELIVERY" | "PICKUP";
  /** Used only for the small-parcel heuristic below — never priced off of. */
  totalQuantity: number;
  categorySlugs: string[];
}

export interface ShippingOption {
  id: string;
  label: string;
  /** Always 0 while `confirmed` is false — see the module comment. Only a confirmed option may
   *  ever carry a real, payable amount. */
  cents: number;
  /** true = a real charge the customer is being billed right now (currently only genuine Ottawa
   *  pickup). false = provisional/informational only; checkout must never add this to totalCents
   *  and must label the running total "Estimated total before shipping". */
  confirmed: boolean;
  /** Present only on the Ottawa/Gatineau small-parcel estimate — display-only, never charged. */
  estimateRange?: { minCents: number; maxCents: number; disclaimer: string };
}

export interface ShippingQuoteProvider {
  getOptions(context: ShippingContext): Promise<ShippingOption[]>;
}

// Rough First 2 characters of the postal code (FSA prefix) for Ottawa and Gatineau urban cores,
// used only to decide whether to show the small-parcel estimate note below. This is a convenience
// heuristic, not authoritative — Ottawa/Gatineau FSAs extend slightly beyond this list and this
// hasn't been validated against Canada Post's full FSA boundary data. Confirm before relying on it
// for anything beyond an informational estimate.
const OTTAWA_GATINEAU_FSA_PREFIXES = ["K1", "K2", "K4", "J8", "J9"];

// Categories/quantities that should never see the small local-parcel estimate — oversized or
// freight-shipped goods need real carrier confirmation, not a parcel-sized guess.
const OVERSIZED_CATEGORY_SLUGS = new Set(["signs-banners"]);
const BULK_QUANTITY_THRESHOLD = 25;

const SMALL_PARCEL_ESTIMATE = {
  minCents: 500,
  maxCents: 1500,
  disclaimer:
    "Delivery estimates may vary depending on your location, package dimensions, weight and order size. Your final shipping cost will be confirmed before payment.",
};

/**
 * There is no working carrier-rate integration anywhere in this codebase — see
 * CHIT_CHATS_FINDINGS.md for the investigation. This never fabricates a shipping price. It
 * returns exactly one of three states:
 *   - Ottawa pickup selected: a genuine, confirmed $0 option.
 *   - Delivery to a small Ottawa/Gatineau parcel (not bulk/oversized): an unconfirmed $0 charge
 *     paired with a display-only estimate range, never added to the payable total.
 *   - Everything else: an unconfirmed $0 charge with no estimate — "to be confirmed" only.
 * Swapping in a real carrier integration later means implementing ShippingQuoteProvider and
 * replacing the export below — no caller changes.
 */
class UnresolvedShippingProvider implements ShippingQuoteProvider {
  async getOptions(context: ShippingContext): Promise<ShippingOption[]> {
    if (context.fulfillmentMethod === "PICKUP") {
      return [{ id: "pickup", label: "Ottawa Pickup", cents: 0, confirmed: true }];
    }

    const isBulkOrOversized =
      context.totalQuantity > BULK_QUANTITY_THRESHOLD ||
      context.categorySlugs.some((slug) => OVERSIZED_CATEGORY_SLUGS.has(slug));

    const fsa = context.address.postalCode.trim().slice(0, 2).toUpperCase();
    const isLocalSmallParcel = !isBulkOrOversized && OTTAWA_GATINEAU_FSA_PREFIXES.includes(fsa);

    if (isLocalSmallParcel) {
      return [
        {
          id: "estimate-local",
          label: "Shipping",
          cents: 0,
          confirmed: false,
          estimateRange: SMALL_PARCEL_ESTIMATE,
        },
      ];
    }

    return [{ id: "unconfirmed", label: "Shipping", cents: 0, confirmed: false }];
  }
}

export const shippingProvider: ShippingQuoteProvider = new UnresolvedShippingProvider();
