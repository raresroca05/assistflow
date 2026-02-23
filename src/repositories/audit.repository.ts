import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

export class AuditRepository {
  // Audit log is append-only — this is the only write method
  static async create(data: Prisma.AuditLogCreateInput) {
    return prisma.auditLog.create({ data });
  }

  static async findPaginated(params: {
    page: number;
    limit: number;
    action?: string;
    userId?: string;
    startDate?: Date;
    endDate?: Date;
  }) {
    const where: Prisma.AuditLogWhereInput = {};

    if (params.action) {
      where.action = params.action;
    }
    if (params.userId) {
      where.userId = params.userId;
    }
    if (params.startDate || params.endDate) {
      where.createdAt = {};
      if (params.startDate) where.createdAt.gte = params.startDate;
      if (params.endDate) where.createdAt.lte = params.endDate;
    }

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (params.page - 1) * params.limit,
        take: params.limit,
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      }),
      prisma.auditLog.count({ where }),
    ]);

    return { logs, total };
  }
}
