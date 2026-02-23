import { prisma } from "@/lib/prisma";

export class SessionRepository {
  static async findByUser(userId: string) {
    return prisma.userSession.findMany({
      where: { userId, expires: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
    });
  }

  static async deleteById(id: string) {
    return prisma.userSession.delete({ where: { id } });
  }

  static async deleteAllForUser(userId: string, exceptSessionId?: string) {
    const where: { userId: string; id?: { not: string } } = { userId };
    if (exceptSessionId) {
      where.id = { not: exceptSessionId };
    }
    await prisma.userSession.deleteMany({ where });
  }

  static async deleteExpired() {
    await prisma.userSession.deleteMany({
      where: { expires: { lt: new Date() } },
    });
  }
}
