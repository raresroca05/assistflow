import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

export class UserRepository {
  static async findById(id: string) {
    return prisma.user.findUnique({ where: { id } });
  }

  static async findByEmail(email: string) {
    return prisma.user.findUnique({ where: { email } });
  }

  static async create(data: Prisma.UserCreateInput) {
    return prisma.user.create({ data });
  }

  static async update(id: string, data: Prisma.UserUpdateInput) {
    return prisma.user.update({ where: { id }, data });
  }

  static async updateLoginStats(
    id: string,
    data: {
      failedLogins?: number;
      lockedUntil?: Date | null;
      lastLoginAt?: Date;
      lastLoginIp?: string | null;
    },
  ) {
    return prisma.user.update({ where: { id }, data });
  }

  static async findPaginated(params: {
    page: number;
    limit: number;
    search?: string;
    role?: string;
  }) {
    const where: Prisma.UserWhereInput = {};

    if (params.role && params.role !== "ALL") {
      where.role = params.role as "USER" | "ADMIN";
    }

    if (params.search) {
      where.OR = [
        { name: { contains: params.search, mode: "insensitive" } },
        { email: { contains: params.search, mode: "insensitive" } },
      ];
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (params.page - 1) * params.limit,
        take: params.limit,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
          lastLoginAt: true,
          createdAt: true,
          _count: { select: { conversations: true, connections: true } },
        },
      }),
      prisma.user.count({ where }),
    ]);

    return { users, total };
  }
}
