const nextSteps: Record<string, string> = {
  Confirmed: "Packed",
  Paid: "Packed",
  Packed: "Dispatched",
  Dispatched: "Delivered",
};

const messages: Record<string, string> = {
  Failed: "Checkout failed. No payment was confirmed. If you were charged, contact support with this reference before trying again.",
  Expired: "Checkout expired without a confirmed payment. If you were charged, contact support before trying again.",
  Pending: "Payment is pending. Check the status before paying again.",
  "Payment review": "We’re checking your payment. Please don’t pay again.",
  "Late payment review": "Payment arrived after checkout closed. Contact support with this reference. Please don’t pay again.",
  Cancelled: "This order was cancelled.",
  "Refund pending": "Your refund is being processed.",
  Refunded: "Your refund has been processed.",
};

export function orderState(status: string, method?: string) {
  const placed = ["Confirmed", "Paid", "Packed", "Dispatched", "Delivered"].includes(status);
  const failed = status === "Failed" || status === "Expired";
  const review = ["Pending", "Payment review", "Late payment review"].includes(status);
  const refunded = ["Refund pending", "Refunded"].includes(status);
  const request = ["Confirmed", "Paid", "Packed"].includes(status)
    ? "cancellation"
    : status === "Delivered" && method === "online"
      ? "refund"
      : null;
  return {
    placed, failed, review, request,
    document: placed || refunded,
    next: nextSteps[status],
    message: messages[status] || (method === "cod" && placed && status !== "Delivered"
      ? "Cash on delivery. Pay when your order arrives."
      : ""),
  };
}
