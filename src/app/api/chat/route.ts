import { auth } from "@/lib/auth";
import { ChatService } from "@/services/chat.service";
import { applyRateLimit } from "@/lib/with-rate-limit";
import { errorResponse, unauthorized } from "@/lib/errors";

// GET /api/chat — list recent conversations for sidebar
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) return unauthorized();

    const result = await ChatService.getRecentConversations(session.user.id);
    if (!result.success) {
      return Response.json({ error: result.error.message }, { status: result.error.statusCode });
    }

    return Response.json({ conversations: result.data });
  } catch (error) {
    return errorResponse(error);
  }
}

// POST /api/chat — create a new conversation
export async function POST(request: Request) {
  try {
    const limited = await applyRateLimit();
    if (limited) return limited;

    const session = await auth();
    if (!session?.user?.id) return unauthorized();

    const body = await request.json().catch(() => ({}));
    const result = await ChatService.createConversation(
      session.user.id,
      body?.title,
    );

    if (!result.success) {
      return Response.json({ error: result.error.message }, { status: result.error.statusCode });
    }

    return Response.json(result.data, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
