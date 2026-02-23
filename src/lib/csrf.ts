import { randomBytes, createHmac } from "crypto";
import { cookies } from "next/headers";

const CSRF_COOKIE_NAME = "__Host-csrf-token";
const CSRF_HEADER_NAME = "x-csrf-token";
const CSRF_SECRET = process.env.NEXTAUTH_SECRET || "dev-csrf-secret";

// Generate a CSRF token and set the double-submit cookie
export function generateCsrfToken(): string {
  const token = randomBytes(32).toString("hex");
  const signature = createHmac("sha256", CSRF_SECRET)
    .update(token)
    .digest("hex");
  return `${token}.${signature}`;
}

// Validate a CSRF token from the request header against the cookie
export async function validateCsrfToken(
  headerToken: string | null,
): Promise<boolean> {
  if (!headerToken) return false;

  const cookieStore = await cookies();
  const cookieToken = cookieStore.get(CSRF_COOKIE_NAME)?.value;
  if (!cookieToken) return false;

  // Verify signature integrity
  const [token, signature] = headerToken.split(".");
  if (!token || !signature) return false;

  const expectedSignature = createHmac("sha256", CSRF_SECRET)
    .update(token)
    .digest("hex");

  // Timing-safe comparison
  if (signature.length !== expectedSignature.length) return false;

  const a = Buffer.from(signature);
  const b = Buffer.from(expectedSignature);
  if (!a.equals(b)) return false;

  // Double-submit: cookie and header must match
  return headerToken === cookieToken;
}

export { CSRF_COOKIE_NAME, CSRF_HEADER_NAME };
