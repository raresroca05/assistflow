import { getStripe } from "@/lib/stripe";
import { BillingService } from "@/services/billing.service";

// POST /api/webhooks/stripe — handle Stripe webhook events
// No auth middleware — Stripe signature verification is the auth mechanism
export async function POST(request: Request) {
  const body = await request.text();
  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return Response.json({ error: "Missing signature" }, { status: 400 });
  }

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    console.error("[Stripe Webhook] STRIPE_WEBHOOK_SECRET not configured");
    return Response.json(
      { error: "Webhook not configured" },
      { status: 500 },
    );
  }

  try {
    const stripe = getStripe();
    const event = stripe.webhooks.constructEvent(body, signature, webhookSecret);

    await BillingService.handleWebhookEvent(event);

    return Response.json({ received: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Webhook error";
    console.error("[Stripe Webhook] Error:", message);
    return Response.json({ error: message }, { status: 400 });
  }
}
