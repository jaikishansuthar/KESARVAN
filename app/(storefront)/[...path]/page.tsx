import { renderStore } from "@/app/site";
import { photo } from "@/lib/data";
import { storefrontCatalog } from "@/lib/storefront";
import { titleFor } from "@/components/layout/navigation";
export const dynamic = "force-dynamic";
type Props = {
  params: Promise<{ path: string[] }>;
  searchParams: Promise<Record<string, string>>;
};
export default async function Page({ params, searchParams }: Props) {
  return renderStore((await params).path.join("/"), await searchParams);
}
export async function generateMetadata({ params, searchParams }: Props) {
  const path = (await params).path.join("/"),
    p = path.startsWith("product/")
      ? (await storefrontCatalog()).find((p) => "product/" + p.slug === path)
      : null;
  return {
    title: p?.name || titleFor(path),
    description:
      p?.description ??
      (path.startsWith("category/")
        ? `Shop ${titleFor(path)}. Compare pack sizes, prices and availability before adding to your bag.`
        : undefined),
    alternates: { canonical: "/" + path },
    openGraph: { images: [p ? photo(p) : "/hero.webp"] },
    robots: {
      index:
        !Object.keys(await searchParams).length &&
        !/^(cart|account|login|register|forgot|order|search|wishlist|checkout|track)/.test(
          path,
        ),
    },
  };
}
