import { Palace } from "@/components/layout/Logo";
import { brand } from "@/lib/data";
export default function Loading() {
  return (
    <div role="status" className="shop-loading">
      <div aria-hidden="true">
        <Palace />
        {brand}
      </div>
      <span>Loading the shop…</span>
    </div>
  );
}
