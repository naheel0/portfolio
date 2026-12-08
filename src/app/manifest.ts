import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Naheel Muhammed PK — Full Stack Developer",
    short_name: "Naheel",
    description: "Full Stack Developer (.NET + React) based in Kerala, India.",
    start_url: "/",
    display: "standalone",
    background_color: "#060818",
    theme_color: "#060818",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
