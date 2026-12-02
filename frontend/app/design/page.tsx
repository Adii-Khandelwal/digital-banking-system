import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Styleguide from "./Styleguide";

export const metadata: Metadata = { title: "Design system", robots: { index: false, follow: false } };

/** The system on one page: tokens, type, colour with measured contrast, and each component in its states. Development only. */
export default function DesignPage() {
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_STYLEGUIDE !== "true") notFound();
  return <Styleguide />;
}
