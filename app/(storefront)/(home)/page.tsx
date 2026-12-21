import { renderStore } from "@/app/site";
export const dynamic = "force-dynamic";
export default function Page() {
  return renderStore("", {});
}
export const metadata = {
  description:
    "Explore Bikaner sweets, savoury namkeen, dry fruits and celebration boxes.",
  alternates: { canonical: "/" },
  openGraph: { images: ["/hero.webp"] },
};
