import { cn } from "@/lib/utils";
import { BRAND_IMAGES } from "@/lib/data/projects";

/** Official Al Gharbiah logo (hot-linked from algharbiah.sa). `tone="light"` for dark surfaces. */
export function Logo({ tone = "light", className }: { tone?: "light" | "dark"; className?: string }) {
  return (
    <img
      src={tone === "light" ? BRAND_IMAGES.logo : BRAND_IMAGES.logoBlue}
      alt="Al Gharbiah Real Estate Development"
      className={cn("h-9 w-auto select-none", className)}
      draggable={false}
    />
  );
}

/** Abstract arch monogram used for compact spaces & loading states. */
export function ArchMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn("size-8", className)} aria-hidden>
      <defs>
        <linearGradient id="arch-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f4e8c8" />
          <stop offset="1" stopColor="#df9c01" />
        </linearGradient>
      </defs>
      <path d="M6 36V18a14 14 0 0 1 28 0v18" fill="none" stroke="url(#arch-g)" strokeWidth="2.4" />
      <path d="M13 36V20a7 7 0 0 1 14 0v16" fill="none" stroke="url(#arch-g)" strokeWidth="2.4" opacity=".7" />
      <path d="M3 36h34" stroke="url(#arch-g)" strokeWidth="2.4" />
    </svg>
  );
}
