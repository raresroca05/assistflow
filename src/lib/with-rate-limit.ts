import { auth } from "@/lib/auth";
import { checkRateLimit, rateLimiters } from "@/lib/rate-limit";
import { headers } from "next/headers";
import type { Ratelimit } from "@upstash/ratelimit";

/**
 * Extracts a rate-limit identifier.
 * For authenticated users: user ID. For anonymous: IP address.
 */
async function getIdentifier(): Promise<string> {
  const session = await auth();
  if (session?.user?.id) return `user:${session.user.id}`;

  const hdrs = await headers();
  const ip =
    hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    hdrs.get("x-real-ip") ??
    "anonymous";
  return `ip:${ip}`;
}

/**
 * Check the general API rate limit. Returns a 429 Response if exceeded, or null if OK.
 * Use at the top of any API route handler:
 *
 *   const limited = await applyRateLimit();
 *   if (limited) return limited;
 */
export async function applyRateLimit(
  limiter: Ratelimit = rateLimiters.apiGeneral,
): Promise<Response | null> {
  const id = await getIdentifier();
  const result = await checkRateLimit(limiter, id);

  if (!result.success) {
    return Response.json(
      { error: "Too many requests. Please try again later." },
      {
        status: 429,
        headers: {
          "Retry-After": String(Math.ceil((result.reset - Date.now()) / 1000)),
          "X-RateLimit-Remaining": "0",
        },
      },
    );
  }

  return null;
}
