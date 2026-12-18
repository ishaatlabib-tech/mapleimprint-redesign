"use client";

import { Lock } from "@phosphor-icons/react/dist/ssr";

/** Shown in place of the real Square form until the customer has satisfied every requirement
 *  SquarePaymentSection needs — makes it visible from the start that payment is the destination,
 *  not a dead end that silently never appears (see CheckoutClient's `canShowPayment`). */
export function PaymentPlaceholder({
  statusMessage,
  firstIncompleteFieldId,
}: {
  statusMessage: string;
  firstIncompleteFieldId: string | null;
}) {
  function handleContinueClick() {
    if (!firstIncompleteFieldId) return;
    const el = document.getElementById(firstIncompleteFieldId);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.focus({ preventScroll: true });
  }

  return (
    <div className="mt-4 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-sand bg-canvas/60 px-6 py-8 text-center">
      <span className="flex size-10 items-center justify-center rounded-full bg-white text-ink-900/60">
        <Lock className="size-4" weight="bold" />
      </span>
      <div>
        <p className="text-sm font-semibold text-ink-900">Secure payment</p>
        <p className="mt-1 text-sm text-muted">Complete all required fields above to continue to payment.</p>
      </div>
      <p className="text-xs font-medium text-ink-900/70" aria-live="polite">
        {statusMessage}
      </p>
      {firstIncompleteFieldId && (
        <button
          type="button"
          onClick={handleContinueClick}
          className="mt-1 text-xs font-semibold text-orange underline underline-offset-2"
        >
          Continue to payment
        </button>
      )}
    </div>
  );
}
