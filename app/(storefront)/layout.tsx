import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { getStorefront } from "@/lib/storefront";

export default async function StorefrontLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { products, content, user } = await getStorefront();
  return (
    <>
      <Header
        signed={!!user}
        products={products}
        announcement={content.announcement}
      />
      <main id="main">{children}</main>
      <Footer contact={content.contact} />
    </>
  );
}
