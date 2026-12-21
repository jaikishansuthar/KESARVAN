import localFont from "next/font/local";
import "./globals.css";
import { brand } from "@/lib/data";
const display = localFont({
  display: "swap",
  preload: true,
  src: "./display.woff2",
  variable: "--display",
  weight: "400 900",
});
const body = localFont({
  display: "swap",
  preload: true,
  src: "./body.woff2",
  variable: "--body",
  weight: "200 800",
});
export const metadata = {
  verification: { google: process.env.SEARCH_CONSOLE },
  metadataBase: new URL(process.env.BETTER_AUTH_URL || "http://localhost:3000"),
  title: { default: brand, template: "%s | " + brand },
  icons: { icon: "/icon.png", apple: "/icon.png" },
};
// Shop header and footer are composed in app/(storefront)/layout.tsx.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={display.variable + " " + body.variable}>
      <body>{children}</body>
    </html>
  );
}
