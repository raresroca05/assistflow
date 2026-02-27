import { prisma } from "@/lib/prisma";
import { getPlanLimits } from "@/lib/plans";
import { TokenUsageRepository } from "@/repositories/token-usage.repository";
import { ConnectionRepository } from "@/repositories/connection.repository";
import { SubscriptionRepository } from "@/repositories/subscription.repository";
import { BaseService, type Result } from "./base.service";
import type { TokenSource } from "@/generated/prisma/client";

interface UsageSummary {
  plan: string;
  tokens: {
    used: number;
    limit: number;
    chat: number;
    workflow: number;
  };
  connections: { used: number; limit: number };
  subscription: {
    status: string;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
  } | null;
}

class UsageServiceClass extends BaseService {
  /**
   * Check if user has remaining token budget for this month.
   */
  async checkTokenQuota(
    userId: string,
  ): Promise<Result<{ remaining: number; limit: number; used: number }>> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { subscriptionPlan: true },
    });

    if (!user) return this.fail("User not found", 404);

    const limits = getPlanLimits(user.subscriptionPlan);
    const usage = await TokenUsageRepository.getCurrentMonth(userId);
    const used = Number(usage.totalTokens);

    if (used >= limits.monthlyTokens) {
      return this.fail(
        "Monthly token limit reached. Upgrade your plan for more usage.",
        429,
      );
    }

    return this.ok({
      remaining: limits.monthlyTokens - used,
      limit: limits.monthlyTokens,
      used,
    });
  }

  /**
   * Record token usage after an AI call completes.
   */
  async recordTokenUsage(
    userId: string,
    inputTokens: number,
    outputTokens: number,
    source: TokenSource,
  ): Promise<void> {
    await TokenUsageRepository.incrementTokens(
      userId,
      inputTokens,
      outputTokens,
      source,
    );
  }

  /**
   * Check if user can add another connection.
   */
  async checkConnectionQuota(
    userId: string,
  ): Promise<Result<{ remaining: number; limit: number; used: number }>> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { subscriptionPlan: true },
    });

    if (!user) return this.fail("User not found", 404);

    const limits = getPlanLimits(user.subscriptionPlan);
    const used = await ConnectionRepository.countActiveByUser(userId);

    if (used >= limits.maxConnections) {
      return this.fail(
        `Connection limit reached (${used}/${limits.maxConnections}). Upgrade your plan to connect more apps.`,
        429,
      );
    }

    return this.ok({
      remaining: limits.maxConnections - used,
      limit: limits.maxConnections,
      used,
    });
  }

  /**
   * Get full usage summary for the billing page.
   */
  async getUsageSummary(userId: string): Promise<Result<UsageSummary>> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { subscriptionPlan: true },
    });

    if (!user) return this.fail("User not found", 404);

    const limits = getPlanLimits(user.subscriptionPlan);

    const [tokenUsage, connectionCount, subscription] = await Promise.all([
      TokenUsageRepository.getCurrentMonth(userId),
      ConnectionRepository.countActiveByUser(userId),
      SubscriptionRepository.findByUserId(userId),
    ]);

    return this.ok({
      plan: user.subscriptionPlan,
      tokens: {
        used: Number(tokenUsage.totalTokens),
        limit: limits.monthlyTokens,
        chat: Number(tokenUsage.chatTokens),
        workflow: Number(tokenUsage.workflowTokens),
      },
      connections: {
        used: connectionCount,
        limit: limits.maxConnections,
      },
      subscription: subscription
        ? {
            status: subscription.status,
            currentPeriodEnd: subscription.currentPeriodEnd.toISOString(),
            cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
          }
        : null,
    });
  }
}

export const UsageService = new UsageServiceClass();
