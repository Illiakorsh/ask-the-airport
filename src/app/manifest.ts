import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ask the Airport",
    short_name: "Ask Airport",
    description: "Door-to-gate plan for first-time flyers, with sources for every fact.",
    start_url: "/",
    display: "standalone",
    // Splash screen: the desk colour behind the icon and name.
    background_color: "#e9e5db",
    theme_color: "#e9e5db",
    icons: [
      { src: "/icons/192", sizes: "192x192", type: "image/png" },
      { src: "/icons/512", sizes: "512x512", type: "image/png" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
