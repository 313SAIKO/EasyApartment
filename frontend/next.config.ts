import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  reactStrictMode: true,
  // Do not advertise the framework in every response (ZAP 10037).
  poweredByHeader: false,
  // อนุญาตให้โหลดรูปภาพจาก Unsplash
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
    ],
  },
  // Ensure Turbopack uses this project folder as root to avoid
  // including parent folders with non-ASCII characters in generated ids.
  turbopack: {
    root: path.resolve(__dirname),
  },
  // Headers that are safe with Next.js inline scripts. A script-src policy
  // would need per-request nonces and is not enabled yet.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
          },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          // Isolate the browsing context and keep other sites from embedding our
          // resources (ZAP 90004). COEP is not set: it would block Cloudinary
          // images, which do not send a Cross-Origin-Resource-Policy header.
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
