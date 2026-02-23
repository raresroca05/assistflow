import { auth } from "@/lib/auth";
import { HistoryService } from "@/services/history.service";
import { errorResponse, unauthorized } from "@/lib/errors";

// GET /api/history/export — export all conversations as JSON download
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) return unauthorized();

    const result = await HistoryService.exportData(session.user.id);

    if (!result.success) {
      return Response.json(
        { error: result.error.message },
        { status: result.error.statusCode },
      );
    }

    return new Response(JSON.stringify(result.data, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="assistflow-export-${new Date().toISOString().slice(0, 10)}.json"`,
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
