import { auth } from "@/lib/auth";
import { ChatService } from "@/services/chat.service";
import { applyRateLimit } from "@/lib/with-rate-limit";
import { errorResponse, unauthorized } from "@/lib/errors";

// GET /api/chat/[id] — get messages for a conversation
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) return unauthorized();

    const { id } = await params;
    const result = await ChatService.getMessages(session.user.id, id);

    if (!result.success) {
      return Response.json({ error: result.error.message }, { status: result.error.statusCode });
    }

    return Response.json({ messages: result.data });
  } catch (error) {
    return errorResponse(error);
  }
}

// PATCH /api/chat/[id] — rename or pin/unpin a conversation
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const limited = await applyRateLimit();
    if (limited) return limited;

    const session = await auth();
    if (!session?.user?.id) return unauthorized();

    const { id } = await params;
    const body = await request.json();

    // Rename
    if (body.title !== undefined) {
      const result = await ChatService.renameConversation(
        session.user.id,
        id,
        body.title,
      );
      if (!result.success) {
        return Response.json({ error: result.error.message }, { status: result.error.statusCode });
      }
      return Response.json(result.data);
    }

    // Toggle pin
    if (body.togglePin) {
      const result = await ChatService.togglePin(session.user.id, id);
      if (!result.success) {
        return Response.json({ error: result.error.message }, { status: result.error.statusCode });
      }
      return Response.json(result.data);
    }

    return Response.json({ error: "No valid action" }, { status: 400 });
  } catch (error) {
    return errorResponse(error);
  }
}

// DELETE /api/chat/[id] — soft-delete a conversation
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const limited = await applyRateLimit();
    if (limited) return limited;

    const session = await auth();
    if (!session?.user?.id) return unauthorized();

    const { id } = await params;
    const result = await ChatService.deleteConversation(session.user.id, id);

    if (!result.success) {
      return Response.json({ error: result.error.message }, { status: result.error.statusCode });
    }

    return Response.json(result.data);
  } catch (error) {
    return errorResponse(error);
  }
}
