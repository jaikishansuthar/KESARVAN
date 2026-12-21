"use client";
import Link, { useLinkStatus } from "next/link";
import { createPortal } from "react-dom";
import type { ComponentProps } from "react";

function Pending() {
  const { pending } = useLinkStatus();
  return pending
    ? createPortal(
        <div role="status" className="route-progress">
          <span className="sr-only">Loading page…</span>
        </div>,
        document.body,
      )
    : null;
}
export default function StoreLink({
  children,
  ...props
}: ComponentProps<typeof Link>) {
  return (
    <Link {...props}>
      {children}
      <Pending />
    </Link>
  );
}
