import { auth } from "@/lib/auth";
import { AuthService } from "@/services/auth.service";
import { SessionRepository } from "@/repositories/session.repository";
import { applyRateLimit } from "@/lib/with-rate-limit";
import { rateLimiters } from "@/lib/rate-limit";
import { errorResponse, unauthorized } from "@/lib/errors";
import { auditLog } from "@/lib/audit";

export async function POST(request: Request) {
  try {
    const limited = await applyRateLimit(rateLimiters.login);
    if (limited) return limited;

    const session = await auth();
    if (!session?.user?.id) {
      return unauthorized();
    }

    const body = await request.json();
    const result = await AuthService.changePassword(session.user.id, body);

    if (!result.success) {
      return Response.json(
        { error: result.error.message },
        { status: result.error.statusCode },
      );
    }

    // Invalidate all other sessions (force re-login on other devices)
    // Keep the current session active so the user doesn't get logged out immediately
    await SessionRepository.deleteAllForUser(session.user.id);

    await auditLog({
      userId: session.user.id,
      action: "SESSION_TERMINATED",
      metadata: { reason: "password_change", scope: "all_other_sessions" },
    });

    return Response.json({ message: result.data.message });
  } catch (error) {
    return errorResponse(error);
  }
}
