"use client";

/**
 * Razorpay checkout is the one third party. Nothing is loaded from Razorpay until the reader presses Pay
 * (the same click-to-load idea as a video facade); lib/securityHeaders.ts allows exactly these origins; Privacy says so.
 */
import { demoBank } from "@/lib/demoBank";
import { isDemo } from "@/lib/demoMode";

const SRC = "https://checkout.razorpay.com/v1/checkout.js";

interface RazorpayOptions {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  description?: string;
  handler: () => void;
  modal: { ondismiss: () => void };
  theme?: { color: string };
}
declare global {
  interface Window {
    Razorpay?: new (o: RazorpayOptions) => { open: () => void; on: (e: string, f: () => void) => void };
  }
}

let loading: Promise<void> | null = null;
function loadScript(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      loading = null;
      reject(new Error("checkout script failed"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

export async function openCheckout(o: { key: string; orderId: string; amountPaise: number; currency: string; description: string; onPaid: () => void; onDismiss: () => void; onFailed: () => void }) {
  if (isDemo()) {
    // the preview has no payment window: the visitor "pays" and the money arrives a moment later, as it would
    demoBank.payOrder(o.orderId);
    o.onPaid();
    return;
  }
  await loadScript();
  if (!window.Razorpay) throw new Error("checkout unavailable");
  const rz = new window.Razorpay({
    key: o.key,
    order_id: o.orderId,
    amount: o.amountPaise,
    currency: o.currency,
    name: "Passbook",
    description: o.description,
    handler: o.onPaid,
    modal: { ondismiss: o.onDismiss },
    theme: { color: "#1b2a6b" },
  });
  rz.on("payment.failed", o.onFailed);
  rz.open();
}
