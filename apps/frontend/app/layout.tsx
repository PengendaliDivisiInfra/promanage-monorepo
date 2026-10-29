import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Geist } from 'next/font/google';
import "./globals.css";
import './gantt-premium.css';
import { Toaster } from "sonner";
import { SentryInit } from "@/components/sentry-init";
import Script from "next/script";
import { ThemeProvider } from '@/lib/theme/theme-context';
import { ThemeScript } from '@/components/theme-script';
import { PremiumBackground } from '@/components/auth/premium-background';
import '@/lib/charts/chart-defaults';
import { cn } from "@/lib/utils";
import { TooltipProvider } from "@/components/ui/tooltip"; // <-- TAMBAHKAN IMPORT INI

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "ProManage",
  description: "Free Multi-User Project Management Platform",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html suppressHydrationWarning lang="en" className={cn(inter.variable, jetbrainsMono.variable, "font-sans", geist.variable)}>
      <body className="min-h-full flex flex-col antialiased bg-transparent">
        <PremiumBackground />
        <ThemeScript />
        <SentryInit />
        
        {/* BUNGKUS DENGAN TOOLTIP PROVIDER */}
        <TooltipProvider>
          <ThemeProvider>{children}</ThemeProvider>
        </TooltipProvider>

        <Toaster richColors position="top-right" />
        <Script
          type="module"
          src="https://static.cloudflareinsights.com/beacon.min.js"
          data-cf-beacon='{"token": "11503b8ef24c4762990a0d80f6c8d495"}'
          strategy="afterInteractive"
          crossOrigin="anonymous"
        />
      </body>
    </html>
  );
}