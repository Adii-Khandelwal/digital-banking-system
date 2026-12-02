import type { Metadata } from "next";

export const metadata: Metadata = { title: "Is everything working?" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
