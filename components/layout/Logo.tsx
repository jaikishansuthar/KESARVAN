import Link from "@/components/layout/StoreLink";
import { brand } from "@/lib/data";
export function Logo() {
  return (
    <Link className="logo" href="/">
      <Palace />
      {brand}
    </Link>
  );
}

export function Palace() {
  return (
    <svg
      viewBox="0 0 120 38"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      aria-hidden
    >
      <path d="M1 36h118M10 32h100M20 32V20h20v12m40 0V20h20v12M18 20q0-6 12-10 12 4 12 10m36 0q0-6 12-10 12 4 12 10M30 10V5m60 5V5M43 32V16h34v16M40 16Q40 9 60 4q20 5 20 12M60 4V0M51 32v-8q9-12 18 0v8M26 32v-6q4-6 8 0v6m52 0v-6q4-6 8 0v6M11 32V22L7 26m102 6V22l4 4" />
    </svg>
  );
}
