import { auth } from "@/lib/auth";
import { BillingService } from "@/services/billing.service";
import { applyRateLimit } from "@/lib/with-rate-limit";
import { errorResponse, unauthorized } from "@/lib/errors";

// POST /api/billing/portal — create Stripe Customer Portal session
export async function POST(request: Request) {
  try {
    const limited = await applyRateLimit();
    if (limited) return limited;

    const session = await auth();
    if (!session?.user?.id) return unauthorized();

    const origin = new URL(request.url).origin;
    const result = await BillingService.createPortalSession(
      session.user.id,
      `${origin}/settings/billing`,
    );

    if (!result.success) {
      return Response.json(
        { error: result.error.message },
        { status: result.error.statusCode },
      );
    }

    return Response.json(result.data);
  } catch (error) {
    return errorResponse(error);
  }
}
