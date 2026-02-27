import { auth } from "@/lib/auth";
import { BillingService } from "@/services/billing.service";
import { checkoutSchema } from "@/schemas/billing.schema";
import { applyRateLimit } from "@/lib/with-rate-limit";
import { errorResponse, unauthorized } from "@/lib/errors";

// POST /api/checkout — create Stripe checkout session
export async function POST(request: Request) {
  try {
    const limited = await applyRateLimit();
    if (limited) return limited;

    const session = await auth();
    if (!session?.user?.id) return unauthorized();

    const body = await request.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: parsed.error.issues[0].message },
        { status: 400 },
      );
    }

    const origin = new URL(request.url).origin;
    const result = await BillingService.createCheckoutSession(
      session.user.id,
      parsed.data.plan,
      `${origin}/settings/billing?success=true`,
      `${origin}/settings/billing?canceled=true`,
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
