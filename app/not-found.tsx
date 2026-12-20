import Link from "next/link";
export default function Missing() {
  return (
    <main className="wrap">
      <h1>Page not found</h1>
      <p>This selection isn’t available.</p>
      <Link className="btn" href="/shop">
        Visit the shop
      </Link>
    </main>
  );
}
