import { brand } from "@/lib/data";
export default function manifest() {
  return {
    name: brand,
    short_name: brand,
    start_url: "/",
    display: "standalone",
    background_color: "#fff9ef",
    theme_color: "#701e26",
    icons: [192, 512].map((size) => ({
      src: "/icon" + size + ".png",
      sizes: size + "x" + size,
      type: "image/png",
      purpose: "any maskable",
    })),
  };
}
