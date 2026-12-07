import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        // Modelos de reconhecimento facial: baixados uma vez e reaproveitados.
        source: "/models/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=31536000" },
        ],
      },
      {
        // Os .bin desta pasta já estão compactados (scripts/copy-models.mjs):
        // o navegador descompacta sozinho. A pasta /models/raw/ fica sem compactação.
        source: "/models/:file([^/]+\\.bin)",
        headers: [
          { key: "Content-Encoding", value: "gzip" },
          { key: "Content-Type", value: "application/octet-stream" },
        ],
      },
    ];
  },
};

export default nextConfig;
