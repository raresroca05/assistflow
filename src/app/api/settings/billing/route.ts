import { auth } from "@/lib/auth";
import { UsageService } from "@/services/usage.service";
import { errorResponse, unauthorized } from "@/lib/errors";

// GET /api/settings/billing — get subscription and usage info
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) return unauthorized();

    const result = await UsageService.getUsageSummary(session.user.id);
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
