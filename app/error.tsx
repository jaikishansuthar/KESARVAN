"use client";
export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="wrap">
      <h1>We couldn’t load the shop</h1>
      <p>Check your connection or try again in a moment.</p>
      <button className="btn" onClick={retry}>
        Try again
      </button>
    </main>
  );
}
