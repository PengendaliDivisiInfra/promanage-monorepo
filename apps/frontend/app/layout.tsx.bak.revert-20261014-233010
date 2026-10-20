import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from 'next/font/google';
import Script from 'next/script';
import "./globals.css";
import { Toaster } from "sonner";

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
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-full flex flex-col antialiased">
        <Script
          src="https://cdn.jsdelivr.net/npm/@sentry/browser@9/build/bundle.min.js"
          strategy="afterInteractive"
          crossOrigin="anonymous"
        />
        <Script id="sentry-init" strategy="afterInteractive">
          {`if (window.Sentry && !window.__SENTRY_INIT__) {
  window.__SENTRY_INIT__ = true;
  window.Sentry.init({
    dsn: 'https://d5d07398be0466b446fd64cfb4c66e77@o4512182352740352.ingest.us.sentry.io/4512185270337616',
    tracesSampleRate: 1.0,
    environment: 'production',
  });
}`}
        </Script>
        {children}
        <Toaster richColors position="top-right" />
      </body>
    </html>
  );
}