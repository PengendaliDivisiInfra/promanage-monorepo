export function getCorsHeaders(origin: string | null): Record<string, string> {
  const baseHeaders: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
    'Access-Control-Max-Age': '86400',
  };

  // Daftar origin yang diizinkan (Vercel & Localhost)
  const allowedOrigins = [
    "http://localhost:3000",
    "https://promanage-frontend.vercel.app" // Ganti dengan domain production Vercel Anda nanti
  ];

  if (origin && allowedOrigins.includes(origin)) {
    return {
      ...baseHeaders,
      'Access-Control-Allow-Origin': origin,
      'Vary': 'Origin',
    };
  }

  return baseHeaders;
}