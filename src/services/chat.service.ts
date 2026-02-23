import { ChatRepository } from "@/repositories/chat.repository";
import { MessageRepository } from "@/repositories/message.repository";
import { auditLog } from "@/lib/audit";
import { sanitizeText } from "@/lib/sanitize";
import { BaseService, type Result } from "./base.service";
import {
  messageSchema,
  conversationTitleSchema,
} from "@/schemas/chat.schema";

class ChatServiceClass extends BaseService {
  /**
   * Create a new conversation for a user.
   */
  async createConversation(
    userId: string,
    title?: string,
  ): Promise<Result<{ id: string; title: string }>> {
    const sanitizedTitle = title ? sanitizeText(title).slice(0, 200) : undefined;
    const conversation = await ChatRepository.create(userId, sanitizedTitle);

    await auditLog({
      userId,
      action: "CONVERSATION_CREATED",
      resource: `conversation:${conversation.id}`,
    });

    return this.ok({ id: conversation.id, title: conversation.title });
  }

  /**
   * Send a user message and store it. Returns the created message.
   * AI response generation will be handled separately by the streaming endpoint.
   */
  async sendMessage(
    userId: string,
    conversationId: string,
    content: string,
  ): Promise<
    Result<{
      messageId: string;
      conversationId: string;
    }>
  > {
    const parsed = messageSchema.safeParse({ message: content });
    if (!parsed.success) {
      return this.fail(parsed.error.issues[0].message);
    }

    // Verify ownership
    const conversation = await ChatRepository.findByIdAndUser(
      conversationId,
      userId,
    );
    if (!conversation) {
      return this.fail("Conversation not found", 404);
    }
    if (conversation.status !== "ACTIVE") {
      return this.fail("Cannot send messages to an archived or deleted conversation", 400);
    }

    const sanitized = sanitizeText(parsed.data.message);

    const message = await MessageRepository.create({
      conversationId,
      role: "user",
      content: sanitized,
    });

    return this.ok({
      messageId: message.id,
      conversationId,
    });
  }

  /**
   * Get messages for a conversation (with ownership check).
   */
  async getMessages(
    userId: string,
    conversationId: string,
  ): Promise<
    Result<
      Array<{
        id: string;
        role: string;
        content: string;
        toolCalls: unknown;
        toolResults: unknown;
        createdAt: Date;
      }>
    >
  > {
    const conversation = await ChatRepository.findByIdAndUser(
      conversationId,
      userId,
    );
    if (!conversation) {
      return this.fail("Conversation not found", 404);
    }

    const messages = await MessageRepository.findByConversation(conversationId);
    return this.ok(messages);
  }

  /**
   * Rename a conversation.
   */
  async renameConversation(
    userId: string,
    conversationId: string,
    title: string,
  ): Promise<Result<{ title: string }>> {
    const parsed = conversationTitleSchema.safeParse({ title });
    if (!parsed.success) {
      return this.fail(parsed.error.issues[0].message);
    }

    const conversation = await ChatRepository.findByIdAndUser(
      conversationId,
      userId,
    );
    if (!conversation) {
      return this.fail("Conversation not found", 404);
    }

    const sanitized = sanitizeText(parsed.data.title);
    await ChatRepository.updateTitle(conversationId, sanitized);

    return this.ok({ title: sanitized });
  }

  /**
   * Toggle conversation pin status.
   */
  async togglePin(
    userId: string,
    conversationId: string,
  ): Promise<Result<{ pinned: boolean }>> {
    const conversation = await ChatRepository.findByIdAndUser(
      conversationId,
      userId,
    );
    if (!conversation) {
      return this.fail("Conversation not found", 404);
    }

    const newPinned = !conversation.pinned;
    await ChatRepository.togglePin(conversationId, newPinned);

    return this.ok({ pinned: newPinned });
  }

  /**
   * Soft-delete a conversation.
   */
  async deleteConversation(
    userId: string,
    conversationId: string,
  ): Promise<Result<{ deleted: boolean }>> {
    const conversation = await ChatRepository.findByIdAndUser(
      conversationId,
      userId,
    );
    if (!conversation) {
      return this.fail("Conversation not found", 404);
    }

    await ChatRepository.updateStatus(conversationId, "DELETED");

    await auditLog({
      userId,
      action: "CONVERSATION_DELETED",
      resource: `conversation:${conversationId}`,
    });

    return this.ok({ deleted: true });
  }

  /**
   * Get recent conversations for the sidebar.
   */
  async getRecentConversations(userId: string) {
    const conversations = await ChatRepository.findRecentForUser(userId, 50);
    return this.ok(conversations);
  }

  /**
   * Get a single conversation with ownership check.
   */
  async getConversation(userId: string, conversationId: string) {
    const conversation = await ChatRepository.findByIdAndUser(
      conversationId,
      userId,
    );
    if (!conversation) {
      return this.fail("Conversation not found", 404);
    }
    return this.ok(conversation);
  }
}

export const ChatService = new ChatServiceClass();
