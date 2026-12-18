"use client";

import { useEffect, useRef, useState } from "react";
import { ViewTransition } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, CaretLeft, CaretRight, ImageBroken } from "@phosphor-icons/react/dist/ssr";
import { Container } from "@/components/ui/Container";
import { Button } from "@/components/ui/Button";
import { Reveal, RevealGroup, RevealItem } from "@/components/ui/Reveal";
import { formatUnitPrice } from "@/lib/pricing/formatUnitPrice";
import type { ShopProduct } from "@/lib/shopProducts";

const CARD_WIDTH = "w-[82%] shrink-0 snap-start sm:w-[46%] lg:w-[29%] xl:w-[23%]";

/** Homepage "Shop Preview" — the bridge between the Hero and the rest of the homepage. Reuses the
 *  site's own horizontal-rail pattern (PopularCategories) rather than a carousel dependency, adds
 *  mouse click-drag and keyboard arrow support on top of the native touch/trackpad/wheel scrolling
 *  that pattern already gets for free, and shares each card's photo identity with its product
 *  detail page (and the /shop grid, opportunistically) via React's <ViewTransition> so clicking a
 *  product morphs its photo into place instead of cutting to a new page. See ProductGallery.tsx
 *  and ProductCard.tsx for the other half of each match, and next.config.ts for the feature flag.
 *  Background stays within the dark end of the palette (ink-950 → ink-900) and does NOT fade to
 *  white here — TrustStrip below continues the same dark tone with no seam, so the one visual
 *  transition on this page happens once, later, where ShopByNeed's canvas section begins. */
export function ShopPreview({ products }: { products: ShopProduct[] }) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const railRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  // Mouse drag-to-scroll state — touch, trackpad and wheel already scroll the rail natively via
  // overflow-x-auto; a desktop mouse click-drag is the one input this pattern doesn't get for free.
  const drag = useRef({ startX: 0, startScroll: 0, active: false, moved: false });

  useEffect(() => {
    const el = railRef.current;
    if (!el) return;

    function update() {
      if (!el) return;
      // The rail's own leading padding (plus scroll-snap) means its resting scrollLeft at the
      // true start isn't 0 — it's the padding value. Compare against that, not a hardcoded 0,
      // or the left edge fade wrongly shows (and obscures the first card) from the very start.
      const restingScrollLeft = parseFloat(getComputedStyle(el).paddingLeft) || 0;
      setCanScrollLeft(el.scrollLeft > restingScrollLeft + 8);
      setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
    }

    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  if (products.length === 0) return null;

  // Edge fades reveal the real section background through transparency (a CSS mask) rather than
  // painting a solid-color bar on top of it — a painted overlay can't match the background's own
  // gradient at every point beneath it, and stretching one the full height of the rail (which now
  // includes the padding that gives card shadows room to dissipate) turned into a visible block.
  // Masking the rail itself keeps the fade confined to what's actually drawn there, with nothing
  // shown on a side that has no more content to reveal.
  const railMask =
    canScrollLeft || canScrollRight
      ? `linear-gradient(to right, ${canScrollLeft ? "transparent 0" : "black 0"}, black var(--edge-fade), black calc(100% - var(--edge-fade)), ${canScrollRight ? "transparent 100%" : "black 100%"})`
      : undefined;

  function scrollByAmount(direction: 1 | -1) {
    const el = railRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.85, behavior: "smooth" });
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      scrollByAmount(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      scrollByAmount(-1);
    }
  }

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse") return; // touch/pen already pan the scroller natively
    const el = railRef.current;
    if (!el) return;
    drag.current = { startX: e.clientX, startScroll: el.scrollLeft, active: true, moved: false };
    // Pointer capture is NOT taken here — capturing on every mousedown (including a plain click)
    // can suppress the resulting click event in some browsers, silently swallowing card clicks.
    // It's only taken once real drag movement is confirmed, below.
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!drag.current.active) return;
    const el = railRef.current;
    if (!el) return;
    const dx = e.clientX - drag.current.startX;
    if (Math.abs(dx) > 3 && !drag.current.moved) {
      drag.current.moved = true;
      el.setPointerCapture(e.pointerId);
    }
    if (drag.current.moved) el.scrollLeft = drag.current.startScroll - dx;
  }

  function onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    drag.current.active = false;
    const el = railRef.current;
    if (el && el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
  }

  // Suppresses the click a mouse-drag would otherwise leave behind on whichever card the pointer
  // happened to land on — a drag to scroll shouldn't also navigate.
  function onClickCapture(e: React.MouseEvent) {
    if (drag.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      drag.current.moved = false;
    }
  }

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-ink-950 to-ink-900 py-20 md:py-28 lg:py-32">
      <div
        aria-hidden
        className="pointer-events-none absolute -left-32 top-0 h-[480px] w-[480px] rounded-full bg-maple-gradient opacity-[0.12] blur-[140px]"
      />

      <Container className="relative max-w-none px-0">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-6 md:flex-row md:items-end lg:px-8">
          <Reveal className="max-w-xl">
            <ViewTransition name="shop-preview-heading">
              <h2 className="font-display text-3xl font-semibold tracking-tight text-white md:text-4xl">
                Discover what you can create.
              </h2>
            </ViewTransition>
            <p className="mt-4 text-base leading-relaxed text-white/65">
              Apparel, drinkware, signage and personalized gifts — real products from our catalogue,
              ready to customize.
            </p>
          </Reveal>
          <Reveal delay={0.1} className="shrink-0">
            <Button href="/shop" variant="ghost" tone="dark" showArrow>
              Explore the Shop
            </Button>
          </Reveal>
        </div>

        <div className="relative mt-10">
          <RevealGroup stagger={0.045}>
            <div
              ref={railRef}
              role="region"
              aria-label="Featured products — scroll or use arrow keys to browse"
              tabIndex={0}
              onKeyDown={onKeyDown}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onClickCapture={onClickCapture}
              style={{
                maskImage: railMask,
                WebkitMaskImage: railMask,
                maskRepeat: "no-repeat",
                WebkitMaskRepeat: "no-repeat",
              }}
              className="no-scrollbar flex cursor-grab gap-5 overflow-x-auto px-6 pb-20 [--edge-fade:40px] active:cursor-grabbing snap-x snap-proximity touch-pan-x lg:px-8 lg:[--edge-fade:64px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange"
            >
              {products.map((product, i) => (
                <RevealItem key={product.id} className={CARD_WIDTH}>
                  <ShopPreviewCard
                    product={product}
                    priority={i < 4}
                    reduce={!!reduce}
                    onPrefetch={() => router.prefetch(product.href)}
                  />
                </RevealItem>
              ))}

              <RevealItem className={CARD_WIDTH}>
                <Link
                  href="/shop"
                  className="group flex aspect-[4/5] w-full flex-col items-start justify-end overflow-hidden rounded-2xl bg-ink-950 p-6"
                >
                  <span className="text-gradient font-display text-lg font-semibold">
                    Explore the full collection
                  </span>
                  <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-white transition-transform duration-200 ease-[var(--ease-premium)] group-hover:translate-x-0.5">
                    Explore All Products
                    <ArrowRight className="size-3.5" weight="bold" />
                  </span>
                </Link>
              </RevealItem>
            </div>
          </RevealGroup>

          <AnimatePresence>
            {canScrollRight && (
              <motion.button
                key="rail-right"
                type="button"
                aria-label="Scroll to see more products"
                onClick={() => scrollByAmount(1)}
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.85 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className="absolute right-4 top-1/2 hidden size-12 -translate-y-1/2 items-center justify-center rounded-full bg-white text-ink-900 shadow-lg transition-transform hover:scale-105 sm:flex lg:right-8"
              >
                <CaretRight className="size-5" weight="bold" />
              </motion.button>
            )}
            {!canScrollRight && canScrollLeft && (
              <motion.button
                key="rail-left"
                type="button"
                aria-label="Scroll back"
                onClick={() => scrollByAmount(-1)}
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.85 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className="absolute left-4 top-1/2 hidden size-12 -translate-y-1/2 items-center justify-center rounded-full bg-white text-ink-900 shadow-lg transition-transform hover:scale-105 sm:flex lg:left-8"
              >
                <CaretLeft className="size-5" weight="bold" />
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </Container>
    </section>
  );
}

