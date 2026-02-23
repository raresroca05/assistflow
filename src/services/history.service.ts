import { ChatRepository } from "@/repositories/chat.repository";
import { auditLog } from "@/lib/audit";
import { BaseService, type Result } from "./base.service";
import {
  historyQuerySchema,
  bulkActionSchema,
  type HistoryQueryInput,
  type BulkActionInput,
} from "@/schemas/history.schema";
import type { ConversationStatus } from "@/generated/prisma/client";

class HistoryServiceClass extends BaseService {
  /**
   * Search and paginate conversations.
   */
  async search(
    userId: string,
    query: Record<string, unknown>,
  ): Promise<
    Result<{
      conversations: Array<{
        id: string;
        title: string;
        status: ConversationStatus;
        pinned: boolean;
        updatedAt: Date;
        createdAt: Date;
        messages: Array<{ content: string; role: string; createdAt: Date }>;
        _count: { messages: number };
      }>;
      total: number;
      page: number;
      totalPages: number;
    }>
  > {
    const parsed = historyQuerySchema.safeParse(query);
    if (!parsed.success) {
      return this.fail(parsed.error.issues[0].message);
    }

    const { page, limit, search, status, sort } = parsed.data;

    const { conversations, total } = await ChatRepository.findPaginated({
      userId,
      page,
      limit,
      search,
      status,
      sort,
    });

    return this.ok({
      conversations,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  }

  /**
   * Bulk action on conversations (delete, archive, unarchive).
   */
  async bulkAction(
    userId: string,
    input: BulkActionInput,
  ): Promise<Result<{ affected: number }>> {
    const parsed = bulkActionSchema.safeParse(input);
    if (!parsed.success) {
      return this.fail(parsed.error.issues[0].message);
    }

    const { action, conversationIds } = parsed.data;

    // Verify ownership of all conversations
    const ownedIds = await ChatRepository.filterOwnedIds(
      userId,
      conversationIds,
    );

    if (ownedIds.length === 0) {
      return this.fail("No valid conversations found", 404);
    }

    const statusMap: Record<string, ConversationStatus> = {
      delete: "DELETED",
      archive: "ARCHIVED",
      unarchive: "ACTIVE",
    };

    await ChatRepository.updateManyStatus(ownedIds, statusMap[action]);

    const auditAction =
      action === "delete" ? "CONVERSATION_BULK_DELETED" : undefined;
    if (auditAction) {
      await auditLog({
        userId,
        action: auditAction,
        metadata: {
          conversationIds: ownedIds,
          count: ownedIds.length,
        },
      });
    }

    return this.ok({ affected: ownedIds.length });
  }

  /**
   * Export all conversations as JSON.
   */
  async exportData(userId: string): Promise<
    Result<{
      conversations: Array<{
        id: string;
        title: string;
        status: ConversationStatus;
        createdAt: Date;
        updatedAt: Date;
        messages: Array<{
          role: string;
          content: string;
          createdAt: Date;
          toolCalls: unknown;
          toolResults: unknown;
        }>;
      }>;
      exportedAt: string;
    }>
  > {
    const conversations = await ChatRepository.findAllWithMessages(userId);

    await auditLog({
      userId,
      action: "DATA_EXPORT_REQUESTED",
      metadata: { conversationCount: conversations.length },
    });

    return this.ok({
      conversations,
      exportedAt: new Date().toISOString(),
    });
  }
}

export const HistoryService = new HistoryServiceClass();
