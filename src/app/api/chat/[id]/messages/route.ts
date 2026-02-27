import { auth } from "@/lib/auth";
import { ChatService } from "@/services/chat.service";
import { MessageRepository } from "@/repositories/message.repository";
import { UsageService } from "@/services/usage.service";
import { streamChatCompletion, autoTitle } from "@/services/ai.service";
import { checkRateLimit, rateLimiters } from "@/lib/rate-limit";
import { errorResponse, unauthorized } from "@/lib/errors";
import { sseHeaders } from "@/lib/utils";

// POST /api/chat/[id]/messages — send a message and get streaming AI response
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) return unauthorized();

    const rl = await checkRateLimit(rateLimiters.chatMessage, session.user.id);
    if (!rl.success) {
      return Response.json(
        { error: "Too many messages. Please slow down." },
        { status: 429 },
      );
    }

    // Check token quota before processing
    const quota = await UsageService.checkTokenQuota(session.user.id);
    if (!quota.success) {
      return Response.json(
        { error: quota.error.message },
        { status: quota.error.statusCode },
      );
    }

    const { id: conversationId } = await params;
    const body = await request.json();

    // Store the user message
    const result = await ChatService.sendMessage(
      session.user.id,
      conversationId,
      body.message,
    );

    if (!result.success) {
      return Response.json(
        { error: result.error.message },
        { status: result.error.statusCode },
      );
    }

    // Check if this is the first message (for auto-titling)
    const messageCount = await MessageRepository.countByConversation(
      conversationId,
    );
    const isFirstMessage = messageCount <= 1;

    // SSE streaming response with real AI
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          await streamChatCompletion(session.user.id, conversationId, {
            onTextDelta(text) {
              const event = `data: ${JSON.stringify({ type: "text_delta", text })}\n\n`;
              controller.enqueue(encoder.encode(event));
            },
            onToolUse(toolName) {
              const event = `data: ${JSON.stringify({ type: "tool_use", tool: toolName })}\n\n`;
              controller.enqueue(encoder.encode(event));
            },
            onDone(messageId) {
              const event = `data: ${JSON.stringify({ type: "done", messageId })}\n\n`;
              controller.enqueue(encoder.encode(event));
              controller.close();
            },
            onError(error) {
              const event = `data: ${JSON.stringify({ type: "error", error })}\n\n`;
              controller.enqueue(encoder.encode(event));
              controller.close();
            },
          });

          // Auto-title after first exchange
          if (isFirstMessage) {
            const newTitle = await autoTitle(session.user.id, conversationId, body.message);
            // Send title update event (client can update sidebar)
            // Note: stream is already closed, so we do this as a best-effort
            // The client will refresh the sidebar anyway
            void newTitle; // Title is saved by autoTitle
          }
        } catch (err) {
          const errorMsg =
            err instanceof Error ? err.message : "AI service error";
          const event = `data: ${JSON.stringify({ type: "error", error: errorMsg })}\n\n`;
          controller.enqueue(encoder.encode(event));
          controller.close();
        }
      },
    });

    return new Response(stream, { headers: sseHeaders });
  } catch (error) {
    return errorResponse(error);
  }
}
