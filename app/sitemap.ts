import { catalog } from "@/lib/db";
import { photo, categories, slug, nav } from "@/lib/data";
export const dynamic = "force-dynamic";
export default async function sitemap() {
  const base = process.env.BETTER_AUTH_URL;
  return [
    ...[
      "",
      ...Object.values(nav),
      "faq",
      "build-your-box",
      "bulk-orders",
      "corporate-gifting",
      ...categories.map((k) => "category/" + slug(k)),
    ].map((path) => ({ url: base + "/" + path })),
    ...(await catalog()).map((p) => ({
      url: base + "/product/" + p.slug,
      images: [new URL(photo(p), base).href],
    })),
  ];
}
