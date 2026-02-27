import { z } from "zod";

export const checkoutSchema = z.object({
  plan: z.enum(["BASIC", "PRO"]),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;
