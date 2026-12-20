"use client";
import { useState, useEffect } from "react";
import Script from "next/script";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}
export function Analytics({ ga, clarity }: { ga?: string; clarity?: string }) {
  const [status, set] = useState<string | null>(null),
    path = usePathname();
  useEffect(() => {
    queueMicrotask(() => set(localStorage.getItem("measurement") || "ask"));
  }, []);
  function choose(answer: string) {
    localStorage.setItem("measurement", answer);
    set(answer);
    if (answer === "no" && status === "yes") location.reload();
  }
  useEffect(() => {
    if (status !== "yes") return;
    const event = path.startsWith("/product/")
      ? "view_item"
      : path === "/cart"
        ? "view_cart"
        : path === "/checkout"
          ? "begin_checkout"
          : path === "/search"
            ? "search"
            : path === "/shop"
              ? "view_item_list"
              : "page_view";
    window.gtag?.("event", event, { page_path: path });
  }, [path, status]);
  if (!status) return null;
  return (
    <>
      {status === "ask" ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="consent"
        >
          Allow optional analytics to help us improve shopping?{" "}
          <button className="btn" onClick={() => choose("yes")}>
            Allow
          </button>{" "}
          <button className="btn outline" onClick={() => choose("no")}>
            Decline
          </button>
        </motion.div>
      ) : (
        <button onClick={() => set("ask")}>Privacy preferences</button>
      )}
      {status === "yes" && ga && (
        <>
          <Script src={"https://www.googletagmanager.com/gtag/js?id=" + ga} />
          <Script id="ga">
            {'window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};gtag("js",new Date());gtag("config",' +
              JSON.stringify(ga) +
              ",{send_page_view:true});"}
          </Script>
        </>
      )}
      {status === "yes" && clarity && (
        <Script src={"https://www.clarity.ms/tag/" + clarity} />
      )}
    </>
  );
}
