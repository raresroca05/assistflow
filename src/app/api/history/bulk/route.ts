import { auth } from "@/lib/auth";
import { HistoryService } from "@/services/history.service";
import { applyRateLimit } from "@/lib/with-rate-limit";
import { errorResponse, unauthorized } from "@/lib/errors";

// POST /api/history/bulk — bulk action on conversations
export async function POST(request: Request) {
  try {
    const limited = await applyRateLimit();
    if (limited) return limited;

    const session = await auth();
    if (!session?.user?.id) return unauthorized();

    const body = await request.json();
    const result = await HistoryService.bulkAction(session.user.id, body);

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
