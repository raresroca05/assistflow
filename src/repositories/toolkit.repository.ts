import { prisma } from "@/lib/prisma";

export class ToolkitRepository {
  static async findBySlug(slug: string) {
    return prisma.toolkitConfig.findUnique({ where: { slug } });
  }

  static async findAll() {
    return prisma.toolkitConfig.findMany({
      orderBy: [{ category: "asc" }, { name: "asc" }],
    });
  }

  static async findAllEnabled() {
    return prisma.toolkitConfig.findMany({
      where: { enabled: true },
      orderBy: [{ category: "asc" }, { name: "asc" }],
    });
  }

  static async toggleEnabled(slug: string, enabled: boolean) {
    return prisma.toolkitConfig.update({
      where: { slug },
      data: { enabled },
    });
  }

  static async create(data: {
    slug: string;
    name: string;
    description?: string | null;
    icon?: string | null;
    category?: string | null;
    enabled?: boolean;
  }) {
    return prisma.toolkitConfig.create({ data });
  }

  static async findByCategory(category: string) {
    return prisma.toolkitConfig.findMany({
      where: { category },
      orderBy: { name: "asc" },
    });
  }
}
