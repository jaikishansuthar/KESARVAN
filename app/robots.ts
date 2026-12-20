export const dynamic = "force-dynamic";
export default function robots() {
  return {
    rules: {
      userAgent: "*",
      disallow:
        process.env.DEMO_MODE === "true"
          ? ["/"]
          : [
              "/api/",
              "/account",
              "/admin",
              "/cart",
              "/checkout",
              "/search",
              "/order/",
              "/wishlist",
            ],
    },
    sitemap: process.env.BETTER_AUTH_URL + "/sitemap.xml",
  };
}
