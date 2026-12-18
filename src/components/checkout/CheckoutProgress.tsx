"use client";

import { Check } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";

export interface CheckoutStep {
  label: string;
  complete: boolean;
}

/** Restrained — a numbered line, not a wizard. All three sections stay visible and scrollable at
 *  once (see CheckoutClient); this only reflects which are already satisfied, it never gates or
 *  hides anything itself. */
export function CheckoutProgress({ steps }: { steps: CheckoutStep[] }) {
  return (
    <ol className="flex items-center gap-2 text-sm" aria-label="Checkout progress">
      {steps.map((step, i) => (
        <li key={step.label} className="flex items-center gap-2">
          <span
            className={cn(
              "flex items-center gap-1.5 font-medium transition-colors",
              step.complete ? "text-ink-900" : "text-muted",
            )}
          >
            <span
              className={cn(
                "flex size-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold transition-colors",
                step.complete ? "border-orange bg-orange text-white" : "border-sand text-muted",
              )}
              aria-hidden="true"
            >
              {step.complete ? <Check className="size-3" weight="bold" /> : i + 1}
            </span>
            {step.label}
          </span>
          {i < steps.length - 1 && <span className="h-px w-6 shrink-0 bg-sand" aria-hidden="true" />}
        </li>
      ))}
    </ol>
  );
}
