import type { Metadata } from "next";

export const metadata: Metadata = { title: { default: "Statement", template: "%s · Passbook" } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
