export interface TaxCalculationInput {
  subtotalCents: number;
  /** Included in the taxable base for every province below — HST/GST/QST clearly apply to
   *  delivery charges; whether BC/SK/MB's PST also applies to a *separately stated* shipping
   *  charge genuinely varies by carrier arrangement and isn't asserted here as certain (see the
   *  PROVINCE_RATES comment). Since shippingProvider.ts currently never returns a non-zero
   *  CONFIRMED charge, this is structurally correct but untested against a real dollar amount. */
  shippingCents: number;
  shippingAddress: { province: string; country: string; postalCode: string };
  /** PICKUP has no delivery address at all — place of supply is where the goods are handed over
   *  (Ottawa, Ontario), not the customer's home province. See BUSINESS.region in constants.ts. */
  fulfillmentMethod?: "DELIVERY" | "PICKUP";
}

export interface TaxCalculationResult {
  taxCents: number;
  breakdown: { label: string; cents: number }[];
}

export interface TaxProvider {
  calculate(input: TaxCalculationInput): Promise<TaxCalculationResult>;
}

/**
 * PRODUCTION LAUNCH BLOCKER (unchanged from before this round): always returns $0 tax. Swapping in
 * a real implementation is a one-line change to the exported singleton below — no caller needs to
 * change.
 */
class ZeroTaxProvider implements TaxProvider {
  async calculate(): Promise<TaxCalculationResult> {
    return { taxCents: 0, breakdown: [] };
  }
}

/**
 * Real Canadian GST/HST/PST/QST calculation, current as of December 2026 (CRA's "Charge and
 * collect — which rate" table, and Revenu Québec's QST guidance — both re-checked while building
 * this, not carried over from training data):
 *   - ON: HST 13%
 *   - NS: HST 14% (reduced from 15% effective April 1, 2025 — provinces do change this)
 *   - NB, NL, PE: HST 15%
 *   - QC: GST 5% + QST 9.975%, both calculated on the SAME pre-tax base (not compounded —
 *     Revenu Québec harmonized the QST base with GST in 2013; QST is NOT charged on top of a
 *     GST-inclusive price)
 *   - BC: GST 5% + PST 7%
 *   - SK: GST 5% + PST 6%
 *   - MB: GST 5% + PST (RST) 7%
 *   - AB, NT, NU, YT: GST 5% only, no territorial/provincial sales tax
 *
 * Deliberately NOT encoded: category-specific exemptions (e.g. BC PST's children's-clothing
 * exemption, or any province's rules for promotional/point-of-sale items). Maple's catalogue spans
 * apparel, signage and promotional goods broadly enough that asserting exemption logic without
 * accountant sign-off risks under-collecting — out of scope for this pass, flagged here rather
 * than silently assumed away.
 */
const PROVINCE_RATES: Record<string, { label: string; rate: number }[]> = {
  AB: [{ label: "GST (5%)", rate: 0.05 }],
  BC: [
    { label: "GST (5%)", rate: 0.05 },
    { label: "PST (7%)", rate: 0.07 },
  ],
  MB: [
    { label: "GST (5%)", rate: 0.05 },
    { label: "PST (7%)", rate: 0.07 },
  ],
  NB: [{ label: "HST (15%)", rate: 0.15 }],
  NL: [{ label: "HST (15%)", rate: 0.15 }],
  NS: [{ label: "HST (14%)", rate: 0.14 }],
  NT: [{ label: "GST (5%)", rate: 0.05 }],
  NU: [{ label: "GST (5%)", rate: 0.05 }],
  ON: [{ label: "HST (13%)", rate: 0.13 }],
  PE: [{ label: "HST (15%)", rate: 0.15 }],
  QC: [
    { label: "GST (5%)", rate: 0.05 },
    { label: "QST (9.975%)", rate: 0.09975 },
  ],
  SK: [
    { label: "GST (5%)", rate: 0.05 },
    { label: "PST (6%)", rate: 0.06 },
  ],
  YT: [{ label: "GST (5%)", rate: 0.05 }],
};

/** Exported directly (not just as the feature-flagged singleton below) so tests can exercise the
 *  real calculation regardless of TAX_COLLECTION_ENABLED. */
export class CanadianTaxProvider implements TaxProvider {
  async calculate(input: TaxCalculationInput): Promise<TaxCalculationResult> {
    if (input.shippingAddress.country !== "CA") {
      // No non-Canadian destinations are supported yet (see provinces.ts) — nothing to charge.
      return { taxCents: 0, breakdown: [] };
    }
    const province = input.fulfillmentMethod === "PICKUP" ? "ON" : input.shippingAddress.province;
    const rates = PROVINCE_RATES[province];
    if (!rates) return { taxCents: 0, breakdown: [] };

    const taxableCents = input.subtotalCents + input.shippingCents;
    const breakdown = rates.map(({ label, rate }) => ({
      label,
      cents: Math.round(taxableCents * rate),
    }));
    const taxCents = breakdown.reduce((sum, b) => sum + b.cents, 0);
    return { taxCents, breakdown };
  }
}

/**
 * Off by default everywhere, including this branch if it were ever merged — flipping it on is a
 * conscious action (an env var), never a side effect of shipping code. Do not set this to "true"
 * in any shared/production environment until Maple's GST/HST registration (and QC/BC/SK/MB
 * registration, if applicable) is confirmed; see TAX_COLLECTION_ENABLED in .env.example.
 */
const TAX_COLLECTION_ENABLED = process.env.TAX_COLLECTION_ENABLED === "true";

export const taxProvider: TaxProvider = TAX_COLLECTION_ENABLED ? new CanadianTaxProvider() : new ZeroTaxProvider();
