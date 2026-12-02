import { shareImage } from "@/lib/ogImage";

export const alt = "Passbook: the bank you can read.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return shareImage(1200, 630);
}
