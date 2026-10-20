import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const nextConfig: NextConfig = {
  images: { unoptimized: true },
  transpilePackages: [
    'lucide-react', '@base-ui/react', '@base-ui-components/react',
    '@tanstack/react-table', 'chart.js', 'react-chartjs-2', 'date-fns'
  ],
  serverExternalPackages: ['xlsx', 'exceljs', 'jspdf', 'jspdf-autotable'],
  experimental: { staleTimes: { dynamic: 0, static: 30 } },
  async headers() {
    return [
      { source: "/_next/static/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      { source: "/(calculator|hsd|resources)/:path*", headers: [{ key: "Cache-Control", value: "public, s-maxage=3600, stale-while-revalidate=86400" }] },
      { source: "/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  org: "pengendali-infra",
  project: "sentry-frontend",
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: true,
  widenClientFileUpload: true,
  disableLogger: true,
  sourcemaps: { deleteSourcemapsAfterUpload: true },
  // MENCEGAH BUILD GAGAL JIKA TOKEN SENTRY BERMASALAH
  errorHandler: (err) => console.warn("Sentry Build Warning:", err.message),
});
