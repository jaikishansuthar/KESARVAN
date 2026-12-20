import { catalog, demo } from "@/lib/db";
import { photo } from "@/lib/data";
export async function GET() {
  const base = process.env.BETTER_AUTH_URL;
  return Response.json(
    demo
      ? []
      : (await catalog()).flatMap((p) =>
          p.variants.map((v) => ({
            id: v.sku,
            title: p.name + " " + v.grams + " g",
            description: p.description,
            link: base + "/product/" + p.slug,
            image_link: new URL(photo(p), base).href,
            price: (v.price / 100).toFixed(2) + " INR",
            availability: v.stock ? "in_stock" : "out_of_stock",
          })),
        ),
  );
}
export const dynamic = "force-dynamic";