function ShopPreviewCard({
  product,
  priority,
  reduce,
  onPrefetch,
}: {
  product: ShopProduct;
  priority: boolean;
  reduce: boolean;
  onPrefetch: () => void;
}) {
  const [imageFailed, setImageFailed] = useState(false);

  // Text lives inside its own solid white card (not floating on the section's dark-to-light
  // gradient) so it stays legible regardless of exactly where that gradient sits behind it.
  return (
    <Link
      href={product.href}
      onMouseEnter={onPrefetch}
      onFocus={onPrefetch}
      draggable={false}
      className="group block select-none overflow-hidden rounded-2xl bg-white shadow-[0_24px_60px_-28px_rgba(0,0,0,0.55)]"
    >
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-canvas">
        {product.image && !imageFailed ? (
          <ViewTransition name={`product-${product.id}`}>
            <Image
              src={product.image}
              alt={product.name}
              fill
              draggable={false}
              sizes="(min-width: 1280px) 23vw, (min-width: 1024px) 29vw, (min-width: 640px) 46vw, 82vw"
              priority={priority}
              onError={() => setImageFailed(true)}
              className={`object-cover transition-transform duration-200 ease-[var(--ease-premium)] ${reduce ? "" : "group-hover:scale-[1.02]"}`}
            />
          </ViewTransition>
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted">
            <ImageBroken className="size-8" weight="light" />
            <span className="text-xs">Image coming soon</span>
          </div>
        )}
      </div>
      <div className="p-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">{product.categoryName}</p>
        <h3 className="mt-1 line-clamp-2 min-h-[2.5rem] font-display font-semibold text-ink-900">{product.name}</h3>
        <p className="mt-1 text-sm font-semibold text-ink-900">
          {product.startingPrice !== null ? (
            <>
              From {formatUnitPrice(product.startingPrice)}
              <span className="font-normal text-muted"> / {product.priceUnit}</span>
            </>
          ) : (
            <span className="font-normal text-muted">Quote required</span>
          )}
        </p>
        <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-ink-900 transition-transform duration-200 ease-[var(--ease-premium)] group-hover:translate-x-0.5">
          View Product
          <ArrowRight className="size-3.5" weight="bold" />
        </span>
      </div>
    </Link>
  );
}
