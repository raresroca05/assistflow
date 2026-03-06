import { prisma } from "@/lib/prisma";

export class ConnectionRepository {
  static async findByUserAndToolkit(userId: string, toolkitSlug: string) {
    return prisma.userConnection.findUnique({
      where: { userId_toolkitSlug: { userId, toolkitSlug } },
    });
  }

  static async upsertPending(userId: string, toolkitSlug: string) {
    return prisma.userConnection.upsert({
      where: { userId_toolkitSlug: { userId, toolkitSlug } },
      update: { status: "pending" },
      create: { userId, toolkitSlug, status: "pending" },
    });
  }

  static async activate(
    userId: string,
    toolkitSlug: string,
    composioAccountId: string,
  ) {
    return prisma.userConnection.update({
      where: { userId_toolkitSlug: { userId, toolkitSlug } },
      data: {
        status: "active",
        composioAccountId,
        connectedAt: new Date(),
      },
    });
  }

  static async revoke(userId: string, toolkitSlug: string) {
    return prisma.userConnection.update({
      where: { userId_toolkitSlug: { userId, toolkitSlug } },
      data: { status: "revoked" },
    });
  }

  static async countActiveByUser(userId: string) {
    return prisma.userConnection.count({
      where: { userId, status: "active" },
    });
  }

  static async findActiveByUser(userId: string) {
    return prisma.userConnection.findMany({
      where: { userId, status: "active" },
    });
  }

  static async findAllByUser(userId: string) {
    return prisma.userConnection.findMany({
      where: { userId },
      orderBy: { toolkitSlug: "asc" },
    });
  }

  static async updateLastUsed(userId: string, toolkitSlug: string) {
    await prisma.userConnection.update({
      where: { userId_toolkitSlug: { userId, toolkitSlug } },
      data: { lastUsedAt: new Date() },
    });
  }

  static async markExpired(userId: string, toolkitSlug: string) {
    return prisma.userConnection.update({
      where: { userId_toolkitSlug: { userId, toolkitSlug } },
      data: { status: "expired" },
    });
  }
}
