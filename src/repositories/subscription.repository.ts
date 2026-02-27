import { prisma } from "@/lib/prisma";
import type { SubscriptionPlan } from "@/generated/prisma/client";

export class SubscriptionRepository {
  static async findByUserId(userId: string) {
    return prisma.subscription.findUnique({ where: { userId } });
  }

  static async findByStripeSubscriptionId(stripeSubscriptionId: string) {
    return prisma.subscription.findUnique({ where: { stripeSubscriptionId } });
  }

  static async upsert(data: {
    userId: string;
    stripeSubscriptionId: string;
    stripePriceId: string;
    status: string;
    currentPeriodStart: Date;
    currentPeriodEnd: Date;
    cancelAtPeriodEnd?: boolean;
  }) {
    return prisma.subscription.upsert({
      where: { userId: data.userId },
      create: data,
      update: {
        stripeSubscriptionId: data.stripeSubscriptionId,
        stripePriceId: data.stripePriceId,
        status: data.status,
        currentPeriodStart: data.currentPeriodStart,
        currentPeriodEnd: data.currentPeriodEnd,
        cancelAtPeriodEnd: data.cancelAtPeriodEnd ?? false,
      },
    });
  }

  static async updateStatus(stripeSubscriptionId: string, status: string) {
    return prisma.subscription.update({
      where: { stripeSubscriptionId },
      data: { status },
    });
  }

  static async delete(stripeSubscriptionId: string) {
    return prisma.subscription.delete({
      where: { stripeSubscriptionId },
    });
  }

  static async updateUserPlan(userId: string, plan: SubscriptionPlan) {
    return prisma.user.update({
      where: { id: userId },
      data: { subscriptionPlan: plan },
    });
  }

  static async setStripeCustomerId(userId: string, customerId: string) {
    return prisma.user.update({
      where: { id: userId },
      data: { stripeCustomerId: customerId },
    });
  }
}
