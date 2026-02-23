import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

export class MessageRepository {
  static async create(data: {
    conversationId: string;
    role: string;
    content: string;
    toolCalls?: Prisma.InputJsonValue;
    toolResults?: Prisma.InputJsonValue;
    tokenCount?: number;
  }) {
    return prisma.message.create({ data });
  }

  static async findByConversation(
    conversationId: string,
    options?: { take?: number; cursor?: string },
  ) {
    return prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: "asc" },
      ...(options?.take && { take: options.take }),
    });
  }

  static async countByConversation(conversationId: string) {
    return prisma.message.count({ where: { conversationId } });
  }
}
