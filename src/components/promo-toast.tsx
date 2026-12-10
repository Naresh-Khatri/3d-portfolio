"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { ArrowUpRight, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePreloader } from "@/components/preloader";

// all unset (the default) = nothing renders, so forks stay clean
const title = process.env.NEXT_PUBLIC_PROMO_TITLE;
const text = process.env.NEXT_PUBLIC_PROMO_TEXT;
const href = process.env.NEXT_PUBLIC_PROMO_URL;
const icon = process.env.NEXT_PUBLIC_PROMO_ICON;
// keyed by url -> a new promo shows again for people who closed the last one
const DISMISS_KEY = `portfolio:promo-dismissed:${href}`;
const SHOW_AFTER_MS = 4_000; // counted from preloader exit

export default function PromoToast() {
  const pathname = usePathname();
  const { isLoading } = usePreloader();
  const [show, setShow] = React.useState(false);
  const hidden = !href || !text || (pathname?.startsWith("/resume") ?? false);

  React.useEffect(() => {
    if (hidden || isLoading) return;
    try {
      if (localStorage.getItem(DISMISS_KEY) === "1") return;
    } catch {
      /* storage blocked -> still show */
    }
    const t = setTimeout(() => setShow(true), SHOW_AFTER_MS);
    return () => clearTimeout(t);
  }, [hidden, isLoading]);

  const dismiss = () => {
    setShow(false);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
  };

  if (!show || hidden) return null;

  return (
    <aside
      aria-label={title ?? "Promotion"}
      className={cn(
        "fixed bottom-4 left-1/2 z-50 w-[min(92vw,22rem)] -translate-x-1/2 sm:left-4 sm:translate-x-0",
        "rounded-xl border border-border bg-background/95 shadow-lg backdrop-blur",
        "motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2"
      )}
    >
      <a
        href={href}
        target="_blank"
        rel="noopener"
        onClick={dismiss}
        data-umami-event="promo-click"
        data-umami-event-url={href}
        className="group flex items-center gap-3 rounded-xl p-3 pr-9"
      >
        {icon && (
          // eslint-disable-next-line @next/next/no-img-element -- arbitrary external host
          <img src={icon} alt="" className="size-8 shrink-0 rounded-lg" />
        )}
        <span className="min-w-0 text-xs leading-relaxed text-muted-foreground">
          {title && (
            <>
              <span className="font-medium text-foreground">{title}</span>:{" "}
            </>
          )}
          {text}{" "}
          <span className="inline-flex items-center whitespace-nowrap font-medium text-foreground underline-offset-2 group-hover:underline">
            Try it
            <ArrowUpRight className="size-3" />
          </span>
        </span>
      </a>
      <button
        onClick={dismiss}
        aria-label="Dismiss"
        data-umami-event="promo-dismiss"
        data-umami-event-url={href}
        className="absolute right-2 top-2 rounded-md p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
      >
        <X className="size-4" />
      </button>
    </aside>
  );
}
