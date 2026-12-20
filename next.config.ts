import type { NextConfig } from "next";
export default {
  devIndicators: false,
  serverExternalPackages: [
    "@electric-sql/pglite",
    "postgres",
    "better-auth",
    "drizzle-orm",
  ],
  outputFileTracingIncludes: { "/*": ["./db/*.sql"] },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
          },
        ],
      },
    ];
  },
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
} satisfies NextConfig;
