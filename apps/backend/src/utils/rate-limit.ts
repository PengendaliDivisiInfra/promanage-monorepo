import { Redis } from '@upstash/redis';
import { Ratelimit } from '@upstash/ratelimit';

// Inisialisasi Redis Client
const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.UPSTASH_REDIS_REST_TOKEN!,
});

// Aturan Zero Trust: Maksimal 20 request per 10 detik per IP
export const rateLimiter = new Ratelimit({
  redis: redis,
  limiter: Ratelimit.slidingWindow(20, '10 s'),
  analytics: true,
});
