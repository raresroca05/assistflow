import { auth } from "@/lib/auth";
import { ChatService } from "@/services/chat.service";
import { MessageRepository } from "@/repositories/message.repository";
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

    // SSE streaming response (stub — returns echo response)
    // This will be replaced with actual AI integration in feature/ai-integration
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const stubResponse =
          "I'm AssistFlow, your AI assistant. AI integration is coming soon! " +
          "For now, I can confirm your message was received: " +
          `"${body.message.slice(0, 100)}"`;

        // Simulate streaming by sending word by word
        const words = stubResponse.split(" ");
        let fullText = "";

        for (const word of words) {
          fullText += (fullText ? " " : "") + word;
          const event = `data: ${JSON.stringify({ type: "text_delta", text: word + " " })}\n\n`;
          controller.enqueue(encoder.encode(event));
          // Small delay to simulate streaming
          await new Promise((r) => setTimeout(r, 30));
        }

        // Store the assistant message
        const assistantMessage = await MessageRepository.create({
          conversationId,
          role: "assistant",
          content: fullText,
        });

        // Send done event with message id
        const doneEvent = `data: ${JSON.stringify({
          type: "done",
          messageId: assistantMessage.id,
        })}\n\n`;
        controller.enqueue(encoder.encode(doneEvent));

        controller.close();
      },
    });

    return new Response(stream, { headers: sseHeaders });
  } catch (error) {
    return errorResponse(error);
  }
}
