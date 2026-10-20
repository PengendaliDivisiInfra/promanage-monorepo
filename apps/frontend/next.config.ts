import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },

  // 1. TypeScript Strict Mode: Menghapus ignoreBuildErrors
  // Vercel sekarang akan gagal jika ada error TS.
  eslint: {
    ignoreDuringBuilds: true, // Biarkan true agar fokus ke TS dulu
  },

  transpilePackages: [
    'lucide-react',
    '@base-ui/react',
    '@base-ui-components/react',
    '@tanstack/react-table',
    'chart.js',
    'react-chartjs-2',
    'date-fns'
  ],

  serverExternalPackages: ['xlsx', 'exceljs', 'jspdf', 'jspdf-autotable'],

  experimental: {
    staleTimes: {
      dynamic: 0,
      static: 30,
    },
  },

  async headers() {
    return [
      {
        source: "/_next/static/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        source: "/(calculator|hsd|resources)/:path*",
        headers: [{ key: "Cache-Control", value: "public, s-maxage=3600, stale-while-revalidate=86400" }],
      },
      {
        source: "/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  org: "pengendali-infra",
  project: "sentry-frontend",
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  widenClientFileUpload: true,
  hideSourceMaps: true,
  disableLogger: true,
  // 2. Sentry Active: Menghapus "disable: true"
  sourcemaps: {
    deleteSourcemapsAfterUpload: true,
  },
});
