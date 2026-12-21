import { cache } from "react";
import { viewer } from "./auth";
import { catalog, cms } from "./db";

// Share reads within a single server render, including metadata and layout.
export const storefrontCatalog = cache(() => catalog());
export const getStorefront = cache(async () => {
  const [products, content, user] = await Promise.all([
    storefrontCatalog(),
    cms(),
    viewer(),
  ]);
  return { products, content, user };
});
