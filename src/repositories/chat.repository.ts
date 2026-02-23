import { prisma } from "@/lib/prisma";
import type { ConversationStatus, Prisma } from "@/generated/prisma/client";

export class ChatRepository {
  static async create(userId: string, title?: string) {
    return prisma.conversation.create({
      data: {
        userId,
        title: title || "New Chat",
      },
    });
  }

  static async findByIdAndUser(id: string, userId: string) {
    return prisma.conversation.findFirst({
      where: { id, userId },
    });
  }

  static async findPaginated(params: {
    userId: string;
    page: number;
    limit: number;
    search?: string;
    status: string;
    sort: string;
  }) {
    const where: Prisma.ConversationWhereInput = { userId: params.userId };

    if (params.status !== "ALL") {
      where.status = params.status as ConversationStatus;
    } else {
      where.status = { not: "DELETED" };
    }

    if (params.search) {
      where.OR = [
        { title: { contains: params.search, mode: "insensitive" } },
        {
          messages: {
            some: {
              content: { contains: params.search, mode: "insensitive" },
            },
          },
        },
      ];
    }

    const orderBy: Prisma.ConversationOrderByWithRelationInput =
      params.sort === "oldest"
        ? { createdAt: "asc" }
        : params.sort === "title"
          ? { title: "asc" }
          : { updatedAt: "desc" };

    const [conversations, total] = await Promise.all([
      prisma.conversation.findMany({
        where,
        orderBy: [{ pinned: "desc" }, orderBy],
        skip: (params.page - 1) * params.limit,
        take: params.limit,
        include: {
          messages: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { content: true, role: true, createdAt: true },
          },
          _count: { select: { messages: true } },
        },
      }),
      prisma.conversation.count({ where }),
    ]);

    return { conversations, total };
  }

  static async updateTitle(id: string, title: string) {
    return prisma.conversation.update({
      where: { id },
      data: { title },
    });
  }

  static async updateStatus(id: string, status: ConversationStatus) {
    return prisma.conversation.update({
      where: { id },
      data: { status },
    });
  }

  static async togglePin(id: string, pinned: boolean) {
    return prisma.conversation.update({
      where: { id },
      data: { pinned },
    });
  }

  static async filterOwnedIds(
    userId: string,
    ids: string[],
  ): Promise<string[]> {
    const owned = await prisma.conversation.findMany({
      where: { id: { in: ids }, userId },
      select: { id: true },
    });
    return owned.map((c) => c.id);
  }

  static async updateManyStatus(ids: string[], status: ConversationStatus) {
    await prisma.conversation.updateMany({
      where: { id: { in: ids } },
      data: { status },
    });
  }

  static async findAllWithMessages(userId: string) {
    return prisma.conversation.findMany({
      where: { userId, status: { not: "DELETED" } },
      include: { messages: { orderBy: { createdAt: "asc" } } },
      orderBy: { createdAt: "desc" },
    });
  }

  static async findRecentForUser(userId: string, limit: number = 20) {
    return prisma.conversation.findMany({
      where: { userId, status: "ACTIVE" },
      orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }],
      take: limit,
      include: {
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { content: true, role: true, createdAt: true },
        },
      },
    });
  }
}
