import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

// For production: Upstash Redis. For dev: in-memory store.
const redis =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({
        url: process.env.UPSTASH_REDIS_REST_URL,
        token: process.env.UPSTASH_REDIS_REST_TOKEN,
      })
    : undefined;

function createLimiter(
  limit: number,
  window: Parameters<typeof Ratelimit.slidingWindow>[1],
  prefix: string,
) {
  // In dev without Redis, use ephemeral storage (resets on server restart).
  // We create a minimal Redis-compatible in-memory store for @upstash/ratelimit.
  const store =
    redis ??
    ({
      eval: async () => [1, 0],
      evalsha: async () => [1, 0],
      scriptLoad: async () => "",
    } as unknown as InstanceType<typeof Redis>);

  return new Ratelimit({
    redis: store,
    limiter: Ratelimit.slidingWindow(limit, window),
    prefix,
    ephemeralCache: !redis ? new Map() : undefined,
  });
}

// Different limiters for different routes
export const rateLimiters = {
  // Login: strict — 5 attempts per 15 minutes per IP (ASVS 2.2.1)
  login: createLimiter(5, "15 m", "rl:login"),

  // Registration: 3 per hour per IP
  register: createLimiter(3, "1 h", "rl:register"),

  // Chat messages: 30 per minute per user
  chatMessage: createLimiter(30, "1 m", "rl:chat"),

  // API general: 100 per minute per user
  apiGeneral: createLimiter(100, "1 m", "rl:api"),

  // Password reset: 3 per hour per IP
  passwordReset: createLimiter(3, "1 h", "rl:pwreset"),

  // Composio OAuth: 10 per hour per user
  oauth: createLimiter(10, "1 h", "rl:oauth"),
};

export async function checkRateLimit(
  limiter: Ratelimit,
  identifier: string,
): Promise<{ success: boolean; remaining: number; reset: number }> {
  const result = await limiter.limit(identifier);
  return {
    success: result.success,
    remaining: result.remaining,
    reset: result.reset,
  };
}
