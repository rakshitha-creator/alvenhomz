import type { MetadataRoute } from "next";
import { site } from "@/lib/data";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: site.name,
    short_name: site.name,
    description: "Buy, rent, design and manage your Bengaluru home with one trusted team.",
    start_url: "/",
    display: "standalone",
    background_color: "#faf7f2",
    theme_color: "#2a1c13",
    icons: [
      { src: "/favicons/alven-homz-favicon-48x48.png", type: "image/png", sizes: "48x48" },
      { src: "/favicons/alven-homz-favicon-96x96.png", type: "image/png", sizes: "96x96" },
      { src: "/images/brand/logo-dark.png", type: "image/png", sizes: "386x491" },
    ],
  };
}
