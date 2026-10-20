import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true, }, 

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
  serverExternalPackages: ['xlsx', 'exceljs', 'jspdf', 'jspdf-autotable'],
  serverExternalPackages: ['xlsx', 'exceljs', 'jspdf', 'jspdf-autotable'],


  // Disable Next.js Router Cache (RSC client cache) -- penting untuk app realtime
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
        // CACHE HALAMAN STATIS: Menghemat CPU Worker secara drastis
        source: "/(calculator|hsd|resources)/:path*",
        headers: [{ key: "Cache-Control", value: "public, s-maxage=3600, stale-while-revalidate=86400" }],
      },
      {
        // Halaman dinamis (dashboard) tetap no-store
        source: "/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  org: process.env.pengendali-infra,
  project: process.env.promanage-next,
  authToken: process.env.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,
  silent: !process.env.CI,
  widenClientFileUpload: true,
  hideSourceMaps: true,
  disableLogger: true,

  disable: true, 
  
  sourcemaps: {
    disable: true,
    deleteSourcemapsAfterUpload: true,
  },
});









