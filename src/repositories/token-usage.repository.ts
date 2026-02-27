import { prisma } from "@/lib/prisma";

export class TokenUsageRepository {
  static async getCurrentMonth(userId: string) {
    const now = new Date();
    return prisma.tokenUsage.findUnique({
      where: {
        userId_year_month: {
          userId,
          year: now.getFullYear(),
          month: now.getMonth() + 1,
        },
      },
    });
  }

  static async incrementTokens(
    userId: string,
    inputTokens: number,
    outputTokens: number,
  ) {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const total = inputTokens + outputTokens;

    return prisma.tokenUsage.upsert({
      where: { userId_year_month: { userId, year, month } },
      create: {
        userId,
        year,
        month,
        inputTokens: BigInt(inputTokens),
        outputTokens: BigInt(outputTokens),
        totalTokens: BigInt(total),
      },
      update: {
        inputTokens: { increment: BigInt(inputTokens) },
        outputTokens: { increment: BigInt(outputTokens) },
        totalTokens: { increment: BigInt(total) },
      },
    });
  }
}
