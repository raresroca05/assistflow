import { prisma } from "@/lib/prisma";
import type { TokenSource } from "@/generated/prisma/client";

export class TokenUsageRepository {
  static async getCurrentMonth(userId: string) {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;

    const rows = await prisma.tokenUsage.findMany({
      where: { userId, year, month },
    });

    let chatTokens = BigInt(0);
    let workflowTokens = BigInt(0);
    let totalTokens = BigInt(0);

    for (const row of rows) {
      totalTokens += row.totalTokens;
      if (row.source === "CHAT") chatTokens = row.totalTokens;
      if (row.source === "WORKFLOW") workflowTokens = row.totalTokens;
    }

    return { chatTokens, workflowTokens, totalTokens };
  }

  static async incrementTokens(
    userId: string,
    inputTokens: number,
    outputTokens: number,
    source: TokenSource,
  ) {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const total = inputTokens + outputTokens;

    return prisma.tokenUsage.upsert({
      where: {
        userId_year_month_source: { userId, year, month, source },
      },
      create: {
        userId,
        year,
        month,
        source,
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
