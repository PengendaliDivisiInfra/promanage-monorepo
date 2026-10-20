import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true, 
  }, 

  // Catatan: ignoreBuildErrors sebaiknya dihapus nanti jika error TS sudah beres (Sesuai HANDOFF.md)
  typescript: { ignoreBuildErrors: true },
  
  transpilePackages: [
    'lucide-react', 
    '@base-ui/react', 
    '@base-ui-components/react',
    '@tanstack/react-table',
    'chart.js',              
    'react-chartjs-2',
    'date-fns'
  ],
  
  // Hanya dideklarasikan satu kali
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
  org: "pengendali-infra",       // String langsung, bukan process.env
  project: "promanage-next",    // Sesuaikan dengan nama proyek di dashboard Sentry
  authToken: process.env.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, // Gunakan env var standar
  silent: !process.env.CI,
  widenClientFileUpload: true,
  hideSourceMaps: true,
  disableLogger: true,
  // HAPUS 'disable: true' agar Sentry aktif
  sourcemaps: {
    deleteSourcemapsAfterUpload: true,
  },
});