import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Passbook",
    short_name: "Passbook",
    description: "A practice bank where every transfer is held, checked and explained.",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f3eb",
    theme_color: "#002c35",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
