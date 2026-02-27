import type { SubscriptionPlan } from "@/generated/prisma/client";

export const PLAN_LIMITS: Record<
  SubscriptionPlan,
  { maxConnections: number; monthlyTokens: number }
> = {
  FREE: { maxConnections: 2, monthlyTokens: 100_000 },
  BASIC: { maxConnections: 10, monthlyTokens: 2_500_000 },
  PRO: { maxConnections: 50, monthlyTokens: 15_000_000 },
};

export function getPlanLimits(plan: SubscriptionPlan) {
  return PLAN_LIMITS[plan];
}
