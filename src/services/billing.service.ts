import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";
import { SubscriptionRepository } from "@/repositories/subscription.repository";
import { auditLog } from "@/lib/audit";
import { BaseService, type Result } from "./base.service";
import type { SubscriptionPlan } from "@/generated/prisma/client";

function priceToPlan(priceId: string): SubscriptionPlan {
  if (priceId === process.env.STRIPE_BASIC_PRICE_ID) return "BASIC";
  if (priceId === process.env.STRIPE_PRO_PRICE_ID) return "PRO";
  return "FREE";
}

function planToPriceId(plan: "BASIC" | "PRO"): string {
  const priceId =
    plan === "BASIC"
      ? process.env.STRIPE_BASIC_PRICE_ID
      : process.env.STRIPE_PRO_PRICE_ID;
  if (!priceId) {
    throw new Error(`STRIPE_${plan}_PRICE_ID environment variable is required`);
  }
  return priceId;
}

class BillingServiceClass extends BaseService {
  /**
   * Create a Stripe Checkout session for upgrading to Basic or Pro.
   */
  async createCheckoutSession(
    userId: string,
    plan: "BASIC" | "PRO",
    successUrl: string,
    cancelUrl: string,
  ): Promise<Result<{ checkoutUrl: string }>> {
    const stripe = getStripe();
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, stripeCustomerId: true },
    });

    if (!user) return this.fail("User not found", 404);

    // Get or create Stripe customer
    let customerId = user.stripeCustomerId;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email,
        metadata: { userId },
      });
      customerId = customer.id;
      await SubscriptionRepository.setStripeCustomerId(userId, customerId);
    }

    const priceId = planToPriceId(plan);

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata: { userId, plan },
    });

    if (!session.url) {
      return this.fail("Failed to create checkout session");
    }

    await auditLog({
      userId,
      action: "SUBSCRIPTION_CHECKOUT_STARTED",
      metadata: { plan },
    });

    return this.ok({ checkoutUrl: session.url });
  }

  /**
   * Create a Stripe Customer Portal session for subscription management.
   */
  async createPortalSession(
    userId: string,
    returnUrl: string,
  ): Promise<Result<{ portalUrl: string }>> {
    const stripe = getStripe();
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { stripeCustomerId: true },
    });

    if (!user?.stripeCustomerId) {
      return this.fail("No active subscription found", 400);
    }

    const session = await stripe.billingPortal.sessions.create({
      customer: user.stripeCustomerId,
      return_url: returnUrl,
    });

    return this.ok({ portalUrl: session.url });
  }

  /**
   * Handle incoming Stripe webhook events.
   */
  async handleWebhookEvent(event: Stripe.Event): Promise<void> {
    switch (event.type) {
      case "checkout.session.completed":
        await this.handleCheckoutCompleted(
          event.data.object as Stripe.Checkout.Session,
        );
        break;
      case "customer.subscription.updated":
        await this.handleSubscriptionUpdated(
          event.data.object as Stripe.Subscription,
        );
        break;
      case "customer.subscription.deleted":
        await this.handleSubscriptionDeleted(
          event.data.object as Stripe.Subscription,
        );
        break;
      case "invoice.payment_failed":
        await this.handlePaymentFailed(
          event.data.object as Stripe.Invoice,
        );
        break;
    }
  }

  private async handleCheckoutCompleted(
    session: Stripe.Checkout.Session,
  ): Promise<void> {
    const userId = session.metadata?.userId;
    if (!userId || !session.subscription) return;

    const stripe = getStripe();
    const subscription = await stripe.subscriptions.retrieve(
      session.subscription as string,
    );

    const item = subscription.items.data[0];
    const priceId = item?.price.id;
    if (!priceId || !item) return;

    const plan = priceToPlan(priceId);

    await SubscriptionRepository.upsert({
      userId,
      stripeSubscriptionId: subscription.id,
      stripePriceId: priceId,
      status: subscription.status,
      currentPeriodStart: new Date(item.current_period_start * 1000),
      currentPeriodEnd: new Date(item.current_period_end * 1000),
    });

    await SubscriptionRepository.updateUserPlan(userId, plan);

    if (session.customer && typeof session.customer === "string") {
      await SubscriptionRepository.setStripeCustomerId(
        userId,
        session.customer,
      );
    }

    await auditLog({
      userId,
      action: "SUBSCRIPTION_CREATED",
      metadata: { plan, stripeSubscriptionId: subscription.id },
    });
  }

  private async handleSubscriptionUpdated(
    subscription: Stripe.Subscription,
  ): Promise<void> {
    const existing = await SubscriptionRepository.findByStripeSubscriptionId(
      subscription.id,
    );
    if (!existing) return;

    const item = subscription.items.data[0];
    const priceId = item?.price.id;
    if (!priceId || !item) return;

    const plan = priceToPlan(priceId);

    await SubscriptionRepository.upsert({
      userId: existing.userId,
      stripeSubscriptionId: subscription.id,
      stripePriceId: priceId,
      status: subscription.status,
      currentPeriodStart: new Date(item.current_period_start * 1000),
      currentPeriodEnd: new Date(item.current_period_end * 1000),
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
    });

    await SubscriptionRepository.updateUserPlan(existing.userId, plan);

    await auditLog({
      userId: existing.userId,
      action: "SUBSCRIPTION_UPDATED",
      metadata: { plan, status: subscription.status },
    });
  }

  private async handleSubscriptionDeleted(
    subscription: Stripe.Subscription,
  ): Promise<void> {
    const existing = await SubscriptionRepository.findByStripeSubscriptionId(
      subscription.id,
    );
    if (!existing) return;

    await SubscriptionRepository.updateUserPlan(existing.userId, "FREE");

    try {
      await SubscriptionRepository.delete(subscription.id);
    } catch {
      // Record may already be deleted
    }

    await auditLog({
      userId: existing.userId,
      action: "SUBSCRIPTION_CANCELED",
      metadata: { stripeSubscriptionId: subscription.id },
    });
  }

  private async handlePaymentFailed(invoice: Stripe.Invoice): Promise<void> {
    const subRef = invoice.parent?.subscription_details?.subscription;
    if (!subRef) return;

    const subscriptionId =
      typeof subRef === "string" ? subRef : subRef.id;

    const existing =
      await SubscriptionRepository.findByStripeSubscriptionId(subscriptionId);
    if (!existing) return;

    await SubscriptionRepository.updateStatus(subscriptionId, "past_due");

    await auditLog({
      userId: existing.userId,
      action: "SUBSCRIPTION_PAYMENT_FAILED",
      metadata: { stripeSubscriptionId: subscriptionId },
    });
  }
}

export const BillingService = new BillingServiceClass();
