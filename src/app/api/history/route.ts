import { auth } from "@/lib/auth";
import { HistoryService } from "@/services/history.service";
import { errorResponse, unauthorized } from "@/lib/errors";

// GET /api/history — search and paginate conversations
export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) return unauthorized();

    const url = new URL(request.url);
    const query = {
      page: url.searchParams.get("page") ?? "1",
      limit: url.searchParams.get("limit") ?? "20",
      search: url.searchParams.get("search") ?? undefined,
      status: url.searchParams.get("status") ?? "ACTIVE",
      sort: url.searchParams.get("sort") ?? "newest",
    };

    const result = await HistoryService.search(session.user.id, query);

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
