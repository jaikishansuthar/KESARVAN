import { renderStore, titleFor } from "../site";
import { photo } from "@/lib/data";
import { catalog } from "@/lib/db";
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
      ? (await catalog()).find((p) => "product/" + p.slug === path)
      : null;
  return {
    title: p?.name || titleFor(path),
    description: p?.description,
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
